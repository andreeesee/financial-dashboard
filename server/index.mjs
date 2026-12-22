import http from 'node:http'
import path from 'node:path'
import fs from 'node:fs'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 7030)
const DATA_DIR = process.env.DATA_DIR || '/data'
const ENV_SHEET_URL = (process.env.SHEET_WEBAPP_URL || '').trim()
const ENV_SHEET_TOKEN = (process.env.SHEET_WEBAPP_TOKEN || '').trim()
const NTFY_URL = (process.env.NTFY_URL || 'http://ntfy/eSOA').trim()
const NTFY_TOKEN = (process.env.NTFY_TOKEN || '').trim()
const TELEGRAM_BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim()
const TELEGRAM_CHAT_ID = (process.env.TELEGRAM_CHAT_ID || '').trim()
const TELEGRAM_THREAD_ID = (process.env.TELEGRAM_THREAD_ID || '').trim()
const REMINDER_HOUR_PHT = Number(process.env.REMINDER_HOUR_PHT ?? 9)
const SHOW_PAID_AS_FULL_BALANCE = process.env.SHOW_PAID_AS_FULL_BALANCE !== 'false'

fs.mkdirSync(DATA_DIR, { recursive: true })
const db = new DatabaseSync(path.join(DATA_DIR, 'cc-tracker.db'))
db.exec(`
  CREATE TABLE IF NOT EXISTS cc_sheets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    webapp_url TEXT NOT NULL,
    webapp_token TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS cc_paid_status (
    card_key TEXT PRIMARY KEY,
    billing_year INTEGER,
    billing_month INTEGER
  );
  CREATE TABLE IF NOT EXISTS cc_partial_payments (
    card_key TEXT PRIMARY KEY,
    paid_amount REAL,
    updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS cc_reminder_log (
    reminder_key TEXT PRIMARY KEY,
    sent_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS cc_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`)

function getReminderConfig() {
  const row = db.prepare("SELECT value FROM cc_settings WHERE key = 'reminders'").get()
  const defaults = {
    enabled: true,
    timePht: `${String(REMINDER_HOUR_PHT).padStart(2, '0')}:00`,
    daysBefore: [1, 0],
    ntfyEnabled: Boolean(NTFY_URL),
    ntfyUrl: NTFY_URL || 'http://ntfy/eSOA',
    telegramEnabled: Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID),
    telegramBotToken: TELEGRAM_BOT_TOKEN,
    telegramChatId: TELEGRAM_CHAT_ID,
    telegramThreadId: TELEGRAM_THREAD_ID,
  }
  if (!row) return defaults
  try {
    return { ...defaults, ...JSON.parse(row.value) }
  } catch {
    return defaults
  }
}

function saveReminderConfig(patch) {
  const cur = getReminderConfig()
  const next = {
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : cur.enabled,
    timePht: typeof patch.timePht === 'string' && /^\d{2}:\d{2}$/.test(patch.timePht) ? patch.timePht : cur.timePht,
    daysBefore: Array.isArray(patch.daysBefore)
      ? [...new Set(patch.daysBefore.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 14))].sort((a, b) => b - a)
      : cur.daysBefore,
    ntfyEnabled: patch.ntfyEnabled !== undefined ? Boolean(patch.ntfyEnabled) : cur.ntfyEnabled,
    ntfyUrl: typeof patch.ntfyUrl === 'string' && patch.ntfyUrl.trim() ? patch.ntfyUrl.trim() : cur.ntfyUrl,
    telegramEnabled: patch.telegramEnabled !== undefined ? Boolean(patch.telegramEnabled) : cur.telegramEnabled,
    telegramBotToken:
      typeof patch.telegramBotToken === 'string' && patch.telegramBotToken.trim()
        ? patch.telegramBotToken.trim()
        : cur.telegramBotToken,
    telegramChatId: typeof patch.telegramChatId === 'string' ? patch.telegramChatId.trim() : cur.telegramChatId,
    telegramThreadId: typeof patch.telegramThreadId === 'string' ? patch.telegramThreadId.trim() : cur.telegramThreadId,
  }
  db.prepare(`INSERT OR REPLACE INTO cc_settings (key, value) VALUES ('reminders', ?)`).run(JSON.stringify(next))
  return next
}

