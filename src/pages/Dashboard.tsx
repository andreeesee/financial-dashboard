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
  Cell,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../lib/shadcn/card'
import { Badge } from '../lib/shadcn/badge'
import { Button } from '../lib/shadcn/button'
import { Skeleton } from '../lib/shadcn/skeleton'
import { Alert, AlertDescription, AlertTitle } from '../lib/shadcn/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../lib/shadcn/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../lib/shadcn/dialog'
import { Input } from '../lib/shadcn/input'
import { Label } from '../lib/shadcn/label'
import { RadioGroup, RadioGroupItem } from '../lib/shadcn/radio-group'
import {
  CreditCard,
  RefreshCw,
  AlertTriangle,
  Building2,
  Banknote,
  Clock,
  Check,
  CalendarCheck,
  Database,
  Sun,
  Moon,
  Undo2,
  Bell,
  FileText,
} from 'lucide-react'
import {
  useGetSummary,
  useGetBalanceByBank,
  useGetBalanceTrend,
  useGetStatements,
  useGetPaidStatus,
  useGetPartialPayments,
  useTogglePaidStatus,
} from '../hooks/backend/financial'
import StatementTable from './ui/StatementTable'
import type { Statement } from './ui/StatementTable'
import { CardNetworkIcon, BankCardThumb } from './ui/CardAssets'
import SourcesDialog, { type SheetSource } from './ui/SourcesDialog'
import RemindersDialog from './ui/RemindersDialog'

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

type KPIColor = 'indigo' | 'rose' | 'teal' | 'amber'

const kpiColorMap: Record<KPIColor, { border: string; iconBg: string; iconColor: string; valueColor: string }> = {
  indigo: {
    border: 'border-l-4 border-l-indigo-500',
    iconBg: 'bg-indigo-100 dark:bg-indigo-900/40',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
    valueColor: 'text-indigo-700 dark:text-indigo-300',
  },
  rose: {
    border: 'border-l-4 border-l-rose-500',
    iconBg: 'bg-rose-100 dark:bg-rose-900/40',
    iconColor: 'text-rose-600 dark:text-rose-400',
    valueColor: 'text-rose-700 dark:text-rose-300',
  },
  teal: {
    border: 'border-l-4 border-l-teal-500',
    iconBg: 'bg-teal-100 dark:bg-teal-900/40',
    iconColor: 'text-teal-600 dark:text-teal-400',
    valueColor: 'text-teal-700 dark:text-teal-300',
  },
  amber: {
    border: 'border-l-4 border-l-amber-500',
    iconBg: 'bg-amber-100 dark:bg-amber-900/40',
    iconColor: 'text-amber-600 dark:text-amber-400',
    valueColor: 'text-amber-700 dark:text-amber-300',
  },
}

