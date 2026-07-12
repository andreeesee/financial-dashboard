const SPREADSHEET_ID = '1gp17P_xcGXEY1hn4Nn5qts0K13NoUP8UPVqgBDfHoEU'
const SHEET_NAME = 'Tracker'

type Params = {
  limit?: number
}

export type Statement = {
  bank: string
  sender: string
  fileName: string
  stmtDate: string
  pmntDate: string
  cardNumber: string
  balance: string
  minDue: string
  points: string
}

type SheetRow = {
  Bank: string
  Sender: string
  Filename: string
  'Statement Date': string
  'Payment Due Date': string
  'Card Number': string
  Balance: string
  'Min Due': string
  Points: string
}

async function fromSheets(limit: number): Promise<Statement[]> {
  const result = await ccTracker3.read<SheetRow>({
    spreadsheetId: SPREADSHEET_ID,
    sheetName: SHEET_NAME,
    limit,
  })
  return result.data
    .map((r) => ({
      bank: r['Bank'] ?? '',
      sender: r['Sender'] ?? '',
      fileName: r['Filename'] ?? '',
      stmtDate: r['Statement Date'] ?? '',
      pmntDate: r['Payment Due Date'] ?? '',
      cardNumber: r['Card Number'] ?? '',
      balance: r['Balance'] ?? '',
      minDue: r['Min Due'] ?? '',
      points: r['Points'] ?? '',
    }))
    .sort((a, b) => {
      const da = new Date(a.stmtDate).getTime()
      const db = new Date(b.stmtDate).getTime()
      return isNaN(da) || isNaN(db) ? 0 : db - da
    })
}

export default async function getStatements(req: { params: Params; user: User }) {
  const limit = req.params.limit ?? 300
  return fromSheets(limit)
}