// Auto-seed default sheet from .env if cc_sheets is empty
const sheetCount = db.prepare('SELECT COUNT(*) AS cnt FROM cc_sheets').get().cnt
if (sheetCount === 0 && ENV_SHEET_URL) {
  db.prepare(
    `INSERT INTO cc_sheets (id, name, webapp_url, webapp_token, created_at)
     VALUES ('default', 'Main CC Tracker', ?, ?, datetime('now'))`
  ).run(ENV_SHEET_URL, ENV_SHEET_TOKEN)
}

function getSheetConfig(sheetId) {
  if (sheetId) {
    const row = db.prepare('SELECT * FROM cc_sheets WHERE id = ?').get(sheetId)
    if (row) return row
  }
  const first = db.prepare('SELECT * FROM cc_sheets ORDER BY created_at ASC LIMIT 1').get()
  if (first) return first
  if (ENV_SHEET_URL) {
    return { id: 'default', name: 'Main CC Tracker', webapp_url: ENV_SHEET_URL, webapp_token: ENV_SHEET_TOKEN }
  }
  return null
}

// Keep backward-compatible keys for 'default' sheet, namespace additional sheets
function scopeKey(sheetId, rawKey) {
  if (!sheetId || sheetId === 'default') return rawKey
  return `${sheetId}::${rawKey}`
}

function unscopeKey(sheetId, storedKey) {
  if (!sheetId || sheetId === 'default') {
    return storedKey.includes('::') ? null : storedKey
  }
  const prefix = `${sheetId}::`
  return storedKey.startsWith(prefix) ? storedKey.slice(prefix.length) : null
}

// ── Google Sheet Fetcher (per-sheet cache) ───────────────────────────────────
const sheetCaches = new Map()
const inflightFetches = new Map()
const CACHE_TTL_MS = 15_000

async function fetchFromWebApp(webappUrl, webappToken) {
  const u = new URL(webappUrl)
  if (webappToken) u.searchParams.set('token', webappToken)
  const res = await fetch(u.toString(), { redirect: 'follow', signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`Google Sheet Web App returned HTTP ${res.status}`)
  const text = await res.text()
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('Google Sheet Web App did not return valid JSON (verify Web App access = Anyone & token)')
  }
  if (parsed.error) throw new Error(parsed.error)
  return Array.isArray(parsed) ? parsed : (parsed.rows || parsed.data || [])
}

async function readSheetRows(sheetId, force = false) {
  const cfg = getSheetConfig(sheetId)
  if (!cfg || !cfg.webapp_url) {
    throw new Error('No Google Sheet source configured. Click "Sources" in the header to add one.')
  }
  const key = cfg.id
  const now = Date.now()
  const cached = sheetCaches.get(key)
  if (!force && cached && now - cached.ts < CACHE_TTL_MS) {
    return cached.rows
  }
  if (!force && inflightFetches.has(key)) return inflightFetches.get(key)

  const p = (async () => {
    const rows = await fetchFromWebApp(cfg.webapp_url, cfg.webapp_token)
    sheetCaches.set(key, { ts: Date.now(), rows })
    return rows
  })().finally(() => {
    inflightFetches.delete(key)
  })

  inflightFetches.set(key, p)
  return p
}

function parseNum(val) {
  if (val == null || val === '') return 0
  if (typeof val === 'number') return isNaN(val) ? 0 : val
  const n = parseFloat(String(val).replace(/,/g, '').replace(/[^\d.-]/g, ''))
  return isNaN(n) ? 0 : n
}

function strVal(val) {
  return val == null ? '' : String(val)
}

function normalizedCardKey(row) {
  const num = strVal(row['Card Number']).trim()
  const hasDigits = /\d/.test(num)
  return hasDigits ? num : strVal(row['Bank']).trim()
}

