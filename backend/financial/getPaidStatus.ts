type Params = {
  year: number
  month: number
}

export default async function getPaidStatus(req: { params: Params; user: User }) {
  const { year, month } = req.params
  const result = await retoolDb.query<{ card_key: string }>(
    `SELECT card_key FROM cc_paid_status WHERE billing_year = $1 AND billing_month = $2`,
    [year, month]
  )
  return result.data.map((r) => r.card_key)
}
