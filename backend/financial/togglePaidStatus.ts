type Params = {
  cardKey: string
  year: number
  month: number
  paid: boolean
}

export default async function togglePaidStatus(req: { params: Params; user: User }) {
  const { cardKey, year, month, paid } = req.params

  if (paid) {
    await retoolDb.query(
      `INSERT INTO cc_paid_status (card_key, billing_year, billing_month)
       VALUES ($1, $2, $3)
       ON CONFLICT (card_key, billing_year, billing_month) DO NOTHING`,
      [cardKey, year, month]
    )
  } else {
    await retoolDb.query(
      `DELETE FROM cc_paid_status WHERE card_key = $1 AND billing_year = $2 AND billing_month = $3`,
      [cardKey, year, month]
    )
  }

  return { ok: true }
}