function formatDateString(dateStr) {
  if (!dateStr) return 'N/A'
  const d = new Date(dateStr)
  return isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

function formatAmount(val) {
  if (val == null || isNaN(val)) return 'N/A'
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val)
}

async function sendToNtfy(data) {
  const cfg = getReminderConfig()
  const targetUrl = cfg?.ntfyUrl || NTFY_URL
  if (!targetUrl) return { sent: false, message: 'NTFY_URL not configured' }
  const bank = data.bank || 'N/A'
  const cardMask = data.cardNumber ? `**** ${String(data.cardNumber).slice(-4)}` : 'N/A'
  const sheetLabel = data.sheetName && data.sheetName !== 'Main CC Tracker' ? ` [${data.sheetName}]` : ''
  const titleText = `Card Payment - ${bank}${sheetLabel}`
  const paidAmountLine = SHOW_PAID_AS_FULL_BALANCE
    ? `✅ PAID            : ${formatAmount(data.balance)}\n`
    : `💰 Balance         : ${formatAmount(data.balance)}\n💸 Minimum Due     : ${formatAmount(data.minDue)}\n`

  const messageText =
    `🏦 Bank            : ${bank}\n` +
    `💳 Card Number     : ${cardMask}\n` +
    `📆 Due Date        : ${formatDateString(data.pmntDate)}\n` +
    paidAmountLine

  const headers = {
    'Content-Type': 'text/plain; charset=utf-8',
    'Tags': 'money_mouth_face',
    'Title': titleText,
  }
  if (NTFY_TOKEN) headers['Authorization'] = `Bearer ${NTFY_TOKEN}`

  try {
    const res = await fetch(targetUrl, { method: 'POST', headers, body: messageText, signal: AbortSignal.timeout(10000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    console.log(`[Ntfy] Notification sent for ${bank}`)
    return { sent: true, message: messageText }
  } catch (err) {
    console.error('[Ntfy] Failed:', err.message)
    return { sent: false, message: err.message }
  }
}

function urgencyLabel(diffDays) {
  if (diffDays === 0) return 'Payment Due TODAY'
  if (diffDays === 1) return 'Payment Due Tomorrow'
  return `Payment Due in ${diffDays} Days`
}

async function sendNtfyReminder(data, cfg) {
  const url = cfg?.ntfyUrl || NTFY_URL
  if (!cfg?.ntfyEnabled || !url) return false
  const bank = data.bank || 'N/A'
  const cardMask = data.cardNumber ? `**** ${String(data.cardNumber).slice(-4)}` : 'N/A'
  const sheetLabel = data.sheetName && data.sheetName !== 'Main CC Tracker' ? ` [${data.sheetName}]` : ''
  const urgency = data.customTitle || urgencyLabel(data.diffDays)
  const titleText = `${urgency} - ${bank}${sheetLabel}`
  const messageText =
    `🏦 Bank            : ${bank}\n` +
    `💳 Card Number     : ${cardMask}\n` +
    `📆 Due Date        : ${formatDateString(data.pmntDate)}\n` +
    `💰 Remaining       : ${formatAmount(data.remaining)}\n` +
    `💸 Min Due         : ${formatAmount(data.minDue)}\n`

  const headers = {
    'Content-Type': 'text/plain; charset=utf-8',
    'Tags': data.diffDays === 0 ? 'rotating_light,credit_card' : 'warning,credit_card',
    'Priority': data.diffDays === 0 ? 'high' : 'default',
    'Title': titleText,
  }
  if (NTFY_TOKEN) headers['Authorization'] = `Bearer ${NTFY_TOKEN}`

  try {
    const res = await fetch(url, { method: 'POST', headers, body: messageText, signal: AbortSignal.timeout(10000) })
    return res.ok
  } catch (err) {
    console.error('[Reminder/Ntfy] Failed:', err.message)
    return false
  }
}

async function sendTelegramReminder(data, cfg) {
  const botToken = cfg?.telegramBotToken || TELEGRAM_BOT_TOKEN
  const chatId = cfg?.telegramChatId || TELEGRAM_CHAT_ID
  const threadId = cfg?.telegramThreadId ?? TELEGRAM_THREAD_ID
  if (!cfg?.telegramEnabled || !botToken || !chatId) return false
  const bank = data.bank || 'N/A'
  const cardMask = data.cardNumber ? `**** ${String(data.cardNumber).slice(-4)}` : 'N/A'
  const urgency = data.customTitle || urgencyLabel(data.diffDays)
  const message =
    `🔔 *${urgency}* 🔔\n\n` +
    '```\n' +
    `🏦 Bank           : ${bank}\n` +
    `💳 Card Number    : ${cardMask}\n` +
    `📅 Statement Date : ${formatDateString(data.stmtDate)}\n` +
    `📆 Due Date       : ${formatDateString(data.pmntDate)}\n` +
    `💰 Remaining      : ${formatAmount(data.remaining)}\n` +
    `💸 Minimum Due    : ${formatAmount(data.minDue)}\n` +
    '```'
  const payload = { chat_id: chatId, text: message, parse_mode: 'Markdown' }
  if (threadId) payload.message_thread_id = Number(threadId)
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    })
    return res.ok
  } catch (err) {
    console.error('[Reminder/Telegram] Failed:', err.message)
    return false
  }
}

function getManilaParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]))
  return {
    ymd: `${parts.year}-${parts.month}-${parts.day}`,
    hhmm: `${parts.hour}:${parts.minute}`,
    year: Number(parts.year),
    month: Number(parts.month) - 1,
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  }
}

async function runDueDateReminders({ dryRun = false, force = false } = {}) {
  const cfg = getReminderConfig()
  if (!cfg.enabled && !force && !dryRun) {
    return { skipped: true, reason: 'Reminders disabled' }
  }
  const daysSet = new Set(cfg.daysBefore || [1, 0])
  const sheets = db.prepare('SELECT * FROM cc_sheets ORDER BY created_at ASC').all()
  const nowPht = getManilaParts()
  const todayUtc = Date.UTC(nowPht.year, nowPht.month, nowPht.day)
  const paidRows = new Set(db.prepare('SELECT card_key FROM cc_paid_status').all().map((r) => r.card_key))
  const partialRows = new Map(
    db.prepare('SELECT card_key, paid_amount FROM cc_partial_payments').all().map((r) => [r.card_key, Number(r.paid_amount) || 0])
  )

  const summary = { datePht: nowPht.ymd, timePht: nowPht.hhmm, dryRun, checkedSheets: sheets.length, due: [], sent: 0, skippedAlreadySent: 0 }

  for (const sh of sheets) {
    let rows
    try {
      rows = await readSheetRows(sh.id, true)
    } catch (err) {
      console.error(`[Reminder] Failed reading sheet ${sh.name}:`, err.message)
      continue
    }

    const latestByCard = new Map()
    for (const row of rows) {
      const key = normalizedCardKey(row)
      const existing = latestByCard.get(key)
      if (!existing) {
        latestByCard.set(key, row)
      } else {
        const dNew = new Date(row['Statement Date']).getTime()
        const dOld = new Date(existing['Statement Date']).getTime()
        if (!isNaN(dNew) && (isNaN(dOld) || dNew > dOld)) latestByCard.set(key, row)
      }
    }

    for (const row of latestByCard.values()) {
      const bank = strVal(row['Bank'])
      const cardNumber = strVal(row['Card Number'])
      const stmtDate = strVal(row['Statement Date'])
      const pmntDate = strVal(row['Payment Due Date'])
      const balance = parseNum(row['Balance'])
      const minDue = parseNum(row['Min Due'])
      if (!pmntDate || (balance <= 0 && minDue <= 0)) continue

      const rawCardKey = `${bank}||${cardNumber}||${pmntDate}`
      const dbKey = scopeKey(sh.id, rawCardKey)
      if (paidRows.has(dbKey)) continue

      const partialPaid = partialRows.get(dbKey) || 0
      const remaining = Math.max(0, balance - partialPaid)
      if (balance > 0 && remaining <= 0) continue

      const parsedDue = new Date(pmntDate)
      if (isNaN(parsedDue.getTime())) continue
      const dueUtc = Date.UTC(parsedDue.getFullYear(), parsedDue.getMonth(), parsedDue.getDate())
      const diffDays = Math.round((dueUtc - todayUtc) / 86_400_000)

      if (!daysSet.has(diffDays)) continue

      const reminderKey = `${nowPht.ymd}::${dbKey}`
      const alreadySent = db.prepare('SELECT 1 FROM cc_reminder_log WHERE reminder_key = ?').get(reminderKey)
      const item = { sheet: sh.name, bank, cardNumber, pmntDate, diffDays, remaining, minDue, alreadySent: Boolean(alreadySent) }
      summary.due.push(item)

      if (alreadySent && !force) {
        summary.skippedAlreadySent++
        continue
      }

      if (!dryRun) {
        const payload = { sheetName: sh.name, bank, cardNumber, stmtDate, pmntDate, remaining, minDue, diffDays }
        const ntfyOk = await sendNtfyReminder(payload, cfg)
        const tgOk = await sendTelegramReminder(payload, cfg)
        if (ntfyOk || tgOk) {
          db.prepare(`INSERT OR IGNORE INTO cc_reminder_log (reminder_key, sent_at) VALUES (?, datetime('now'))`).run(reminderKey)
          summary.sent++
          console.log(`[Reminder] Sent (${urgencyLabel(diffDays)}) for ${bank} (${formatAmount(remaining)})`)
        }
      }
    }
  }

  return summary
}

