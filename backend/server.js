const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const { google } = require('googleapis');
require('dotenv').config();

const app = express();

/* ==========================================
   1. GLOBAL MIDDLEWARE & AUTHENTICATION
   ========================================== */
app.use(cors());
app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// 🛡️ Authelia Middleware: Extracts the username from Traefik headers
app.use((req, res, next) => {
  const username = req.headers['remote-user'] || req.headers['x-forwarded-user'] || 'guest_user';
  
  req.user = {
    username: username,
    name: req.headers['remote-name'] || 'Authenticated User'
  };
  
  next();
});

/* ==========================================
   2. DATABASE & GOOGLE SHEETS SETUP
   ========================================== */
// 🛢️ Postgres Database Setup (replaces retoolDb)
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  // Connection pool settings
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Database error handling
pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

// 📊 Google Sheets Setup (replaces ccTracker3)
const SPREADSHEET_ID = process.env.SPREADSHEET_ID || '1gp17P_xcGXEY1hn4Nn5qts0K13NoUP8UPVqgBDfHoEU';
const SHEET_NAME = process.env.SHEET_NAME || 'Tracker';

const auth = new google.auth.GoogleAuth({
  keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS || './google-credentials.json',
  scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
});
const sheets = google.sheets({ version: 'v4', auth });

