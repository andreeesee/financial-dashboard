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
import { ArrowUpDown, ArrowUp, ArrowDown, Search } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../lib/shadcn/select'
import { CardNetworkIcon } from './CardAssets'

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

function parseAmount(val: string): number {
  // Strip thousand-separator commas before parsing (e.g. "200,000.00" → 200000)
  return parseFloat((val ?? '').replace(/,/g, ''))
}

function formatCurrency(val: string): string {
  const n = parseAmount(val)
  if (isNaN(n)) return val ?? '—'
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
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
}

export default function StatementTable({ data }: Props) {
  const [sorting, setSorting] = useState<SortingState>([{ id: 'stmtDate', desc: true }])
  const [globalFilter, setGlobalFilter] = useState('')
  const [bankFilter, setBankFilter] = useState<string>('__all__')

  // Derive distinct banks dynamically from data
  const banks = useMemo(() => {
    const seen = new Set<string>()
    for (const row of data) {
      if (row.bank) seen.add(row.bank)
    }
    return Array.from(seen).sort()
  }, [data])

  // Apply bank filter before passing to table
  const filteredData = useMemo(
    () => (bankFilter === '__all__' ? data : data.filter((r) => r.bank === bankFilter)),
    [data, bankFilter]
  )

  const columns = useMemo<ColumnDef<Statement>[]>(
    () => [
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
      {
        accessorKey: 'cardNumber',
        header: () => <span className="text-xs font-semibold text-muted-foreground">Card #</span>,
        cell: ({ getValue }) => {
          const v = getValue<string>()
          return (
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-sm text-muted-foreground">{v || '—'}</span>
              <CardNetworkIcon cardNumber={v} className="h-3.5 w-auto" />
            </div>
          )
        },
      },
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
                  ? 'text-sm font-semibold text-orange-600 dark:text-orange-400'
                  : 'text-sm text-muted-foreground'
              }
            >
              {formatDate(v)}
              {soon && (
                <Badge
                  variant="outline"
                  className="ml-2 text-[10px] border-orange-400 text-orange-600 dark:text-orange-400"
                >
                  Soon
                </Badge>
              )}
            </span>
          )
        },
      },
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
      {
        accessorKey: 'minDue',
        header: () => (
          <span className="text-xs font-semibold text-muted-foreground">Min Due</span>
        ),
        cell: ({ getValue }) => (
          <span className="text-sm text-muted-foreground">{formatCurrency(getValue<string>())}</span>
        ),
      },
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
    ],
    []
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

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {/* Bank filter dropdown */}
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
      </div>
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
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="hover:bg-muted/30 transition-colors">
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="py-2.5">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        Showing {table.getRowModel().rows.length} of {filteredData.length} statements
        {bankFilter !== '__all__' && (
          <span className="ml-1">(filtered from {data.length} total)</span>
        )}
      </p>
    </div>
  )
}
