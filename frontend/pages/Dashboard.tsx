import { useEffect, useState, useCallback, type ElementType } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Skeleton } from '../components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import {
  CreditCard,
  RefreshCw,
  AlertTriangle,
  Building2,
  Banknote,
  Clock,
  Check,
  CalendarCheck,
  X,
} from 'lucide-react'
import {
  useGetSummary,
  useGetBalanceByBank,
  useGetBalanceTrend,
  useGetStatements,
  useGetPaidStatus,
  useTogglePaidStatus,
} from '../hooks/backend/financial'
import StatementTable from './ui/StatementTable'
import type { Statement } from './ui/StatementTable'
import { CardNetworkIcon, BankCardThumb } from './ui/CardAssets'

// ── helpers ───────────────────────────────────────────────────────────────────

function fmt(n: number | null | undefined, opts?: Intl.NumberFormatOptions): string {
  if (n == null || isNaN(n)) return '—'
  return new Intl.NumberFormat('en-US', opts).format(n)
}

function fmtPHP(n: number | null | undefined): string {
  return fmt(n, { style: 'currency', currency: 'PHP', minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function fmtDate(val: string): string {
  if (!val) return '—'
  const d = new Date(val)
  return isNaN(d.getTime()) ? val : d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
}

// ── sub-components ────────────────────────────────────────────────────────────

function KPICard({
  title,
  value,
  sub,
  icon: Icon,
  loading,
  accent,
}: {
  title: string
  value: string
  sub?: string | undefined
  icon: ElementType
  loading: boolean
  accent?: string | undefined
}) {
  return (
    <Card className="relative overflow-hidden">
      <CardContent className="pt-3 pb-3 px-3 sm:pt-5 sm:pb-4 sm:px-5">
        <div className="flex items-start justify-between">
          <div className="space-y-0.5 sm:space-y-1 flex-1 min-w-0">
            <p className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wide truncate">
              {title}
            </p>
            {loading ? (
              <Skeleton className="h-6 sm:h-7 w-24 sm:w-28 mt-1" />
            ) : (
              <p className={`text-sm sm:text-2xl font-bold truncate leading-tight ${accent ?? 'text-foreground'}`}>
                {value}
              </p>
            )}
            {sub && !loading && (
              <p className="text-[10px] sm:text-xs text-muted-foreground truncate">{sub}</p>
            )}
          </div>
          <div className="ml-2 sm:ml-3 p-1.5 sm:p-2 rounded-lg bg-primary/10 shrink-0">
            <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ── main dashboard ────────────────────────────────────────────────────────────

export default function Dashboard() {
  const summary = useGetSummary()
  const balanceByBank = useGetBalanceByBank()
  const balanceTrend = useGetBalanceTrend()
  const statements = useGetStatements()

  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null)

  const getPaidStatus = useGetPaidStatus()
  const togglePaidStatusFn = useTogglePaidStatus()

  const today = new Date()
  const billingYear = today.getFullYear()
  const billingMonth = today.getMonth()

  function loadAll() {
    summary.trigger({})
    balanceByBank.trigger({})
    balanceTrend.trigger({})
    statements.trigger({ limit: 300 })
    getPaidStatus.trigger({ year: billingYear, month: billingMonth }, { skipCache: true })
    setLastRefreshed(new Date())
  }

  useEffect(() => {
    loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loading = summary.loading || balanceByBank.loading || balanceTrend.loading || statements.loading || getPaidStatus.loading
  const anyError = summary.error ?? balanceByBank.error ?? balanceTrend.error ?? statements.error
  const s = summary.data as {
    total_statements: number
    total_cards: number
    total_banks: number
    total_balance: number
    total_min_due: number
    total_points: number
  } | null

  const cards = (balanceByBank.data ?? []) as {
    bank: string
    cardNumber: string
    balance: number
    minDue: number
    points: number
    stmtDate: string
    pmntDate: string
  }[]

  const trend = (balanceTrend.data ?? []) as {
    stmtDate: string
    total_balance: number
    total_min_due: number
    card_count: number
  }[]

  const trendFormatted = trend.map((r) => ({
    ...r,
    label: fmtDate(r.stmtDate),
    balance_above_min: Math.max(0, r.total_balance - r.total_min_due),
  }))

  const stmtData = (statements.data ?? []) as Statement[]

  const nextMonthDate = new Date(today.getFullYear(), today.getMonth() + 1, 1)

  // Paid cards — persisted to DB for cross-device sync
  const paidCards = new Set<string>((getPaidStatus.data as string[] | null) ?? [])

  const togglePaid = useCallback(async (key: string) => {
    const isPaid = !paidCards.has(key)
    await togglePaidStatusFn.trigger({
      cardKey: key,
      year: billingYear,
      month: billingMonth,
      paid: isPaid,
    })
    getPaidStatus.trigger({ year: billingYear, month: billingMonth }, { skipCache: true })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paidCards, billingYear, billingMonth])

  // Due this week (next 7 days)
  const endOfWeek = new Date(today)
  endOfWeek.setDate(today.getDate() + 7)
  endOfWeek.setHours(23, 59, 59, 999)
  const dueThisWeek = cards.filter((c) => {
    if (!c.pmntDate) return false
    const d = new Date(c.pmntDate)
    return !isNaN(d.getTime()) && d >= today && d <= endOfWeek
  }).length

  // Adjusted totals — subtract paid cards so KPI tiles reflect current state
  const paidCount = cards.filter(c => paidCards.has(`${c.bank}||${c.cardNumber}||${c.pmntDate}`)).length
  const adjustedBalance = cards.reduce((sum, c) =>
    paidCards.has(`${c.bank}||${c.cardNumber}||${c.pmntDate}`) ? sum : sum + c.balance, 0)
  const adjustedMinDue = cards.reduce((sum, c) =>
    paidCards.has(`${c.bank}||${c.cardNumber}||${c.pmntDate}`) ? sum : sum + c.minDue, 0)
  const adjustedCards = cards.length - paidCount

  // Sort cards for the Cards tab:
  // 1) Unpaid, due this month (soonest first)
  // 2) Unpaid, due next month (soonest first)
  // 3) Paid cards (soonest first)
  // 4) Past due / no date (oldest first)
  const startOfCurrentMonth = new Date(today.getFullYear(), today.getMonth(), 1)
  const sortedCards = [...cards].sort((a, b) => {
    const isPaidA = paidCards.has(`${a.bank}||${a.cardNumber}||${a.pmntDate}`)
    const isPaidB = paidCards.has(`${b.bank}||${b.cardNumber}||${b.pmntDate}`)
    const da = new Date(a.pmntDate)
    const db = new Date(b.pmntDate)
    const validA = !isNaN(da.getTime())
    const validB = !isNaN(db.getTime())

    const bucketOf = (d: Date, valid: boolean, isPaid: boolean): number => {
      if (!valid) return isPaid ? 3 : 4
      const curMonth = d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear()
      const nxtMonth = d.getMonth() === nextMonthDate.getMonth() && d.getFullYear() === nextMonthDate.getFullYear()
      if (isPaid) return 3
      if (curMonth) return 0
      if (nxtMonth) return 1
      if (d < startOfCurrentMonth) return 4 // past due
      return 2 // future beyond next month
    }

    const ba = bucketOf(da, validA, isPaidA)
    const bb = bucketOf(db, validB, isPaidB)
    if (ba !== bb) return ba - bb
    if (!validA && !validB) return 0
    if (!validA) return 1
    if (!validB) return -1
    return da.getTime() - db.getTime()
  })
  const pastDueCards = cards
    .filter((c) => {
      if (!c.pmntDate || c.balance <= 0) return false
      const d = new Date(c.pmntDate)
      return !isNaN(d.getTime()) && d < startOfCurrentMonth
    })
    .sort((a, b) => new Date(a.pmntDate).getTime() - new Date(b.pmntDate).getTime())

  // Upcoming due dates — current & next month, excluding paid
  const upcomingDues = cards
    .filter((c) => {
      if (!c.pmntDate) return false
      const d = new Date(c.pmntDate)
      if (isNaN(d.getTime())) return false
      const sameMonth = (d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear())
      const nextMonth = (d.getMonth() === nextMonthDate.getMonth() && d.getFullYear() === nextMonthDate.getFullYear())
      return sameMonth || nextMonth
    })
    .sort((a, b) => new Date(a.pmntDate).getTime() - new Date(b.pmntDate).getTime())

  return (
    <div className="min-h-screen bg-background">
      {/* ── header ── */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-1.5 rounded-lg bg-primary text-primary-foreground">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground leading-tight">
                Credit Card Tracker
              </h1>
              {lastRefreshed && (
                <p className="text-xs text-muted-foreground">
                  Last updated {lastRefreshed.toLocaleTimeString()}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <Button
              size="sm"
              variant="outline"
              onClick={() => loadAll()}
              disabled={loading}
              className="gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>
        </div>
      </div>

      {/* ── body ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Error banner */}
        {anyError && (
          <Alert variant="destructive">
            <AlertTriangle className="w-4 h-4" />
            <AlertTitle>Failed to load data</AlertTitle>
            <AlertDescription className="text-sm">{anyError}</AlertDescription>
          </Alert>
        )}

        {/* ── KPI row ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <KPICard
            title="Total Balance"
            value={cards.length > 0 ? fmtPHP(adjustedBalance) : fmtPHP(s?.total_balance)}
            sub={
              paidCount > 0
                ? `${paidCount} card${paidCount !== 1 ? 's' : ''} paid • ${adjustedCards} remaining`
                : s
                ? `across ${s.total_cards} card${s.total_cards !== 1 ? 's' : ''}`
                : 'across all cards'
            }
            icon={Banknote}
            loading={summary.loading || balanceByBank.loading}
            accent="text-foreground"
          />
          <KPICard
            title="Min Due Total"
            value={cards.length > 0 ? fmtPHP(adjustedMinDue) : fmtPHP(s?.total_min_due)}
            sub={paidCount > 0 ? 'excluding paid cards' : 'combined minimum payments'}
            icon={CreditCard}
            loading={summary.loading || balanceByBank.loading}
            accent={undefined}
          />
          <KPICard
            title="Active Cards"
            value={s ? String(s.total_cards) : '—'}
            {...(s ? { sub: `across ${s.total_banks} bank${s.total_banks !== 1 ? 's' : ''}` } : {})}
            icon={Building2}
            loading={summary.loading}
          />
          <KPICard
            title="Due This Week"
            value={balanceByBank.loading ? '—' : String(dueThisWeek)}
            sub="payments due in next 7 days"
            icon={CalendarCheck}
            loading={balanceByBank.loading}
          />
        </div>

        {/* ── charts ── */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {/* Upcoming Due Dates — left */}
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="w-4 h-4 text-muted-foreground" />
                Upcoming Due Dates
              </CardTitle>
              <CardDescription>
                {today.toLocaleString('en-US', { month: 'long' })} &amp;{' '}
                {nextMonthDate.toLocaleString('en-US', { month: 'long' })}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-3 pb-3">
              {balanceByBank.loading ? (
                <div className="space-y-2">
                  {[1,2,3,4].map(i => <Skeleton key={i} className="h-14 w-full" />)}
                </div>
              ) : upcomingDues.length === 0 ? (
                <div className="flex items-center justify-center h-[200px] text-muted-foreground text-sm">
                  No upcoming payments
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[252px] overflow-y-auto pr-1">
                  {upcomingDues.map((c) => {
                    const cardKey = `${c.bank}||${c.cardNumber}||${c.pmntDate}`
                    const isPaid = paidCards.has(cardKey)
                    if (isPaid) return null
                    const dueDate = new Date(c.pmntDate)
                    const diffDays = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
                    const isOverdue = diffDays < 0
                    const isSoon = diffDays >= 0 && diffDays <= 7
                    return (
                      <div
                        key={cardKey}
                        className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm ${
                          isOverdue
                            ? 'bg-destructive/10 text-destructive'
                            : isSoon
                            ? 'bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300'
                            : 'hover:bg-muted/50'
                        }`}
                      >
                        {/* Bank card thumbnail */}
                        <BankCardThumb bank={c.bank} cardNumber={c.cardNumber} />

                        {/* Bank + card info */}
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm leading-tight truncate">{c.bank}</p>
                          <p className="text-[11px] opacity-60 font-mono">
                            {c.cardNumber ? `···· ${c.cardNumber.slice(-4)}` : 'No card #'}
                          </p>
                        </div>

                        {/* Date + balance */}
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold leading-tight">
                            {isNaN(dueDate.getTime()) ? c.pmntDate : dueDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </p>
                          <p className="text-[11px] opacity-60">
                            {isOverdue ? `${Math.abs(diffDays)}d overdue` : diffDays === 0 ? 'Due today' : `${diffDays}d left`}
                          </p>
                          {c.balance > 0 && (
                            <p className="text-base font-bold leading-tight mt-0.5">
                              {fmtPHP(c.balance)}
                            </p>
                          )}
                        </div>

                        {/* Paid button */}
                        <button
                          onClick={() => togglePaid(cardKey)}
                          title="Mark as paid"
                          className="p-1.5 rounded-full border border-border text-muted-foreground hover:border-primary hover:text-primary hover:bg-primary/10 transition-colors shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )
                  })}
                  {upcomingDues.every(c => paidCards.has(`${c.bank}||${c.cardNumber}||${c.pmntDate}`)) && upcomingDues.length > 0 && (
                    <div className="flex flex-col items-center justify-center py-3 text-muted-foreground text-sm gap-1">
                      <Check className="w-4 h-4 text-primary" />
                      All current payments marked as paid
                    </div>
                  )}

                  {/* Past due — cards from prior months with outstanding balance */}
                  {pastDueCards.filter(c => !paidCards.has(`${c.bank}||${c.cardNumber}||${c.pmntDate}`)).length > 0 && (
                    <>
                      <div className="flex items-center gap-2 pt-2 pb-1">
                        <div className="flex-1 h-px bg-border" />
                        <span className="text-[10px] font-semibold text-destructive uppercase tracking-wide">Past Due</span>
                        <div className="flex-1 h-px bg-border" />
                      </div>
                      {pastDueCards.map((c) => {
                        const cardKey = `${c.bank}||${c.cardNumber}||${c.pmntDate}`
                        if (paidCards.has(cardKey)) return null
                        const dueDate = new Date(c.pmntDate)
                        const diffDays = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
                        return (
                          <div key={cardKey} className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm bg-destructive/10 text-destructive">
                            <BankCardThumb bank={c.bank} cardNumber={c.cardNumber} />
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-sm leading-tight truncate">{c.bank}</p>
                              <p className="text-[11px] opacity-60 font-mono">
                                {c.cardNumber ? `\u00b7\u00b7\u00b7\u00b7 ${c.cardNumber.replace(/[^\d]/g, '').slice(-4)}` : 'No card #'}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-semibold">{dueDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                              <p className="text-[11px] opacity-60">{Math.abs(diffDays)}d overdue</p>
                              <p className="text-base font-bold leading-tight mt-0.5">{fmtPHP(c.balance)}</p>
                            </div>
                            <button onClick={() => togglePaid(cardKey)} title="Mark as paid"
                              className="p-1.5 rounded-full border border-destructive/40 text-destructive/60 hover:border-destructive hover:bg-destructive/10 transition-colors shrink-0">
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )
                      })}
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Balance Over Time — right */}
          <Card className="lg:col-span-3">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Balance Over Time</CardTitle>
              <CardDescription>Total balance and minimum due across all cards</CardDescription>
            </CardHeader>
            <CardContent>
              {balanceTrend.loading ? (
                <Skeleton className="h-[240px] w-full" />
              ) : trendFormatted.length === 0 ? (
                <div className="flex items-center justify-center h-[240px] text-muted-foreground text-sm">
                  No trend data available
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={trendFormatted} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `₱${(Number(v) / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: 12,
                      }}
                      formatter={(v, name) => [
                        fmtPHP(typeof v === 'number' ? v : 0),
                        name === 'total_min_due' ? 'Min Due' : 'Above Min Due',
                      ]}
                    />
                    <Legend
                      formatter={(v) => (v === 'total_min_due' ? 'Min Due' : 'Above Min Due')}
                      iconType="square"
                      iconSize={10}
                      wrapperStyle={{ fontSize: 12 }}
                    />
                    <Bar dataKey="total_min_due" stackId="a" fill="hsl(var(--chart-2))" />
                    <Bar dataKey="balance_above_min" stackId="a" fill="hsl(var(--chart-1))" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

        </div>

        {/* ── card tiles + statements tabs ── */}
        <Tabs defaultValue="cards">
          <TabsList className="mb-4">
            <TabsTrigger value="cards">Cards ({cards.length})</TabsTrigger>
            <TabsTrigger value="statements">All Statements ({stmtData.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="cards" className="mt-0">
            {balanceByBank.loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-36 rounded-xl" />
                ))}
              </div>
            ) : cards.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">No cards found</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {sortedCards.map((c) => {
                  const soon = (() => {
                    if (!c.pmntDate) return false
                    const d = new Date(c.pmntDate)
                    if (isNaN(d.getTime())) return false
                    const diff = (d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
                    return diff >= 0 && diff <= 7
                  })()
                  return (
                    <Card
                      key={c.cardNumber + c.bank}
                      className={`relative overflow-hidden transition-shadow hover:shadow-md ${
                        soon ? 'ring-1 ring-orange-400' : ''
                      }`}
                    >
                      <CardContent className="pt-4 pb-4 px-5">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <BankCardThumb bank={c.bank} cardNumber={c.cardNumber} />
                            <div className="min-w-0">
                              <p className="font-semibold text-foreground leading-tight">{c.bank}</p>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <p className="text-xs font-mono text-muted-foreground">
                                  {c.cardNumber ? `···· ${c.cardNumber.slice(-4)}` : 'No card #'}
                                </p>
                                <CardNetworkIcon cardNumber={c.cardNumber} className="h-3 w-auto" />
                              </div>
                            </div>
                          </div>
                          {soon && (
                            <Badge
                              variant="outline"
                              className="border-orange-400 text-orange-600 dark:text-orange-400 text-[10px] shrink-0"
                            >
                              Due Soon
                            </Badge>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-3 pt-3 border-t border-border">
                          <div>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
                              Balance
                            </p>
                            <p className="text-sm font-bold text-foreground mt-0.5">
                              {fmtPHP(c.balance)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
                              Min Due
                            </p>
                            <p className="text-sm font-semibold text-foreground mt-0.5">
                              {fmtPHP(c.minDue)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
                              Points
                            </p>
                            <p className="text-sm text-muted-foreground mt-0.5">
                              {c.points != null && !isNaN(c.points)
                                ? c.points.toLocaleString()
                                : '—'}
                            </p>
                          </div>
                        </div>

                        <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
                          <span>Stmt: {fmtDate(c.stmtDate)}</span>
                          <span
                            className={
                              soon ? 'text-orange-600 dark:text-orange-400 font-semibold' : ''
                            }
                          >
                            Due:{' '}
                            {c.pmntDate
                              ? new Date(c.pmntDate).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                })
                              : '—'}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="statements" className="mt-0 space-y-3">
            {/* Paid cards — revert panel */}
            {paidCards.size > 0 && (
              <div className="p-3 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800">
                <p className="text-xs font-semibold text-green-800 dark:text-green-300 mb-2 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  {paidCards.size} payment{paidCards.size !== 1 ? 's' : ''} marked as paid — click to revert
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[...paidCards].map((key) => {
                    const parts = key.split('||')
                    const bank = parts[0] ?? ''
                    const cardNum = parts[1] ?? ''
                    const pmntDate = parts[2] ?? ''
                    const last4 = cardNum.replace(/[^\d]/g, '').slice(-4)
                    const dateLabel = pmntDate
                      ? new Date(pmntDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                      : ''
                    return (
                      <button
                        key={key}
                        onClick={() => togglePaid(key)}
                        title="Revert paid status"
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-300 text-xs font-medium hover:bg-red-100 dark:hover:bg-red-900/30 hover:text-red-700 dark:hover:text-red-400 transition-colors group border border-green-200 dark:border-green-800 hover:border-red-300 dark:hover:border-red-700"
                      >
                        <Check className="w-3 h-3 group-hover:hidden" />
                        <X className="w-3 h-3 hidden group-hover:block" />
                        {bank}{last4 ? ` ···· ${last4}` : ''}{dateLabel ? ` · ${dateLabel}` : ''}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            {statements.loading ? (
              <div className="space-y-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <StatementTable data={stmtData} />
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
