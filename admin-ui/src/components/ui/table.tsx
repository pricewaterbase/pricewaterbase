import clsx from 'clsx'
import type { ReactNode, ThHTMLAttributes, TdHTMLAttributes, HTMLAttributes } from 'react'

/**
 * PWB High-Density Architectural Table primitives with tabular numerals and crisp hairline rules.
 */

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return <table className={clsx('w-full border-collapse text-[13.5px] tabular-nums', className)}>{children}</table>
}

export function THead({ children }: { children: ReactNode }) {
  return <thead className="sticky top-0 z-10 bg-[var(--color-ash)]">{children}</thead>
}

export function Th({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={clsx(
        'whitespace-nowrap border-b border-[var(--color-hairline)] px-4 py-2.5 text-left font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--color-graphite)]',
        className
      )}
      {...props}
    />
  )
}

export function TRow({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={clsx(
        'group border-b border-[var(--color-hairline)] transition-colors hover:bg-[var(--color-whisper)] motion-reduce:transition-none',
        className
      )}
      {...props}
    />
  )
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={clsx('px-4 py-2.5 align-middle text-[var(--color-obsidian)]', className)} {...props} />
}
