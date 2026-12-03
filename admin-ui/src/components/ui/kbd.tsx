import type { ReactNode } from 'react'

/** Renders its children as an OpenAI labeled mono control (3px radius). */
export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-[3px] border border-[var(--color-primary-12)] bg-[var(--color-primary-4)] px-1.5 font-mono text-[11px] font-medium text-[var(--color-primary-60)] ${className ?? ''}`}
    >
      {children}
    </kbd>
  )
}
