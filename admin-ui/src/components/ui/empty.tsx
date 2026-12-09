import { Info } from 'lucide-react'
import type { ReactNode } from 'react'

/** Alert / empty state styled after OpenAI Apps SDK UI Alert. */
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="mx-4 my-4 flex items-start gap-3 rounded-[1.5rem] border border-[var(--color-hairline)] bg-[var(--color-ash)]/60 px-4 py-3.5 text-[13px] leading-relaxed text-[var(--color-obsidian)]">
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-whisper)] text-[var(--color-graphite)]">
        <Info size={13} strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1 text-[var(--color-graphite)]">{children}</div>
    </div>
  )
}
