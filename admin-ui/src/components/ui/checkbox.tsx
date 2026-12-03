import clsx from 'clsx'
import { Check, Minus } from 'lucide-react'
import type { MouseEvent } from 'react'

export function Checkbox({
  checked,
  indeterminate,
  onChange,
  disabled,
  title,
  className,
}: {
  checked: boolean
  indeterminate?: boolean
  onChange?: (checked: boolean, e: MouseEvent) => void
  disabled?: boolean
  title?: string
  className?: string
}) {
  const on = checked || indeterminate
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      disabled={disabled}
      title={title}
      onClick={(e) => {
        e.stopPropagation()
        onChange?.(!checked, e)
      }}
      className={clsx(
        'flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors motion-reduce:transition-none',
        on
          ? 'border-[var(--brand)] bg-[var(--brand)] text-white'
          : 'border-[var(--border-strong)] bg-[var(--color-paper)] hover:border-[var(--brand)]',
        disabled && 'pointer-events-none border-[var(--color-hairline)] bg-[var(--color-ash)] opacity-60',
        className
      )}
    >
      {indeterminate ? <Minus size={11} strokeWidth={2.5} /> : checked ? <Check size={11} strokeWidth={2.5} /> : null}
    </button>
  )
}