// Check every 60 seconds; fires at configured timePht (Asia/Manila)
setInterval(() => {
  const cfg = getReminderConfig()
  if (!cfg.enabled) return
  const { hhmm } = getManilaParts()
  if (hhmm === cfg.timePht) {
    runDueDateReminders({ dryRun: false }).catch((err) => console.error('[Reminder] Scheduler error:', err))
  }
}, 60 * 1000)

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(body)
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
}

const distDir = path.join(__dirname, '..', 'dist')

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = new URL(req.url || '/', 'http://localhost').pathname

    if (req.method === 'GET' && urlPath === '/health') {
      const sheets = db.prepare('SELECT COUNT(*) AS cnt FROM cc_sheets').get().cnt
      return sendJson(res, 200, { status: 'ok', sheetCount: sheets, reminderHourPht: REMINDER_HOUR_PHT })
    }

    if (req.method === 'GET' && urlPath === '/api/reminders/config') {
      const cfg = getReminderConfig()
      return sendJson(res, 200, {
        enabled: cfg.enabled,
        timePht: cfg.timePht,
        daysBefore: cfg.daysBefore,
        ntfyEnabled: cfg.ntfyEnabled,
        ntfyUrl: cfg.ntfyUrl,
        telegramEnabled: cfg.telegramEnabled,
        hasTelegramToken: Boolean(cfg.telegramBotToken),
        telegramChatId: cfg.telegramChatId,
        telegramThreadId: cfg.telegramThreadId,
      })
    }

    if (req.method === 'POST' && urlPath === '/api/reminders/config') {
      const body = await readBody(req)
      const saved = saveReminderConfig(body)
      return sendJson(res, 200, {
        ok: true,
        enabled: saved.enabled,
        timePht: saved.timePht,
        daysBefore: saved.daysBefore,
        ntfyEnabled: saved.ntfyEnabled,
        ntfyUrl: saved.ntfyUrl,
        telegramEnabled: saved.telegramEnabled,
        hasTelegramToken: Boolean(saved.telegramBotToken),
        telegramChatId: saved.telegramChatId,
        telegramThreadId: saved.telegramThreadId,
      })
    }

    if (req.method === 'POST' && urlPath === '/api/reminders/test') {
      const cfg = getReminderConfig()
      const sample = {
        customTitle: 'Test Payment Reminder',
        bank: 'CC Tracker Test',
        cardNumber: '4000-XXXX-XXXX-0000',
        stmtDate: new Date().toISOString().slice(0, 10),
        pmntDate: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
        remaining: 12345.67,
        minDue: 1000,
        diffDays: 1,
      }
      const ntfyOk = cfg.ntfyEnabled ? await sendNtfyReminder(sample, cfg) : null
      const telegramOk = cfg.telegramEnabled ? await sendTelegramReminder(sample, cfg) : null
      return sendJson(res, 200, { ok: true, ntfyOk, telegramOk })
    }

    if (req.method === 'POST' && urlPath === '/api/reminders/run') {
      const body = await readBody(req)
      const result = await runDueDateReminders({ dryRun: Boolean(body.dryRun), force: Boolean(body.force) })
      return sendJson(res, 200, result)
    }

    // ── Sheet Sources CRUD API ───────────────────────────────────────────────
    if (req.method === 'GET' && urlPath === '/api/sheets') {
      const rows = db.prepare('SELECT id, name, webapp_url, created_at FROM cc_sheets ORDER BY created_at ASC').all()
      return sendJson(res, 200, {
        sheets: rows.map((r) => ({ id: r.id, name: r.name, webappUrl: r.webapp_url, createdAt: r.created_at })),
      })
    }

    if (req.method === 'POST' && urlPath === '/api/sheets/test') {
      const { webappUrl, webappToken } = await readBody(req)
      if (!webappUrl) return sendJson(res, 400, { error: 'Web App URL is required' })
      const rows = await fetchFromWebApp(webappUrl.trim(), (webappToken || '').trim())
      return sendJson(res, 200, { ok: true, rowCount: rows.length })
    }

    if (req.method === 'POST' && urlPath === '/api/sheets') {
      const { id, name, webappUrl, webappToken } = await readBody(req)
      if (!name?.trim() || !webappUrl?.trim()) {
        return sendJson(res, 400, { error: 'Name and Web App URL are required' })
      }
      const cleanId = id?.trim() || crypto.randomBytes(6).toString('hex')
      const existing = db.prepare('SELECT * FROM cc_sheets WHERE id = ?').get(cleanId)
      if (existing) {
        const nextToken = webappToken != null && webappToken !== '' ? webappToken.trim() : existing.webapp_token
        db.prepare('UPDATE cc_sheets SET name = ?, webapp_url = ?, webapp_token = ? WHERE id = ?')
          .run(name.trim(), webappUrl.trim(), nextToken, cleanId)
      } else {
        db.prepare(
          `INSERT INTO cc_sheets (id, name, webapp_url, webapp_token, created_at)
           VALUES (?, ?, ?, ?, datetime('now'))`
        ).run(cleanId, name.trim(), webappUrl.trim(), (webappToken || '').trim())
      }
      sheetCaches.delete(cleanId)
      return sendJson(res, 200, { ok: true, id: cleanId })
    }

    if (req.method === 'DELETE' && urlPath.startsWith('/api/sheets/')) {
      const delId = decodeURIComponent(urlPath.slice('/api/sheets/'.length))
      const total = db.prepare('SELECT COUNT(*) AS cnt FROM cc_sheets').get().cnt
      if (total <= 1) {
        return sendJson(res, 400, { error: 'Cannot delete the last remaining sheet source' })
      }
      db.prepare('DELETE FROM cc_sheets WHERE id = ?').run(delId)
      sheetCaches.delete(delId)
      return sendJson(res, 200, { ok: true })
    }

    // ── Financial API ────────────────────────────────────────────────────────
    if (req.method === 'POST' && urlPath.startsWith('/api/financial/')) {
      const action = urlPath.slice('/api/financial/'.length)
      const body = await readBody(req)
      const cfg = getSheetConfig(body.sheetId)
      const activeSheetId = cfg?.id || 'default'

      if (action === 'getSummary') {
        const rows = await readSheetRows(activeSheetId, Boolean(body.skipCache))
        const latestByCard = new Map()
        for (const row of rows) {
          const key = normalizedCardKey(row)
          const existing = latestByCard.get(key)
          if (!existing) {
            latestByCard.set(key, row)
          } else {
            const dNew = new Date(row['Statement Date']).getTime()
            const dOld = new Date(existing['Statement Date']).getTime()
            if (!isNaN(dNew) && (isNaN(dOld) || dNew > dOld)) latestByCard.set(key, row)
          }
        }
        const latest = Array.from(latestByCard.values())
        const banks = new Set(rows.map((r) => strVal(r['Bank'])).filter(Boolean))
        return sendJson(res, 200, {
          total_statements: rows.length,
          total_cards: latestByCard.size,
          total_banks: banks.size,
          total_balance: latest.reduce((s, r) => s + parseNum(r['Balance']), 0),
          total_min_due: latest.reduce((s, r) => s + parseNum(r['Min Due']), 0),
          total_points: latest.reduce((s, r) => s + parseNum(r['Points']), 0),
        })
      }

      if (action === 'getStatements') {
        const limit = Number(body.limit || 300)
        const rows = await readSheetRows(activeSheetId, Boolean(body.skipCache))
        const out = rows
          .map((r) => ({
            bank: strVal(r['Bank']),
            sender: strVal(r['Sender']),
            fileName: strVal(r['Filename']),
            fileUrl: strVal(r['File URL'] || r['File Path'] || r['_fileUrl']),
            stmtDate: strVal(r['Statement Date']),
            pmntDate: strVal(r['Payment Due Date']),
            cardNumber: strVal(r['Card Number']),
            balance: strVal(r['Balance']),
            minDue: strVal(r['Min Due']),
            points: strVal(r['Points']),
          }))
          .sort((a, b) => {
            const da = new Date(a.stmtDate).getTime()
            const dbTime = new Date(b.stmtDate).getTime()
            return isNaN(da) || isNaN(dbTime) ? 0 : dbTime - da
          })
          .slice(0, limit)
        return sendJson(res, 200, out)
      }

      if (action === 'getBalanceByBank') {
        const rows = await readSheetRows(activeSheetId, Boolean(body.skipCache))
        const latestByCard = new Map()
        for (const row of rows) {
          const key = normalizedCardKey(row)
          const existing = latestByCard.get(key)
          if (!existing) {
            latestByCard.set(key, row)
          } else {
            const dNew = new Date(row['Statement Date']).getTime()
            const dOld = new Date(existing['Statement Date']).getTime()
            if (!isNaN(dNew) && (isNaN(dOld) || dNew > dOld)) latestByCard.set(key, row)
          }
        }
        const out = Array.from(latestByCard.values())
          .map((r) => ({
            bank: strVal(r['Bank']),
            cardNumber: strVal(r['Card Number']),
            balance: parseNum(r['Balance']),
            minDue: parseNum(r['Min Due']),
            points: parseNum(r['Points']),
            stmtDate: strVal(r['Statement Date']),
            pmntDate: strVal(r['Payment Due Date']),
            fileName: strVal(r['Filename']),
            fileUrl: strVal(r['File URL'] || r['File Path'] || r['_fileUrl']),
          }))
          .sort((a, b) => {
            const da = new Date(a.pmntDate).getTime()
            const dbTime = new Date(b.pmntDate).getTime()
            if (isNaN(da) && isNaN(dbTime)) return 0
            if (isNaN(da)) return 1
            if (isNaN(dbTime)) return -1
            return da - dbTime
          })
        return sendJson(res, 200, out)
      }

      if (action === 'getBalanceTrend') {
        const rows = await readSheetRows(activeSheetId, Boolean(body.skipCache))
        const byDate = new Map()
        for (const row of rows) {
          const date = strVal(row['Statement Date'])
          if (!date) continue
          if (!byDate.has(date)) byDate.set(date, { total_balance: 0, total_min_due: 0, cards: new Set() })
          const entry = byDate.get(date)
          entry.total_balance += parseNum(row['Balance'])
          entry.total_min_due += parseNum(row['Min Due'])
          entry.cards.add(normalizedCardKey(row))
        }
        const out = Array.from(byDate.entries())
          .map(([stmtDate, v]) => ({
            stmtDate,
            total_balance: Math.round(v.total_balance * 100) / 100,
            total_min_due: Math.round(v.total_min_due * 100) / 100,
            card_count: v.cards.size,
          }))
          .sort((a, b) => {
            const da = new Date(a.stmtDate).getTime()
            const dbTime = new Date(b.stmtDate).getTime()
            return isNaN(da) || isNaN(dbTime) ? 0 : da - dbTime
          })
        return sendJson(res, 200, out)
      }

      if (action === 'getPaidStatus') {
        const rows = db.prepare('SELECT card_key FROM cc_paid_status').all()
        const keys = rows.map((r) => unscopeKey(activeSheetId, r.card_key)).filter(Boolean)
        return sendJson(res, 200, keys)
      }

      if (action === 'getPartialPayments') {
        const rows = db.prepare('SELECT card_key, paid_amount FROM cc_partial_payments').all()
        const out = []
        for (const r of rows) {
          const k = unscopeKey(activeSheetId, r.card_key)
          if (k) out.push({ cardKey: k, amount: Number(r.paid_amount) || 0 })
        }
        return sendJson(res, 200, out)
      }

      if (action === 'togglePaidStatus') {
        const { cardKey, year, month, paid, amount, bank, cardNumber, stmtDate, pmntDate, balance, minDue } = body
        if (!cardKey) return sendJson(res, 400, { error: 'cardKey is required' })
        const dbKey = scopeKey(activeSheetId, cardKey)

        if (!paid) {
          db.prepare('DELETE FROM cc_paid_status WHERE card_key = ?').run(dbKey)
          db.prepare('DELETE FROM cc_partial_payments WHERE card_key = ?').run(dbKey)
          return sendJson(res, 200, { ok: true, fullyPaid: false })
        }

        const prior = db.prepare('SELECT paid_amount FROM cc_partial_payments WHERE card_key = ?').get(dbKey)
        const priorAmount = prior ? Number(prior.paid_amount) || 0 : 0
        const payment = amount ?? balance ?? 0
        const totalPaid = priorAmount + payment
        const fullyPaid = balance == null || balance <= 0 || totalPaid >= balance - 0.01

        if (fullyPaid) {
          db.prepare('INSERT OR REPLACE INTO cc_paid_status (card_key, billing_year, billing_month) VALUES (?, ?, ?)').run(dbKey, year ?? 0, month ?? 0)
          db.prepare('DELETE FROM cc_partial_payments WHERE card_key = ?').run(dbKey)
          const ntfyRes = await sendToNtfy({ bank, cardNumber, stmtDate, pmntDate, balance, minDue, sheetName: cfg?.name })
          return sendJson(res, 200, { ok: true, fullyPaid: true, totalPaid, ntfySent: Boolean(ntfyRes?.sent) })
        }

        db.prepare(
          `INSERT INTO cc_partial_payments (card_key, paid_amount, updated_at)
           VALUES (?, ?, datetime('now'))
           ON CONFLICT(card_key) DO UPDATE SET paid_amount = excluded.paid_amount, updated_at = datetime('now')`
        ).run(dbKey, totalPaid)
        return sendJson(res, 200, { ok: true, fullyPaid: false, totalPaid })
      }

      return sendJson(res, 404, { error: 'Unknown endpoint' })
    }

    // Serve static frontend files
    let filePath = path.join(distDir, urlPath === '/' ? 'index.html' : urlPath)
    if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distDir, 'index.html')
    }
    const ext = path.extname(filePath)
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
    })
    fs.createReadStream(filePath).pipe(res)
  } catch (err) {
    sendJson(res, 500, { error: err?.message || String(err) })
  }
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`cc-tracker listening on :${PORT}`)
})

function shutdown() {
  server.close(() => {
    try { db.close() } catch {}
    process.exit(0)
  })
  setTimeout(() => process.exit(0), 5000).unref()
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
