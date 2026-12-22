import * as React from 'react'
import { cn } from './utils'

const RadioCtx = React.createContext<{ value: string; onValueChange: (v: string) => void }>({
  value: '',
  onValueChange: () => {},
})

export function RadioGroup({
  value,
  onValueChange,
  className,
  children,
}: {
  value: string
  onValueChange: (v: string) => void
  className?: string
  children: React.ReactNode
}) {
  return (
    <RadioCtx.Provider value={{ value, onValueChange }}>
      <div role="radiogroup" className={cn('grid gap-2', className)}>
        {children}
      </div>
    </RadioCtx.Provider>
  )
}

export function RadioGroupItem({ value, id }: { value: string; id?: string }) {
  const ctx = React.useContext(RadioCtx)
  const checked = ctx.value === value
  return (
    <input
      id={id}
      type="radio"
      checked={checked}
      onChange={() => ctx.onValueChange(value)}
      className="h-4 w-4 accent-indigo-500 cursor-pointer"
    />
  )
}
