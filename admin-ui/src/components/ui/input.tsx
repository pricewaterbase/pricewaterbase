import clsx from 'clsx'
import type { InputHTMLAttributes } from 'react'

export function Input({ className, mono, ...props }: InputHTMLAttributes<HTMLInputElement> & { mono?: boolean }) {
  return (
    <input
      className={clsx(
        'h-10 w-full rounded-full border border-[var(--color-hairline)] bg-[var(--color-paper)] px-4 text-[14px] font-normal text-[var(--color-obsidian)] shadow-none transition-colors motion-reduce:transition-none',
        'placeholder:text-[var(--color-graphite)] hover:border-[var(--border-strong)] focus:border-[var(--brand)] focus:outline-none disabled:bg-[var(--color-ash)] disabled:text-[var(--color-smoke)] disabled:hover:border-[var(--color-hairline)]',
        mono && 'font-mono text-[13px]',
        className
      )}
      {...props}
    />
  )
}
