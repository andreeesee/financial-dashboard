const SPREADSHEET_ID = '1gp17P_xcGXEY1hn4Nn5qts0K13NoUP8UPVqgBDfHoEU'
const SHEET_NAME = 'Tracker'

type Params = Record<string, never>

export type TrendRow = {
  stmtDate: string
  total_balance: number
  total_min_due: number
  card_count: number
}

type SheetRow = {
  'Statement Date': string
  Balance: string
  'Min Due': string
  'Card Number': string
  Bank: string
}

function parseNum(val: string): number {
  if (!val) return 0
  const n = parseFloat(val.replace(/,/g, ''))
  return isNaN(n) ? 0 : n
}

async function fromSheets(): Promise<TrendRow[]> {
  const result = await ccTracker3.read<SheetRow>({
    spreadsheetId: SPREADSHEET_ID,
    sheetName: SHEET_NAME,
    limit: 500,
  })
  const byDate = new Map<string, { total_balance: number; total_min_due: number; cards: Set<string> }>()
  for (const row of result.data) {
    const date = row['Statement Date'] ?? ''
    if (!date) continue
    if (!byDate.has(date)) byDate.set(date, { total_balance: 0, total_min_due: 0, cards: new Set() })
    const entry = byDate.get(date)!
    entry.total_balance += parseNum(row['Balance'])
    entry.total_min_due += parseNum(row['Min Due'])
    entry.cards.add((row['Card Number'] || row['Bank']) ?? '')
  }
  return Array.from(byDate.entries())
    .map(([stmtDate, v]) => ({
      stmtDate,
      total_balance: Math.round(v.total_balance * 100) / 100,
      total_min_due: Math.round(v.total_min_due * 100) / 100,
      card_count: v.cards.size,
    }))
    .sort((a, b) => {
      const da = new Date(a.stmtDate).getTime()
      const db = new Date(b.stmtDate).getTime()
      return isNaN(da) || isNaN(db) ? 0 : da - db
    })
}

export default async function getBalanceTrend(req: { params: Params; user: User }) {
  return fromSheets()
}