function KPICard({
  title,
  value,
  sub,
  icon: Icon,
  loading,
  color = 'indigo',
}: {
  title: string
  value: string
  sub?: string | undefined
  icon: ElementType
  loading: boolean
  color?: KPIColor
  accent?: string | undefined
}) {
  const c = kpiColorMap[color]
  return (
    <Card className={`relative overflow-hidden ${c.border} shadow-sm hover:shadow-md transition-shadow`}>
      <CardContent className="pt-3 pb-3 px-3 sm:pt-5 sm:pb-4 sm:px-5">
        <div className="flex items-start justify-between">
          <div className="space-y-0.5 sm:space-y-1 flex-1 min-w-0">
            <p className="text-[10px] sm:text-xs font-semibold text-muted-foreground uppercase tracking-wider truncate">
              {title}
            </p>
            {loading ? (
              <Skeleton className="h-6 sm:h-7 w-24 sm:w-28 mt-1" />
            ) : (
              <p className={`text-sm sm:text-2xl font-bold truncate leading-tight ${c.valueColor}`}>
                {value}
              </p>
            )}
            {sub && !loading && (
              <p className="text-[10px] sm:text-xs text-muted-foreground truncate">{sub}</p>
            )}
          </div>
          <div className={`ml-2 sm:ml-3 p-1.5 sm:p-2.5 rounded-xl ${c.iconBg} shrink-0`}>
            <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${c.iconColor}`} />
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
  const [cardFilter, setCardFilter] = useState<'all' | 'unpaid' | 'soon' | 'paid'>('all')
  const [cardSort, setCardSort] = useState<'due' | 'bal_desc' | 'bal_asc' | 'bank'>('due')
  const [selectedCard, setSelectedCard] = useState<string>('__all__')
  const [cardSearch, setCardSearch] = useState('')
  const [chartTab, setChartTab] = useState<'byCard' | 'overTime'>('byCard')
  const [toast, setToast] = useState<string | null>(null)

  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur))
    }, 3500)
  }
  const [sheets, setSheets] = useState<SheetSource[]>([])
  const [activeSheetId, setActiveSheetId] = useState<string>(() => localStorage.getItem('cc_active_sheet') || 'default')
  const [sourcesOpen, setSourcesOpen] = useState(false)
  const [remindersOpen, setRemindersOpen] = useState(false)
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('cc_theme')
    const isDark = saved ? saved === 'dark' : true
    document.documentElement.classList.toggle('dark', isDark)
    return isDark
  })

  function toggleTheme() {
    setDarkMode((prev) => {
      const next = !prev
      document.documentElement.classList.toggle('dark', next)
      localStorage.setItem('cc_theme', next ? 'dark' : 'light')
      return next
    })
  }

  const getPaidStatus = useGetPaidStatus()
  const partialPayments = useGetPartialPayments()
  const togglePaidStatusFn = useTogglePaidStatus()

  // ── payment dialog state ──
  type PayDialogData = {
    cardKey: string
    bank: string
    cardNumber: string
    stmtDate: string
    pmntDate: string
    balance: number
    minDue: number
    remaining: number
  }
  const [payDialog, setPayDialog] = useState<PayDialogData | null>(null)
  const [payMode, setPayMode] = useState<'full' | 'partial'>('full')
  const [payAmount, setPayAmount] = useState('')

  const today = new Date()
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const billingYear = today.getFullYear()
  const billingMonth = today.getMonth() // 0-based, matches existing DB records

  function loadAll(force = false, sheetOverride?: string) {
    const sid = sheetOverride ?? activeSheetId
    const opts = force ? { skipCache: true } : undefined
    summary.trigger({ sheetId: sid }, opts)
    balanceByBank.trigger({ sheetId: sid }, opts)
    balanceTrend.trigger({ sheetId: sid }, opts)
    statements.trigger({ limit: 300, sheetId: sid }, opts)
    getPaidStatus.trigger({ year: billingYear, month: billingMonth, sheetId: sid }, { skipCache: true })
    partialPayments.trigger({ sheetId: sid }, { skipCache: true })
    setLastRefreshed(new Date())
  }

  async function fetchSheets(selectId?: string) {
    try {
      const res = await fetch('/api/sheets')
      const d = await res.json()
      const list = (d.sheets || []) as SheetSource[]
      setSheets(list)
      const desired = selectId || activeSheetId
      const valid = list.find((x) => x.id === desired)?.id || list[0]?.id || 'default'
      setActiveSheetId(valid)
      localStorage.setItem('cc_active_sheet', valid)
      loadAll(Boolean(selectId), valid)
    } catch {
      loadAll()
    }
  }

  function handleSelectSheet(id: string) {
    setActiveSheetId(id)
    localStorage.setItem('cc_active_sheet', id)
    loadAll(false, id)
  }

  useEffect(() => {
    fetchSheets()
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
    fileName?: string
    fileUrl?: string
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

  // Partial payments per card key — persisted in cc_partial_payments
  const partialMap = new Map<string, number>(
    ((partialPayments.data as { cardKey: string; amount: number }[] | null) ?? []).map((p) => [p.cardKey, p.amount])
  )

  function cardKeyOf(c: { bank: string; cardNumber: string; pmntDate: string }): string {
    return `${c.bank}||${c.cardNumber}||${c.pmntDate}`
  }
  function partialOf(c: { bank: string; cardNumber: string; pmntDate: string }): number {
    return partialMap.get(cardKeyOf(c)) ?? 0
  }
  // Balance after deducting recorded partial payments
  function effBalance(c: { bank: string; cardNumber: string; pmntDate: string; balance: number }): number {
    return Math.max(0, c.balance - partialOf(c))
  }
  // Zero-balance card (nothing due this cycle)
  function isZeroBalance(c: { balance: number; minDue: number }): boolean {
    return c.balance <= 0 && c.minDue <= 0
  }
  // Fully paid = explicitly marked, or partial payments have covered the balance
  function isCardPaid(c: { bank: string; cardNumber: string; pmntDate: string; balance: number }): boolean {
    return paidCards.has(cardKeyOf(c)) || (c.balance > 0 && effBalance(c) <= 0)
  }

  // Open the payment dialog (full or partial)
  function openPaymentDialog(c: { bank: string; cardNumber: string; stmtDate: string; pmntDate: string; balance: number; minDue: number }) {
    setPayDialog({
      cardKey: cardKeyOf(c),
      bank: c.bank,
      cardNumber: c.cardNumber,
      stmtDate: c.stmtDate,
      pmntDate: c.pmntDate,
      balance: c.balance,
      minDue: c.minDue,
      remaining: effBalance(c),
    })
    setPayMode('full')
    setPayAmount(effBalance(c) > 0 ? String(effBalance(c)) : '')
  }

  // Un-mark a fully paid card (also clears its partial payment ledger)
  const unmarkPaid = useCallback(async (key: string) => {
    await togglePaidStatusFn.trigger({
      sheetId: activeSheetId,
      cardKey: key,
      year: billingYear,
      month: billingMonth,
      paid: false,
    })
    getPaidStatus.trigger({ year: billingYear, month: billingMonth, sheetId: activeSheetId }, { skipCache: true })
    partialPayments.trigger({ sheetId: activeSheetId }, { skipCache: true })
    const bankLabel = key.split('||')[0] || 'Card'
    showToast(`Reverted payment status for ${bankLabel}`)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billingYear, billingMonth, activeSheetId])

  // Record the payment: full marks the card paid, partial deducts from the balance
  const confirmPayment = useCallback(async () => {
    if (!payDialog) return
    const amount = payMode === 'full' ? payDialog.remaining : parseFloat(payAmount)
    if (payMode === 'partial' && (!amount || isNaN(amount) || amount <= 0)) return
    const result = (await togglePaidStatusFn.trigger({
      sheetId: activeSheetId,
      cardKey: payDialog.cardKey,
      year: billingYear,
      month: billingMonth,
      paid: true,
      amount,
      bank: payDialog.bank,
      cardNumber: payDialog.cardNumber,
      stmtDate: payDialog.stmtDate,
      pmntDate: payDialog.pmntDate,
      balance: payDialog.balance,
      minDue: payDialog.minDue,
    })) as { ok?: boolean; fullyPaid?: boolean; ntfySent?: boolean } | null
    getPaidStatus.trigger({ year: billingYear, month: billingMonth, sheetId: activeSheetId }, { skipCache: true })
    partialPayments.trigger({ sheetId: activeSheetId }, { skipCache: true })
    if (result?.fullyPaid) {
      showToast(`${payDialog.bank} marked paid${result.ntfySent ? ' • Ntfy sent' : ''}`)
    } else if (result?.ok) {
      showToast(`Recorded ${fmtPHP(amount)} partial payment for ${payDialog.bank}`)
    }
    setPayDialog(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payDialog, payMode, payAmount, billingYear, billingMonth, activeSheetId])

  // Due this week (next 7 days, inclusive of cards due TODAY)
  const endOfWeek = new Date(startOfToday)
  endOfWeek.setDate(startOfToday.getDate() + 7)
  endOfWeek.setHours(23, 59, 59, 999)
  const dueThisWeekCards = cards.filter((c) => {
    if (!c.pmntDate || c.balance <= 0 || isCardPaid(c)) return false
    const d = new Date(c.pmntDate)
    return !isNaN(d.getTime()) && d >= startOfToday && d <= endOfWeek
  })
  const dueThisWeek = dueThisWeekCards.length
  const dueThisWeekTotal = dueThisWeekCards.reduce((sum, c) => sum + effBalance(c), 0)

  // Adjusted totals — subtract paid & zero-balance cards so KPI tiles reflect current state
  const paidCount = cards.filter(c => isCardPaid(c)).length
  const zeroBalanceCount = cards.filter(c => !isCardPaid(c) && isZeroBalance(c)).length
  const unpaidCount = cards.length - paidCount - zeroBalanceCount
  const adjustedBalance = cards.reduce((sum, c) =>
    isCardPaid(c) ? sum : sum + effBalance(c), 0)
  const adjustedMinDue = cards.reduce((sum, c) =>
    isCardPaid(c) ? sum : sum + c.minDue, 0)
  const adjustedCards = unpaidCount
  const totalCycleBalance = cards.reduce((sum, c) => sum + Math.max(0, c.balance), 0)
  const totalSettledAmount = Math.max(0, totalCycleBalance - adjustedBalance)
  const settledPct = totalCycleBalance > 0 ? Math.min(100, Math.round((totalSettledAmount / totalCycleBalance) * 100)) : 0

  // Unpaid balances per card (for horizontal "Balance by Card" bar chart)
  const CHART_PALETTE = ['#6366f1', '#14b8a6', '#f59e0b', '#f43f5e', '#8b5cf6', '#06b6d4', '#ec4899', '#10b981']
  const balanceByCardChart = cards
    .filter((c) => !isCardPaid(c) && effBalance(c) > 0)
    .map((c) => ({
      name: c.bank,
      shortName: c.bank.length > 18 ? `${c.bank.slice(0, 17)}…` : c.bank,
      balance: Math.round(effBalance(c) * 100) / 100,
      minDue: Math.round(c.minDue * 100) / 100,
      share: adjustedBalance > 0 ? Math.round((effBalance(c) / adjustedBalance) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 10)

  // Sort cards for the Cards tab:
  // 1) Unpaid, due this month (soonest first)
  // 2) Unpaid, due next month (soonest first)
  // 3) Paid cards (soonest first)
  // 4) Past due / no date (oldest first)
  const startOfCurrentMonth = new Date(today.getFullYear(), today.getMonth(), 1)
  const sortedCards = [...cards].sort((a, b) => {
    const isPaidA = isCardPaid(a)
    const isPaidB = isCardPaid(b)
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
      if (!c.pmntDate || c.balance <= 0 || isCardPaid(c)) return false
      const d = new Date(c.pmntDate)
      return !isNaN(d.getTime()) && d < startOfCurrentMonth
    })
    .sort((a, b) => new Date(a.pmntDate).getTime() - new Date(b.pmntDate).getTime())

  // Upcoming due dates — current & next month, excluding paid and zero-balance
  const cycleCandidates = cards
    .filter((c) => {
      if (!c.pmntDate || c.balance <= 0) return false
      const d = new Date(c.pmntDate)
      if (isNaN(d.getTime())) return false
      const sameMonth = (d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear())
      const nextMonth = (d.getMonth() === nextMonthDate.getMonth() && d.getFullYear() === nextMonthDate.getFullYear())
      return sameMonth || nextMonth
    })
  const upcomingDues = cycleCandidates
    .filter((c) => !isCardPaid(c))
    .sort((a, b) => new Date(a.pmntDate).getTime() - new Date(b.pmntDate).getTime())

  return (
    <div className="min-h-screen bg-background">
      {/* ── header ── */}
      <div className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur">
        {/* top accent stripe */}
        <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-teal-400" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold leading-tight bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400 bg-clip-text text-transparent">
                Credit Card Tracker
              </h1>
              {lastRefreshed && (
                <p className="text-[11px] text-muted-foreground">
                  Updated {lastRefreshed.toLocaleTimeString()}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {sheets.length > 1 && (
              <select
                value={activeSheetId}
                onChange={(e) => handleSelectSheet(e.target.value)}
                className="h-8 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {sheets.map((sh) => (
                  <option key={sh.id} value={sh.id}>
                    {sh.name}
                  </option>
                ))}
              </select>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => setRemindersOpen(true)}
              className="gap-1.5"
              title="Configure payment reminders"
            >
              <Bell className="w-3.5 h-3.5 text-amber-500" />
              <span className="hidden sm:inline font-medium">Reminders</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSourcesOpen(true)}
              className="gap-1.5"
              title="Manage Google Sheet sources"
            >
              <Database className="w-3.5 h-3.5 text-indigo-500" />
              <span className="hidden sm:inline font-medium">Sources</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={toggleTheme}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="px-2"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-500" />}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => loadAll(true)}
              disabled={loading}
              className="gap-1.5 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-indigo-500 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline text-indigo-600 dark:text-indigo-400 font-medium">Refresh</span>
            </Button>
          </div>
        </div>
      </div>

      {/* ── body ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-8">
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
            title="Remaining Balance"
            value={cards.length > 0 ? fmtPHP(adjustedBalance) : fmtPHP(s?.total_balance)}
            sub={
              paidCount > 0 || settledPct > 0
                ? `${settledPct}% settled • ${paidCount} paid, ${adjustedCards} left`
                : s
                ? `across ${s.total_cards} card${s.total_cards !== 1 ? 's' : ''}`
                : 'across all cards'
            }
            icon={Banknote}
            loading={summary.loading || balanceByBank.loading}
            color="indigo"
          />
          <KPICard
            title="Min Due Remaining"
            value={cards.length > 0 ? fmtPHP(adjustedMinDue) : fmtPHP(s?.total_min_due)}
            sub={
              adjustedBalance > 0
                ? `${Math.round((adjustedMinDue / adjustedBalance) * 100)}% of remaining balance`
                : paidCount > 0
                ? 'excluding paid cards'
                : 'combined minimum payments'
            }
            icon={CreditCard}
            loading={summary.loading || balanceByBank.loading}
            color="rose"
          />
          <KPICard
            title="Active Cards"
            value={s ? String(s.total_cards) : '—'}
            sub={
              s
                ? `${s.total_banks} banks • ${Math.round(s.total_points).toLocaleString()} pts`
                : undefined
            }
            icon={Building2}
            loading={summary.loading}
            color="teal"
          />
          <KPICard
            title="Due This Week"
            value={balanceByBank.loading ? '—' : String(dueThisWeek)}
            sub={
              dueThisWeek > 0
                ? `${fmtPHP(dueThisWeekTotal)} due in 7d`
                : 'no payments due in next 7d'
            }
            icon={CalendarCheck}
            loading={balanceByBank.loading}
            color="amber"
          />
        </div>

        {/* Cycle payoff progress bar */}
        {!balanceByBank.loading && totalCycleBalance > 0 && (
          <div className="rounded-xl border border-border bg-card px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 shadow-sm">
            <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Cycle Payoff Progress
              </span>
              <span className="text-xs font-bold text-teal-600 dark:text-teal-400 tabular-nums">
                {settledPct}%
              </span>
            </div>
            <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-teal-400 transition-all duration-500"
                style={{ width: `${settledPct}%` }}
              />
            </div>
            <span className="text-xs text-muted-foreground tabular-nums shrink-0">
              <strong className="text-foreground">{fmtPHP(totalSettledAmount)}</strong> of {fmtPHP(totalCycleBalance)} settled
            </span>
          </div>
        )}

        {/* ── charts ── */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {/* Upcoming Due Dates — left */}
          <Card className="lg:col-span-2 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <span className="p-1 rounded-md bg-amber-100 dark:bg-amber-900/40">
                  <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                </span>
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
                    if (isCardPaid(c)) return null
                    const partialAmt = partialOf(c)
                    const remaining = effBalance(c)
                    const dueDate = new Date(c.pmntDate)
                    const diffDays = Math.floor((dueDate.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24))
                    const isOverdue = diffDays < 0
                    const isSoon = diffDays >= 0 && diffDays <= 7
                    return (
                      <div
                        key={cardKey}
                        className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm ${
                          isOverdue
                            ? 'bg-destructive/10 text-destructive'
                            : isSoon
                            ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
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
                              {fmtPHP(remaining)}
                            </p>
                          )}
                          {partialAmt > 0 && (
                            <p className="text-[10px] text-primary font-medium">
                              {fmtPHP(partialAmt)} paid
                            </p>
                          )}
                        </div>

                        {/* Paid button */}
                        <button
                          onClick={() => openPaymentDialog(c)}
                          title="Record payment"
                          className="p-1.5 rounded-full border border-border text-muted-foreground hover:border-primary hover:text-primary hover:bg-primary/10 transition-colors shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )
                  })}
                  {cycleCandidates.length > 0 && upcomingDues.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-3 text-muted-foreground text-sm gap-1">
                      <Check className="w-4 h-4 text-primary" />
                      All current payments marked as paid
                    </div>
                  )}

                  {/* Past due — cards from prior months with outstanding balance */}
                  {pastDueCards.length > 0 && (
                    <>
                      <div className="flex items-center gap-2 pt-2 pb-1">
                        <div className="flex-1 h-px bg-border" />
                        <span className="text-[10px] font-semibold text-destructive uppercase tracking-wide">Past Due</span>
                        <div className="flex-1 h-px bg-border" />
                      </div>
                      {pastDueCards.map((c) => {
                        const cardKey = `${c.bank}||${c.cardNumber}||${c.pmntDate}`
                        if (isCardPaid(c)) return null
                        const partialAmt = partialOf(c)
                        const remaining = effBalance(c)
                        const dueDate = new Date(c.pmntDate)
                        const diffDays = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
                        return (
                          <div key={cardKey} className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm bg-destructive/10 text-destructive">
                            <BankCardThumb bank={c.bank} cardNumber={c.cardNumber} />
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-sm leading-tight truncate">{c.bank}</p>
                              <p className="text-[11px] opacity-60 font-mono">
                                {c.cardNumber ? `···· ${c.cardNumber.replace(/[^\d]/g, '').slice(-4)}` : 'No card #'}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-semibold">{dueDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                              <p className="text-[11px] opacity-60">{Math.abs(diffDays)}d overdue</p>
                              <p className="text-base font-bold leading-tight mt-0.5">{fmtPHP(remaining)}</p>
                              {partialAmt > 0 && (
                                <p className="text-[10px] font-medium opacity-80">{fmtPHP(partialAmt)} paid</p>
                              )}
                            </div>
                            <button onClick={() => openPaymentDialog(c)} title="Record payment"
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

          {/* Analytics Card — Balance by Card & Balance Over Time */}
          <Card className="lg:col-span-3 shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <span className="p-1 rounded-md bg-indigo-100 dark:bg-indigo-900/40">
                      <Banknote className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    </span>
                    {chartTab === 'byCard' ? 'Unpaid Balance by Card' : 'Balance Over Time'}
                  </CardTitle>
                  <CardDescription className="mt-0.5">
                    {chartTab === 'byCard'
                      ? 'Top unpaid cards ranked by remaining balance'
                      : 'Total balance and minimum due across all cards'}
                  </CardDescription>
                </div>
                <div className="inline-flex rounded-lg bg-muted p-0.5 border border-border">
                  <button
                    type="button"
                    onClick={() => setChartTab('byCard')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      chartTab === 'byCard'
                        ? 'bg-card text-indigo-600 dark:text-indigo-400 shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    By Card
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartTab('overTime')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      chartTab === 'overTime'
                        ? 'bg-card text-indigo-600 dark:text-indigo-400 shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Over Time
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {chartTab === 'byCard' ? (
                balanceByBank.loading ? (
                  <Skeleton className="h-[250px] w-full" />
                ) : balanceByCardChart.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-[250px] text-muted-foreground text-sm gap-1">
                    <Check className="w-5 h-5 text-teal-500" />
                    All card balances are settled!
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart
                      data={balanceByCardChart}
                      layout="vertical"
                      margin={{ top: 4, right: 18, left: 6, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => `₱${(Number(v) / 1000).toFixed(0)}k`}
                      />
                      <YAxis
                        type="category"
                        dataKey="shortName"
                        width={120}
                        tick={{ fontSize: 11, fill: 'hsl(var(--foreground))' }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'hsl(var(--muted))', opacity: 0.35 }}
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '10px',
                          fontSize: 12,
                          color: 'hsl(var(--foreground))',
                          boxShadow: '0 10px 25px -5px rgba(0,0,0,0.35)',
                        }}
                        labelStyle={{ color: 'hsl(var(--foreground))', fontWeight: 600, marginBottom: 4 }}
                        itemStyle={{ color: 'hsl(var(--foreground))' }}
                        formatter={(v, _name, item) => [
                          `${fmtPHP(typeof v === 'number' ? v : 0)} (${item?.payload?.share ?? 0}%)`,
                          'Remaining',
                        ]}
                      />
                      <Bar dataKey="balance" radius={[0, 6, 6, 0]} maxBarSize={22}>
                        {balanceByCardChart.map((entry, idx) => (
                          <Cell key={entry.name} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )
              ) : balanceTrend.loading ? (
                <Skeleton className="h-[250px] w-full" />
              ) : trendFormatted.length === 0 ? (
                <div className="flex items-center justify-center h-[250px] text-muted-foreground text-sm">
                  No trend data available
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={250}>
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
                      cursor={{ fill: 'hsl(var(--muted))', opacity: 0.35 }}
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '10px',
                        fontSize: 12,
                        color: 'hsl(var(--foreground))',
                        boxShadow: '0 10px 25px -5px rgba(0,0,0,0.35)',
                      }}
                      labelStyle={{ color: 'hsl(var(--foreground))', fontWeight: 600, marginBottom: 4 }}
                      itemStyle={{ color: 'hsl(var(--foreground))' }}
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
                    <Bar dataKey="balance_above_min" stackId="a" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

        </div>

        {/* ── card tiles + statements tabs ── */}
        <Tabs defaultValue="cards">
          <TabsList className="mb-4 bg-muted/60">
            <TabsTrigger value="cards" className="data-[state=active]:bg-white dark:data-[state=active]:bg-card data-[state=active]:text-indigo-600 dark:data-[state=active]:text-indigo-400 data-[state=active]:shadow-sm">
              Cards ({cards.length})
            </TabsTrigger>
            <TabsTrigger value="statements" className="data-[state=active]:bg-white dark:data-[state=active]:bg-card data-[state=active]:text-indigo-600 dark:data-[state=active]:text-indigo-400 data-[state=active]:shadow-sm">
              All Statements ({stmtData.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="cards" className="mt-0 space-y-4">
            {/* Quick filter pills + search for Cards grid */}
            {!balanceByBank.loading && cards.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    ['all', `All (${cards.length})`],
                    ['unpaid', `Unpaid (${unpaidCount})`],
                    ['soon', `Due Soon (${dueThisWeek})`],
                    ['paid', `Paid (${paidCount})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCardFilter(key)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors border ${
                      cardFilter === key
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-card text-muted-foreground border-border hover:text-foreground hover:bg-muted/60'
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <div className="flex flex-wrap items-center gap-2 ml-auto">
                  <select
                    value={selectedCard}
                    onChange={(e) => setSelectedCard(e.target.value)}
                    className="h-8 max-w-[200px] rounded-md border border-border bg-card px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="__all__">All Cards ({cards.length})</option>
                    {[...cards]
                      .sort((a, b) => a.bank.localeCompare(b.bank))
                      .map((c) => {
                        const optKey = `${c.bank}||${c.cardNumber}`
                        const tail = c.cardNumber ? ` ···· ${c.cardNumber.slice(-4)}` : ''
                        return (
                          <option key={optKey} value={optKey}>
                            {c.bank}{tail}
                          </option>
                        )
                      })}
                  </select>
                  <select
                    value={cardSort}
                    onChange={(e) => setCardSort(e.target.value as 'due' | 'bal_desc' | 'bal_asc' | 'bank')}
                    className="h-8 rounded-md border border-border bg-card px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="due">Sort: Due Date</option>
                    <option value="bal_desc">Sort: Highest Balance</option>
                    <option value="bal_asc">Sort: Lowest Balance</option>
                    <option value="bank">Sort: Bank A–Z</option>
                  </select>
                  {selectedCard === '__all__' && (
                    <Input
                      placeholder="Filter cards…"
                      value={cardSearch}
                      onChange={(e) => setCardSearch(e.target.value)}
                      className="h-8 w-36 sm:w-44 text-xs"
                    />
                  )}
                  {(cardFilter !== 'all' || selectedCard !== '__all__' || cardSearch.trim() !== '' || cardSort !== 'due') && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setCardFilter('all')
                        setSelectedCard('__all__')
                        setCardSearch('')
                        setCardSort('due')
                      }}
                      className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                    >
                      Reset
                    </Button>
                  )}
                </div>
              </div>
            )}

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
                {[...sortedCards]
                  .filter((c) => {
                    const paid = isCardPaid(c)
                    const d = new Date(c.pmntDate)
                    const isSoon =
                      !!c.pmntDate &&
                      c.balance > 0 &&
                      !paid &&
                      !isNaN(d.getTime()) &&
                      d >= startOfToday &&
                      d <= endOfWeek
                    if (selectedCard !== '__all__' && `${c.bank}||${c.cardNumber}` !== selectedCard) return false
                    if (cardFilter === 'paid' && !paid) return false
                    if (cardFilter === 'unpaid' && (paid || isZeroBalance(c))) return false
                    if (cardFilter === 'soon' && !isSoon) return false
                    if (cardSearch.trim()) {
                      const q = cardSearch.toLowerCase()
                      if (!c.bank.toLowerCase().includes(q) && !c.cardNumber.toLowerCase().includes(q)) return false
                    }
                    return true
                  })
                  .sort((a, b) => {
                    if (cardSort === 'bal_desc') return effBalance(b) - effBalance(a)
                    if (cardSort === 'bal_asc') return effBalance(a) - effBalance(b)
                    if (cardSort === 'bank') return a.bank.localeCompare(b.bank)
                    return 0
                  })
                  .map((c) => {
                    const paid = isCardPaid(c)
                    const partial = partialOf(c)
                    const pctPaid = c.balance > 0 ? Math.min(100, Math.round((partial / c.balance) * 100)) : 0
                    const soon = (() => {
                      if (!c.pmntDate || c.balance <= 0 || paid) return false
                      const d = new Date(c.pmntDate)
                      if (isNaN(d.getTime())) return false
                      const diff = Math.floor((d.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24))
                      return diff >= 0 && diff <= 7
                    })()
                    return (
                      <Card
                        key={c.cardNumber + c.bank}
                        className={`relative overflow-hidden transition-all hover:shadow-lg hover:-translate-y-0.5 ${
                          soon
                            ? 'ring-2 ring-amber-400 dark:ring-amber-500'
                            : paid
                            ? 'border-teal-500/30 bg-teal-500/[0.03] shadow-sm'
                            : 'shadow-sm'
                        }`}
                      >
                        <CardContent className="pt-4 pb-4 px-5">
                          <div className="flex items-start justify-between mb-3 gap-2">
                            <div className="flex items-center gap-3 min-w-0">
                              <BankCardThumb bank={c.bank} cardNumber={c.cardNumber} />
                              <div className="min-w-0">
                                <p className="font-semibold text-foreground leading-tight truncate">{c.bank}</p>
                                <div className="flex items-center gap-1.5 mt-1">
                                  <p className="text-xs font-mono text-muted-foreground">
                                    {c.cardNumber ? `···· ${c.cardNumber.slice(-4)}` : 'No card #'}
                                  </p>
                                  <CardNetworkIcon cardNumber={c.cardNumber} bank={c.bank} className="h-3 w-auto" light={darkMode} />
                                </div>
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <div className="flex items-center gap-1.5">
                                {soon && !paid && (
                                  <Badge
                                    variant="outline"
                                    className="border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 text-[10px] font-semibold"
                                  >
                                    Due Soon
                                  </Badge>
                                )}
                                {paid ? (
                                  <button
                                    onClick={() => unmarkPaid(cardKeyOf(c))}
                                    title="Revert paid status"
                                    className="group flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 hover:bg-rose-100 dark:hover:bg-rose-900/30 hover:text-rose-700 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-700 transition-colors"
                                  >
                                    <Check className="w-3 h-3 group-hover:hidden" />
                                    <Undo2 className="w-3 h-3 hidden group-hover:block" />
                                    <span className="group-hover:hidden">Paid</span>
                                    <span className="hidden group-hover:block">Revert</span>
                                  </button>
                                ) : c.balance > 0 ? (
                                  <button
                                    onClick={() => openPaymentDialog(c)}
                                    title="Record payment"
                                    className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] text-muted-foreground border border-dashed border-border hover:border-primary hover:text-primary hover:bg-primary/5 transition-colors"
                                  >
                                    <Check className="w-3 h-3" />
                                    Pay
                                  </button>
                                ) : isZeroBalance(c) ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-muted text-muted-foreground border border-border">
                                    Zero Due
                                  </span>
                                ) : null}
                              </div>
                              {(c.fileUrl?.startsWith('http') || c.fileName) && (
                                <a
                                  href={
                                    c.fileUrl?.startsWith('http')
                                      ? c.fileUrl
                                      : `https://drive.google.com/drive/search?q=${encodeURIComponent(c.fileName || '')}`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={c.fileUrl?.startsWith('http') ? `Open ${c.fileName || 'SOA PDF'}` : `Find ${c.fileName} in Google Drive`}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
                                >
                                  <FileText className="w-2.5 h-2.5" />
                                  SOA
                                </a>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-border tabular-nums">
                            <div>
                              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
                                Balance
                              </p>
                              <p className={`text-sm font-bold mt-0.5 ${paid ? 'line-through text-muted-foreground' : partial > 0 ? 'text-primary' : 'text-foreground'}`}>
                                {fmtPHP(effBalance(c))}
                              </p>
                              {partial > 0 && (
                                <p className="text-[10px] text-muted-foreground mt-0.5">
                                  {fmtPHP(partial)} paid
                                </p>
                              )}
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

                          {partial > 0 && !paid && (
                            <div className="mt-2.5 space-y-1">
                              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-teal-400 transition-all"
                                  style={{ width: `${pctPaid}%` }}
                                />
                              </div>
                            </div>
                          )}

                          <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted-foreground">
                            <span>Stmt: {fmtDate(c.stmtDate)}</span>
                            <span
                              className={
                                soon ? 'text-amber-600 dark:text-amber-400 font-semibold' : ''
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
            {statements.loading ? (
              <div className="space-y-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <StatementTable
                data={stmtData}
                paidCards={paidCards}
                onTogglePaid={(key, cardData) => {
                  if (paidCards.has(key) && cardData) unmarkPaid(key)
                  else if (cardData) openPaymentDialog(cardData)
                }}
              />
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* ── payment dialog ── */}
      <Dialog open={payDialog !== null} onOpenChange={(open) => { if (!open) setPayDialog(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record payment</DialogTitle>
            <DialogDescription>
              {payDialog?.bank}
              {payDialog?.cardNumber ? ` ···· ${payDialog.cardNumber.slice(-4)}` : ''}
            </DialogDescription>
          </DialogHeader>
          {payDialog && (
            <div className="space-y-4">
              <div className="rounded-lg bg-muted/50 p-3 space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Original balance</span>
                  <span className="font-medium">{fmtPHP(payDialog.balance)}</span>
                </div>
                {payDialog.balance - payDialog.remaining > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Already paid</span>
                    <span className="font-medium text-primary">{fmtPHP(payDialog.balance - payDialog.remaining)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Remaining</span>
                  <span className="font-bold">{fmtPHP(payDialog.remaining)}</span>
                </div>
              </div>
              <RadioGroup
                value={payMode}
                onValueChange={(v) => setPayMode(v as 'full' | 'partial')}
                className="gap-3"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="full" id="pay-full" />
                  <Label htmlFor="pay-full" className="font-normal cursor-pointer">
                    Full payment ({fmtPHP(payDialog.remaining)})
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="partial" id="pay-partial" />
                  <Label htmlFor="pay-partial" className="font-normal cursor-pointer">
                    Partial payment
                  </Label>
                </div>
              </RadioGroup>
              {payMode === 'partial' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="pay-amount">Amount paid</Label>
                    {payDialog && payDialog.minDue > 0 && payDialog.minDue < payDialog.remaining && (
                      <button
                        type="button"
                        onClick={() => setPayAmount(String(payDialog.minDue))}
                        className="text-[11px] font-medium text-primary hover:underline"
                      >
                        Pay Min Due ({fmtPHP(payDialog.minDue)})
                      </button>
                    )}
                  </div>
                  <Input
                    id="pay-amount"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="0.00"
                    autoFocus
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Remaining balance becomes{' '}
                    <span className="font-semibold text-foreground">
                      {fmtPHP(Math.max(0, payDialog.remaining - (parseFloat(payAmount) || 0)))}
                    </span>
                  </p>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayDialog(null)}>
              Cancel
            </Button>
            <Button
              onClick={confirmPayment}
              disabled={payMode === 'partial' && !(parseFloat(payAmount) > 0)}
            >
              Confirm payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SourcesDialog
        open={sourcesOpen}
        onOpenChange={setSourcesOpen}
        sheets={sheets}
        activeSheetId={activeSheetId}
        onSelectSheet={handleSelectSheet}
        onChanged={fetchSheets}
      />

      <RemindersDialog
        open={remindersOpen}
        onOpenChange={setRemindersOpen}
        onSaved={(msg) => showToast(msg)}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg border border-teal-500/30 bg-card px-4 py-2.5 text-sm font-medium text-foreground shadow-xl">
          <Check className="w-4 h-4 text-teal-500 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}