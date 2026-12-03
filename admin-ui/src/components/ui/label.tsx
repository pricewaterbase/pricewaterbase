import type { ReactNode } from 'react'

/** Form field label using OpenAI primary ink hierarchy. */
export function Label({ children }: { children: ReactNode }) {
  return <label className="mb-1.5 block text-[13px] leading-[1.4] font-medium text-[var(--color-primary-100)]">{children}</label>
}
