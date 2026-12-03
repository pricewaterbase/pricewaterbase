import clsx from 'clsx'
import type { ReactNode } from 'react'

export type BadgeVariant = 'neutral' | 'brand' | 'amber' | 'red' | 'blue' | 'outline'

export function Badge({
  variant = 'neutral',
  className,
  children,
}: {
  variant?: BadgeVariant
  className?: string
  children: ReactNode
}) {
  const variants: Record<BadgeVariant, string> = {
    neutral: 'border border-[var(--color-hairline)] bg-transparent text-[var(--color-graphite)]',
    brand: 'border border-[var(--brand)]/25 bg-[var(--brand-soft)] text-[var(--brand)]',
    amber: 'border border-[#e3731d]/30 bg-[#f4be26]/14 text-[#9a4a06] dark:text-[#f4be26]',
    red: 'border border-[#b51c04]/30 bg-[#b51c04]/10 text-[#b51c04] dark:border-[#f87171]/30 dark:bg-[#f87171]/12 dark:text-[#f87171]',
    blue: 'border border-[var(--color-hairline)] bg-[var(--color-ash)] text-[var(--color-obsidian)]',
    outline: 'border border-[var(--color-hairline)] bg-transparent text-[var(--color-graphite)]',
  }
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] leading-4 font-medium',
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  )
}
