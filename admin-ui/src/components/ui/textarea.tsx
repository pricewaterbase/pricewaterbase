import clsx from 'clsx'
import type { TextareaHTMLAttributes } from 'react'

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={clsx(
        'w-full rounded-[1.5rem] border border-[var(--color-hairline)] bg-[var(--color-paper)] p-3 font-mono text-[13px] text-[var(--color-obsidian)] shadow-none transition-colors motion-reduce:transition-none',
        'placeholder:text-[var(--color-graphite)] hover:border-[var(--border-strong)] focus:border-[var(--brand)] focus:outline-none disabled:bg-[var(--color-ash)] disabled:text-[var(--color-smoke)]',
        className
      )}
      {...props}
    />
  )
}
