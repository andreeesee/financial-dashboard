import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../lib/shadcn/dialog'
import { Button } from '../../lib/shadcn/button'
import { Input } from '../../lib/shadcn/input'
import { Label } from '../../lib/shadcn/label'
import { Bell, Send, Play, Check } from 'lucide-react'

type ReminderConfig = {
  enabled: boolean
  timePht: string
  daysBefore: number[]
  ntfyEnabled: boolean
  ntfyUrl: string
  telegramEnabled: boolean
  hasTelegramToken: boolean
  telegramChatId: string
  telegramThreadId: string
}

const DAY_OPTIONS = [
  { day: 7, label: '7 days before' },
  { day: 3, label: '3 days before' },
  { day: 1, label: '1 day before (Tomorrow)' },
  { day: 0, label: 'On due date (Today)' },
]

export default function RemindersDialog({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved?: (msg: string) => void
}) {
  const [cfg, setCfg] = useState<ReminderConfig | null>(null)
  const [botToken, setBotToken] = useState('')
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    if (!open) return
    setStatus(null)
    setBotToken('')
    fetch('/api/reminders/config')
      .then((r) => r.json())
      .then((d) => setCfg(d))
      .catch((e) => setStatus({ ok: false, text: String(e) }))
  }, [open])

  function toggleDay(day: number) {
    if (!cfg) return
    const exists = cfg.daysBefore.includes(day)
    const next = exists ? cfg.daysBefore.filter((d) => d !== day) : [...cfg.daysBefore, day].sort((a, b) => b - a)
    setCfg({ ...cfg, daysBefore: next })
  }

  async function handleSave() {
    if (!cfg) return
    setSaving(true)
    setStatus(null)
    try {
      const res = await fetch('/api/reminders/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...cfg,
          ...(botToken.trim() ? { telegramBotToken: botToken.trim() } : {}),
        }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || `HTTP ${res.status}`)
      setCfg(d)
      setBotToken('')
      setStatus({ ok: true, text: `Saved! Daily check runs at ${d.timePht} PHT.` })
      onSaved?.(`Reminder schedule saved (${d.enabled ? `${d.timePht} PHT` : 'Paused'})`)
    } catch (e) {
      setStatus({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setSaving(false)
    }
  }

  async function handleTest() {
    setTesting(true)
    setStatus(null)
    try {
      const res = await fetch('/api/reminders/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      const d = await res.json()
      const parts: string[] = []
      if (d.ntfyOk !== null) parts.push(`Ntfy: ${d.ntfyOk ? 'OK' : 'Failed'}`)
      if (d.telegramOk !== null) parts.push(`Telegram: ${d.telegramOk ? 'OK' : 'Failed'}`)
      if (parts.length === 0) parts.push('No channels enabled')
      const allOk = (d.ntfyOk !== false) && (d.telegramOk !== false) && parts[0] !== 'No channels enabled'
      setStatus({ ok: allOk, text: `Test sent → ${parts.join(' • ')}` })
    } catch (e) {
      setStatus({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setTesting(false)
    }
  }

  async function handleRunNow() {
    setRunning(true)
    setStatus(null)
    try {
      const res = await fetch('/api/reminders/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun: false, force: false }),
      })
      const d = await res.json()
      const matched = d.due?.length ?? 0
      setStatus({
        ok: true,
        text: matched === 0
          ? `Checked ${d.checkedSheets} sheet(s): no unpaid cards match your reminder days today.`
          : `Found ${matched} matching unpaid card(s) • Sent: ${d.sent} • Already sent today: ${d.skippedAlreadySent}.`,
      })
    } catch (e) {
      setStatus({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setRunning(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-500" />
            Payment Reminders
          </DialogTitle>
          <DialogDescription>
            Automatically checks all connected sheets once per day and alerts only for unpaid cards (skipping paid &amp; ₱0 balances).
          </DialogDescription>
        </DialogHeader>

        {!cfg ? (
          <p className="text-sm text-muted-foreground py-4">Loading reminder settings…</p>
        ) : (
          <div className="space-y-4">
            {/* Master enable + Time */}
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
              <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.enabled}
                  onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })}
                  className="h-4 w-4 accent-indigo-500"
                />
                Enable Daily Reminders
              </label>
              <div className="flex items-center gap-2">
                <Label htmlFor="rem-time" className="text-xs text-muted-foreground">Time (PHT)</Label>
                <Input
                  id="rem-time"
                  type="time"
                  value={cfg.timePht}
                  onChange={(e) => setCfg({ ...cfg, timePht: e.target.value })}
                  className="h-8 w-28 text-xs font-mono"
                />
              </div>
            </div>

            {/* Days before due */}
            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">Remind Me When</Label>
              <div className="grid grid-cols-2 gap-2">
                {DAY_OPTIONS.map((opt) => {
                  const active = cfg.daysBefore.includes(opt.day)
                  return (
                    <button
                      key={opt.day}
                      type="button"
                      onClick={() => toggleDay(opt.day)}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium text-left transition-colors ${
                        active
                          ? 'border-primary bg-primary/10 text-foreground'
                          : 'border-border bg-card text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                          active ? 'bg-primary border-primary text-white' : 'border-border'
                        }`}
                      >
                        {active && <Check className="w-2.5 h-2.5" />}
                      </span>
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Ntfy channel */}
            <div className="space-y-2 pt-2 border-t border-border">
              <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.ntfyEnabled}
                  onChange={(e) => setCfg({ ...cfg, ntfyEnabled: e.target.checked })}
                  className="h-4 w-4 accent-indigo-500"
                />
                Ntfy Push Notification
              </label>
              {cfg.ntfyEnabled && (
                <div className="space-y-1 pl-6">
                  <Label htmlFor="ntfy-url" className="text-xs text-muted-foreground">Ntfy Topic URL</Label>
                  <Input
                    id="ntfy-url"
                    value={cfg.ntfyUrl}
                    onChange={(e) => setCfg({ ...cfg, ntfyUrl: e.target.value })}
                    placeholder="http://ntfy/eSOA or https://ntfy.sh/your-topic"
                    className="h-8 text-xs font-mono"
                  />
                </div>
              )}
            </div>

            {/* Telegram channel */}
            <div className="space-y-2 pt-2 border-t border-border">
              <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.telegramEnabled}
                  onChange={(e) => setCfg({ ...cfg, telegramEnabled: e.target.checked })}
                  className="h-4 w-4 accent-indigo-500"
                />
                Telegram Notification
              </label>
              {cfg.telegramEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-6">
                  <div className="space-y-1">
                    <Label htmlFor="tg-chat" className="text-xs text-muted-foreground">Chat ID</Label>
                    <Input
                      id="tg-chat"
                      value={cfg.telegramChatId}
                      onChange={(e) => setCfg({ ...cfg, telegramChatId: e.target.value })}
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tg-thread" className="text-xs text-muted-foreground">Thread / Topic ID (optional)</Label>
                    <Input
                      id="tg-thread"
                      value={cfg.telegramThreadId}
                      onChange={(e) => setCfg({ ...cfg, telegramThreadId: e.target.value })}
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="tg-tok" className="text-xs text-muted-foreground">
                      Bot Token {cfg.hasTelegramToken && '(leave blank to keep saved token)'}
                    </Label>
                    <Input
                      id="tg-tok"
                      type="password"
                      value={botToken}
                      placeholder={cfg.hasTelegramToken ? '••••••••••••••••' : '123456:ABC-DEF...'}
                      onChange={(e) => setBotToken(e.target.value)}
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                </div>
              )}
            </div>

            {status && (
              <p className={`text-xs font-medium ${status.ok ? 'text-teal-500' : 'text-destructive'}`}>
                {status.text}
              </p>
            )}

            {/* Quick actions */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" size="sm" onClick={handleTest} disabled={testing} className="gap-1.5 text-xs">
                <Send className="w-3.5 h-3.5" />
                {testing ? 'Sending…' : 'Send Test'}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={handleRunNow} disabled={running} className="gap-1.5 text-xs">
                <Play className="w-3.5 h-3.5" />
                {running ? 'Checking…' : 'Check Now'}
              </Button>
              <Button type="button" size="sm" onClick={handleSave} disabled={saving} className="gap-1.5 text-xs ml-auto">
                <Check className="w-3.5 h-3.5" />
                {saving ? 'Saving…' : 'Save Settings'}
              </Button>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
