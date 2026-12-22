import * as React from 'react'
import { cn } from './utils'

type SelectItemData = { value: string; label: React.ReactNode }
const SelectCtx = React.createContext<{
  value: string
  onValueChange: (v: string) => void
  items: SelectItemData[]
}>({ value: '', onValueChange: () => {}, items: [] })

export function Select({
  value,
  onValueChange,
  children,
}: {
  value: string
  onValueChange: (v: string) => void
  children: React.ReactNode
}) {
  const items: SelectItemData[] = []
  const collect = (nodes: React.ReactNode) => {
    React.Children.forEach(nodes, (child) => {
      if (!React.isValidElement(child)) return
      if (child.type === SelectItem) {
        const p = child.props as { value: string; children: React.ReactNode }
        items.push({ value: p.value, label: p.children })
      } else if ((child.props as { children?: React.ReactNode })?.children) {
        collect((child.props as { children?: React.ReactNode }).children)
      }
    })
  }
  collect(children)
  return <SelectCtx.Provider value={{ value, onValueChange, items }}>{children}</SelectCtx.Provider>
}

export function SelectTrigger({ className }: { className?: string; children?: React.ReactNode }) {
  const ctx = React.useContext(SelectCtx)
  return (
    <select
      value={ctx.value}
      onChange={(e) => ctx.onValueChange(e.target.value)}
      className={cn(
        'h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring',
        className
      )}
    >
      {ctx.items.map((it) => (
        <option key={it.value} value={it.value}>
          {it.label}
        </option>
      ))}
    </select>
  )
}

export function SelectValue(_props: { placeholder?: string }) {
  return null
}
export function SelectContent(_props: { children?: React.ReactNode }) {
  return null
}
export function SelectItem(_props: { value: string; children: React.ReactNode }) {
  return null
}