// Helper to convert Google Sheet rows (Arrays) to Objects matching your layout
async function fetchSheetData(limit = 500) {
  try {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_NAME}!A1:I${limit + 1}`,
    });
    
    const rows = response.data.values;
    if (!rows || rows.length === 0) return [];

    const headers = rows[0];
    return rows.slice(1).map(row => {
      const rowObj = {};
      headers.forEach((header, index) => {
        rowObj[header] = row[index] !== undefined ? row[index] : '';
      });
      return rowObj;
    });
  } catch (error) {
    console.error('Error fetching sheet data:', error.message);
    throw error;
  }
}

// Internal numeric parser matching your exact Retool implementation
function parseNum(val) {
  if (!val) return 0;
  const n = parseFloat(String(val).replace(/,/g, ''));
  return isNaN(n) ? 0 : n;
}

/* ==========================================
   3. API ENDPOINTS
   ========================================== */

// Replaces getStatements.ts
app.get('/api/financial/getStatements', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 300;
    const data = await fetchSheetData(limit);

    const mapped = data.map((r) => ({
      bank: r['Bank'] ?? '',
      sender: r['Sender'] ?? '',
      fileName: r['Filename'] ?? '',
      stmtDate: r['Statement Date'] ?? '',
      pmntDate: r['Payment Due Date'] ?? '',
      cardNumber: r['Card Number'] ?? '',
      balance: r['Balance'] ?? '',
      minDue: r['Min Due'] ?? '',
      points: r['Points'] ?? '',
    })).sort((a, b) => {
      const da = new Date(a.stmtDate).getTime();
      const db = new Date(b.stmtDate).getTime();
      return isNaN(da) || isNaN(db) ? 0 : db - da;
    });

    res.json(mapped.slice(0, limit));
  } catch (error) {
    console.error('Error in getStatements:', error);
    res.status(500).json({ error: error.message });
  }
});

// Replaces getBalanceByBank.ts
app.get('/api/financial/getBalanceByBank', async (req, res) => {
  try {
    const data = await fetchSheetData(500);
    const latestByCard = new Map();

    for (const row of data) {
      const key = (row['Card Number'] || row['Bank']) ?? '';
      const existing = latestByCard.get(key);
      if (!existing) {
        latestByCard.set(key, row);
      } else {
        const dNew = new Date(row['Statement Date']).getTime();
        const dOld = new Date(existing['Statement Date']).getTime();
        if (!isNaN(dNew) && (isNaN(dOld) || dNew > dOld)) latestByCard.set(key, row);
      }
    }

    const mapped = Array.from(latestByCard.values())
      .map((r) => ({
        bank: r['Bank'] ?? '',
        cardNumber: r['Card Number'] ?? '',
        balance: parseNum(r['Balance']),
        minDue: parseNum(r['Min Due']),
        points: parseNum(r['Points']),
        stmtDate: r['Statement Date'] ?? '',
        pmntDate: r['Payment Due Date'] ?? '',
      }))
      .sort((a, b) => new Date(a.pmntDate).getTime() - new Date(b.pmntDate).getTime());

    res.json(mapped);
  } catch (error) {
    console.error('Error in getBalanceByBank:', error);
    res.status(500).json({ error: error.message });
  }
});

// Replaces getBalanceTrend.ts
app.get('/api/financial/getBalanceTrend', async (req, res) => {
  try {
    const data = await fetchSheetData(500);
    const byDate = new Map();

    for (const row of data) {
      const date = row['Statement Date'] ?? '';
      if (!date) continue;
      if (!byDate.has(date)) byDate.set(date, { total_balance: 0, total_min_due: 0, cards: new Set() });
      const entry = byDate.get(date);
      entry.total_balance += parseNum(row['Balance']);
      entry.total_min_due += parseNum(row['Min Due']);
      entry.cards.add((row['Card Number'] || row['Bank']) ?? '');
    }

    const mapped = Array.from(byDate.entries())
      .map(([stmtDate, v]) => ({
        stmtDate,
        total_balance: Math.round(v.total_balance * 100) / 100,
        total_min_due: Math.round(v.total_min_due * 100) / 100,
        card_count: v.cards.size,
      }))
      .sort((a, b) => {
        const da = new Date(a.stmtDate).getTime();
        const db = new Date(b.stmtDate).getTime();
        return isNaN(da) || isNaN(db) ? 0 : da - db;
      });

    res.json(mapped);
  } catch (error) {
    console.error('Error in getBalanceTrend:', error);
    res.status(500).json({ error: error.message });
  }
});

// Replaces getSummary.ts
app.get('/api/financial/getSummary', async (req, res) => {
  try {
    const rows = await fetchSheetData(500);
    const latestByCard = new Map();

    for (const row of rows) {
      const key = (row['Card Number'] || row['Bank']) ?? '';
      const existing = latestByCard.get(key);
      if (!existing) {
        latestByCard.set(key, row);
      } else {
        const dNew = new Date(row['Statement Date']).getTime();
        const dOld = new Date(existing['Statement Date']).getTime();
        if (!isNaN(dNew) && (isNaN(dOld) || dNew > dOld)) latestByCard.set(key, row);
      }
    }

    const latest = Array.from(latestByCard.values());
    const banks = new Set(rows.map((r) => r['Bank']).filter(Boolean));

    res.json({
      total_statements: rows.length,
      total_cards: latestByCard.size,
      total_banks: banks.size,
      total_balance: latest.reduce((s, r) => s + parseNum(r['Balance']), 0),
      total_min_due: latest.reduce((s, r) => s + parseNum(r['Min Due']), 0),
      total_points: latest.reduce((s, r) => s + parseNum(r['Points']), 0),
    });
  } catch (error) {
    console.error('Error in getSummary:', error);
    res.status(500).json({ error: error.message });
  }
});

// Replaces getPaidStatus.ts
app.get('/api/financial/getPaidStatus', async (req, res) => {
  try {
    const { year, month } = req.query;
    
    if (!year || !month) {
      return res.status(400).json({ error: 'Missing year or month parameter' });
    }

    const result = await pool.query(
      `SELECT card_key FROM cc_paid_status WHERE billing_year = $1 AND billing_month = $2`,
      [parseInt(year), parseInt(month)]
    );
    res.json(result.rows.map((r) => r.card_key));
  } catch (error) {
    console.error('Error in getPaidStatus:', error);
    res.status(500).json({ error: error.message });
  }
});

// Replaces togglePaidStatus.ts
app.post('/api/financial/togglePaidStatus', async (req, res) => {
  try {
    const { cardKey, year, month, paid } = req.body;

    if (!cardKey || !year || !month) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    if (paid) {
      await pool.query(
        `INSERT INTO cc_paid_status (card_key, billing_year, billing_month)
         VALUES ($1, $2, $3)
         ON CONFLICT (card_key, billing_year, billing_month) DO NOTHING`,
        [cardKey, parseInt(year), parseInt(month)]
      );
    } else {
      await pool.query(
        `DELETE FROM cc_paid_status WHERE card_key = $1 AND billing_year = $2 AND billing_month = $3`,
        [cardKey, parseInt(year), parseInt(month)]
      );
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Error in togglePaidStatus:', error);
    res.status(500).json({ error: error.message });
  }
});

// Health check endpoint for Docker container status
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  await pool.end();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  await pool.end();
  process.exit(0);
});

/* ==========================================
   4. START SERVER
   ========================================== */
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Backend Active on Port ${PORT}`);
  console.log(`📊 Spreadsheet ID: ${SPREADSHEET_ID}`);
  console.log(`📋 Sheet Name: ${SHEET_NAME}`);
  console.log(`🔐 Node Env: ${process.env.NODE_ENV || 'development'}`);
});
