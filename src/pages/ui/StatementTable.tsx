import { useMemo, useState } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../lib/shadcn/table'
import { Input } from '../../lib/shadcn/input'
import { Badge } from '../../lib/shadcn/badge'
import { Button } from '../../lib/shadcn/button'
import { ArrowUpDown, ArrowUp, ArrowDown, Search, Check, Undo2, Download, FileText } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../lib/shadcn/select'
import { CardNetworkIcon } from './CardAssets'
import { cn } from '../../lib/shadcn/utils'

export type Statement = {
  bank: string
  sender: string
  fileName: string
  fileUrl?: string
  stmtDate: string
  pmntDate: string
  cardNumber: string
  balance: string
  minDue: string
  points: string
}

export type ToggleCardData = {
  bank: string
  cardNumber: string
  stmtDate: string
  pmntDate: string
  balance: number
  minDue: number
}

function cardKey(r: Statement): string {
  return `${r.bank}||${r.cardNumber}||${r.pmntDate}`
}

function parseAmount(val: string): number {
  return parseFloat((val ?? '').replace(/,/g, ''))
}

function formatCurrency(val: string): string {
  const n = parseAmount(val)
  if (isNaN(n)) return val ?? '—'
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)
}

function formatDate(val: string): string {
  if (!val) return '—'
  const d = new Date(val)
  if (isNaN(d.getTime())) return val
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

function isPaymentSoon(pmntDate: string): boolean {
  if (!pmntDate) return false
  const d = new Date(pmntDate)
  if (isNaN(d.getTime())) return false
  const diff = (d.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  return diff >= 0 && diff <= 7
}

interface Props {
  data: Statement[]
  paidCards?: Set<string>
  onTogglePaid?: (key: string, cardData: ToggleCardData) => void
}

export default function StatementTable({ data, paidCards, onTogglePaid }: Props) {
  const [sorting, setSorting] = useState<SortingState>([{ id: 'stmtDate', desc: true }])
  const [globalFilter, setGlobalFilter] = useState('')
  const [bankFilter, setBankFilter] = useState<string>('__all__')
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'unpaid'>('all')

  const banks = useMemo(() => {
    const seen = new Set<string>()
    for (const row of data) if (row.bank) seen.add(row.bank)
    return Array.from(seen).sort()
  }, [data])

  const filteredData = useMemo(() => {
    let result = bankFilter === '__all__' ? data : data.filter((r) => r.bank === bankFilter)
    if (statusFilter === 'paid') {
      result = result.filter((r) => paidCards?.has(cardKey(r)) ?? false)
    } else if (statusFilter === 'unpaid') {
      result = result.filter((r) => {
        if (paidCards?.has(cardKey(r)) ?? false) return false
        const bal = parseAmount(r.balance)
        const min = parseAmount(r.minDue)
        return !((isNaN(bal) || bal <= 0) && (isNaN(min) || min <= 0))
      })
    }
    return result
  }, [data, bankFilter, statusFilter, paidCards])

  // Columns memoized with paidCards so the status cell/sort stay in sync
  const columns = useMemo<ColumnDef<Statement>[]>(
    () => [
      // ── Status ────────────────────────────────────────────────────────────
      {
        id: 'status',
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="sm"
            className="-ml-3 h-8 text-xs font-semibold text-muted-foreground hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Status
            {column.getIsSorted() === 'asc' ? (
              <ArrowUp className="ml-1 w-3 h-3" />
            ) : column.getIsSorted() === 'desc' ? (
              <ArrowDown className="ml-1 w-3 h-3" />
            ) : (
              <ArrowUpDown className="ml-1 w-3 h-3 opacity-50" />
            )}
          </Button>
        ),
        cell: ({ row }) => {
          const r = row.original
          const key = cardKey(r)
          const isPaid = paidCards?.has(key) ?? false
          const data: ToggleCardData = {
            bank: r.bank,
            cardNumber: r.cardNumber,
            stmtDate: r.stmtDate,
            pmntDate: r.pmntDate,
            balance: parseAmount(r.balance),
            minDue: parseAmount(r.minDue),
          }
          if (isPaid) {
            return (
              <button
                onClick={() => onTogglePaid?.(key, data)}
                title="Revert paid status"
                className="group flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold
                  bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300
                  border border-teal-200 dark:border-teal-800
                  hover:bg-rose-100 dark:hover:bg-rose-900/30
                  hover:text-rose-700 dark:hover:text-rose-400
                  hover:border-rose-300 dark:hover:border-rose-700
                  transition-colors whitespace-nowrap"
              >
                <Check className="w-3 h-3 group-hover:hidden shrink-0" />
                <Undo2 className="w-3 h-3 hidden group-hover:block shrink-0" />
                <span className="group-hover:hidden">Paid</span>
                <span className="hidden group-hover:block">Revert</span>
              </button>
            )
          }
          const bal = parseAmount(r.balance)
          const min = parseAmount(r.minDue)
          const isZero = (isNaN(bal) || bal <= 0) && (isNaN(min) || min <= 0)
          if (isZero && !isPaid) {
            return (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-muted text-muted-foreground border border-border whitespace-nowrap">
                Zero Due
              </span>
            )
          }
          return (
            <button
              onClick={() => onTogglePaid?.(key, data)}
              title="Mark as paid"
              className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs
                text-muted-foreground border border-dashed border-border
                hover:border-primary hover:text-primary hover:bg-primary/5
                transition-colors whitespace-nowrap"
            >
              <Check className="w-3 h-3 shrink-0" />
              Mark paid
            </button>
          )
        },
        sortingFn: (a, b) => {
          const aP = (paidCards?.has(cardKey(a.original)) ?? false) ? 1 : 0
          const bP = (paidCards?.has(cardKey(b.original)) ?? false) ? 1 : 0
          return aP - bP
        },
      },

      // ── Bank ──────────────────────────────────────────────────────────────
      {
        accessorKey: 'bank',
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="sm"
            className="-ml-3 h-8 text-xs font-semibold text-muted-foreground hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Bank
            {column.getIsSorted() === 'asc' ? (
              <ArrowUp className="ml-1 w-3 h-3" />
            ) : column.getIsSorted() === 'desc' ? (
              <ArrowDown className="ml-1 w-3 h-3" />
            ) : (
              <ArrowUpDown className="ml-1 w-3 h-3 opacity-50" />
            )}
          </Button>
        ),
        cell: ({ getValue }) => (
          <span className="font-medium text-foreground">{getValue<string>()}</span>
        ),
      },

      // ── Card # ────────────────────────────────────────────────────────────
      {
        accessorKey: 'cardNumber',
        header: () => <span className="text-xs font-semibold text-muted-foreground">Card #</span>,
        cell: ({ getValue, row }) => {
          const v = getValue<string>()
          return (
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-sm text-muted-foreground">{v || '—'}</span>
              <CardNetworkIcon cardNumber={v} bank={row.original.bank} className="h-3.5 w-auto" />
            </div>
          )
        },
      },

      // ── Stmt Date ─────────────────────────────────────────────────────────
      {
        accessorKey: 'stmtDate',
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="sm"
            className="-ml-3 h-8 text-xs font-semibold text-muted-foreground hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Stmt Date
            {column.getIsSorted() === 'asc' ? (
              <ArrowUp className="ml-1 w-3 h-3" />
            ) : column.getIsSorted() === 'desc' ? (
              <ArrowDown className="ml-1 w-3 h-3" />
            ) : (
              <ArrowUpDown className="ml-1 w-3 h-3 opacity-50" />
            )}
          </Button>
        ),
        cell: ({ getValue }) => (
          <span className="text-sm text-muted-foreground">{formatDate(getValue<string>())}</span>
        ),
        sortingFn: (a, b) => {
          const da = new Date(a.original.stmtDate).getTime()
          const db = new Date(b.original.stmtDate).getTime()
          return (isNaN(da) ? 0 : da) - (isNaN(db) ? 0 : db)
        },
      },

      // ── Payment Due ───────────────────────────────────────────────────────
      {
        accessorKey: 'pmntDate',
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="sm"
            className="-ml-3 h-8 text-xs font-semibold text-muted-foreground hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Payment Due
            {column.getIsSorted() === 'asc' ? (
              <ArrowUp className="ml-1 w-3 h-3" />
            ) : column.getIsSorted() === 'desc' ? (
              <ArrowDown className="ml-1 w-3 h-3" />
            ) : (
              <ArrowUpDown className="ml-1 w-3 h-3 opacity-50" />
            )}
          </Button>
        ),
        sortingFn: (a, b) => {
          const da = new Date(a.original.pmntDate).getTime()
          const db = new Date(b.original.pmntDate).getTime()
          return (isNaN(da) ? 0 : da) - (isNaN(db) ? 0 : db)
        },
        cell: ({ getValue }) => {
          const v = getValue<string>()
          const soon = isPaymentSoon(v)
          return (
            <span
              className={
                soon
                  ? 'text-sm font-semibold text-amber-700 dark:text-amber-400'
                  : 'text-sm text-muted-foreground'
              }
            >
              {formatDate(v)}
              {soon && (
                <Badge
                  variant="outline"
                  className="ml-2 text-[10px] border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 font-semibold"
                >
                  Soon
                </Badge>
              )}
            </span>
          )
        },
      },

      // ── Balance ───────────────────────────────────────────────────────────
      {
        accessorKey: 'balance',
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="sm"
            className="-ml-3 h-8 text-xs font-semibold text-muted-foreground hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Balance
            {column.getIsSorted() === 'asc' ? (
              <ArrowUp className="ml-1 w-3 h-3" />
            ) : column.getIsSorted() === 'desc' ? (
              <ArrowDown className="ml-1 w-3 h-3" />
            ) : (
              <ArrowUpDown className="ml-1 w-3 h-3 opacity-50" />
            )}
          </Button>
        ),
        cell: ({ getValue }) => (
          <span className="font-semibold text-foreground">{formatCurrency(getValue<string>())}</span>
        ),
        sortingFn: (a, b) =>
          parseAmount(a.original.balance ?? '0') - parseAmount(b.original.balance ?? '0'),
      },

      // ── Min Due ───────────────────────────────────────────────────────────
      {
        accessorKey: 'minDue',
        header: () => (
          <span className="text-xs font-semibold text-muted-foreground">Min Due</span>
        ),
        cell: ({ getValue }) => (
          <span className="text-sm text-muted-foreground">{formatCurrency(getValue<string>())}</span>
        ),
      },

      // ── Points ────────────────────────────────────────────────────────────
      {
        accessorKey: 'points',
        header: () => (
          <span className="text-xs font-semibold text-muted-foreground">Points</span>
        ),
        cell: ({ getValue }) => {
          const v = getValue<string>()
          const n = parseFloat(v)
          return (
            <span className="text-sm text-muted-foreground">
              {isNaN(n) ? (v ?? '—') : n.toLocaleString()}
            </span>
          )
        },
      },

      // ── SOA PDF Link ──────────────────────────────────────────────────────
      {
        id: 'soa',
        header: () => (
          <span className="text-xs font-semibold text-muted-foreground">SOA</span>
        ),
        cell: ({ row }) => {
          const r = row.original
          const href = r.fileUrl && r.fileUrl.startsWith('http')
            ? r.fileUrl
            : r.fileName
            ? `https://drive.google.com/drive/search?q=${encodeURIComponent(r.fileName)}`
            : ''
          if (!href) return <span className="text-xs text-muted-foreground">—</span>
          const isDirect = Boolean(r.fileUrl && r.fileUrl.startsWith('http'))
          return (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              title={isDirect ? `Open ${r.fileName || 'SOA PDF'}` : `Search "${r.fileName}" in Google Drive`}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              PDF
            </a>
          )
        },
      },
    ],
    [paidCards, onTogglePaid]
  )

  const table = useReactTable({
    data: filteredData,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  })

  const paidCount = useMemo(
    () => data.filter((r) => paidCards?.has(cardKey(r)) ?? false).length,
    [data, paidCards]
  )

  function exportCsv() {
    const headers = ['Status', 'Bank', 'Card Number', 'Statement Date', 'Payment Due Date', 'Balance', 'Min Due', 'Points']
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = table.getRowModel().rows.map((row) => {
      const r = row.original
      const status = (paidCards?.has(cardKey(r)) ?? false) ? 'Paid' : 'Unpaid'
      return [status, r.bank, r.cardNumber, r.stmtDate, r.pmntDate, r.balance, r.minDue, r.points].map(esc).join(',')
    })
    const blob = new Blob([[headers.map(esc).join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `cc-statements-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-3">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Bank filter */}
        <Select value={bankFilter} onValueChange={setBankFilter}>
          <SelectTrigger className="h-9 w-44 text-sm">
            <SelectValue placeholder="All Banks" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All Banks</SelectItem>
            {banks.map((bank) => (
              <SelectItem key={bank} value={bank}>
                {bank}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Status filter */}
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as 'all' | 'paid' | 'unpaid')}>
          <SelectTrigger className="h-9 w-36 text-sm">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="unpaid">Unpaid</SelectItem>
          </SelectContent>
        </Select>

        {/* Global search */}
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search statements…"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>

        {/* Paid count pill + Export CSV */}
        <div className="ml-auto flex items-center gap-2">
          {paidCount > 0 && (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 text-xs font-semibold border border-teal-200 dark:border-teal-800">
              <Check className="w-3 h-3" />
              {paidCount} paid
            </span>
          )}
          <Button type="button" variant="outline" size="sm" onClick={exportCsv} className="h-9 gap-1.5 text-xs">
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-border overflow-hidden">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className="bg-muted/40 hover:bg-muted/40">
                {hg.headers.map((header) => (
                  <TableHead key={header.id} className="py-2 h-9">
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="text-center py-10 text-muted-foreground"
                >
                  No statements found
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => {
                const isPaid = paidCards?.has(cardKey(row.original)) ?? false
                return (
                  <TableRow
                    key={row.id}
                    className={cn(
                      'transition-colors',
                      isPaid
                        ? 'bg-teal-50/60 dark:bg-teal-950/20 hover:bg-teal-50 dark:hover:bg-teal-950/30'
                        : 'hover:bg-muted/30'
                    )}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className={cn('py-2.5', isPaid && 'opacity-60 [&:first-child]:opacity-100')}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      <p className="text-xs text-muted-foreground">
        Showing {table.getRowModel().rows.length} of {filteredData.length} statements
        {(bankFilter !== '__all__' || statusFilter !== 'all') && (
          <span className="ml-1">(filtered from {data.length} total)</span>
        )}
      </p>
    </div>
  )
}