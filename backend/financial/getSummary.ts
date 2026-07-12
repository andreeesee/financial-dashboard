const SPREADSHEET_ID = '1gp17P_xcGXEY1hn4Nn5qts0K13NoUP8UPVqgBDfHoEU'
const SHEET_NAME = 'Tracker'

type Params = Record<string, never>

export type SummaryRow = {
  total_statements: number
  total_cards: number
  total_banks: number
  total_balance: number
  total_min_due: number
  total_points: number
}

type SheetRow = {
  Bank: string
  'Card Number': string
  Balance: string
  'Min Due': string
  Points: string
  'Statement Date': string
}

function parseNum(val: string): number {
  if (!val) return 0
  const n = parseFloat(val.replace(/,/g, ''))
  return isNaN(n) ? 0 : n
}

async function fromSheets(): Promise<SummaryRow> {
  const result = await ccTracker3.read<SheetRow>({
    spreadsheetId: SPREADSHEET_ID,
    sheetName: SHEET_NAME,
    limit: 500,
  })
  const rows = result.data
  const latestByCard = new Map<string, SheetRow>()
  for (const row of rows) {
    const key = (row['Card Number'] || row['Bank']) ?? ''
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
  const banks = new Set(rows.map((r) => r['Bank']).filter(Boolean))
  return {
    total_statements: rows.length,
    total_cards: latestByCard.size,
    total_banks: banks.size,
    total_balance: latest.reduce((s, r) => s + parseNum(r['Balance']), 0),
    total_min_due: latest.reduce((s, r) => s + parseNum(r['Min Due']), 0),
    total_points: latest.reduce((s, r) => s + parseNum(r['Points']), 0),
  }
}

export default async function getSummary(req: { params: Params; user: User }) {
  return fromSheets()
}
