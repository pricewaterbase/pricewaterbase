import type { ReactNode } from 'react'

/**
 * OpenAI DESIGN.md Settings layout:
 * 912px canonical content column, hairline --color-primary-12 separators,
 * weight-500 headings, and quiet neutral metadata.
 */

export function SettingsShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[912px] px-6 py-8 md:px-8 md:py-12">
      <h1 className="border-b border-[var(--color-primary-12)] pb-5 text-[clamp(27px,2.75vw,38px)] leading-[1.1] font-medium tracking-[-0.01em] text-[var(--color-primary-100)]">
        {title}
      </h1>
      {children}
    </div>
  )
}

export function SettingsSection({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <div className="border-b border-[var(--color-primary-12)] pb-3 last:border-0">
      <div className="pb-2 pt-8 first:pt-6">
        <h2 className="text-[18px] leading-[1.3] font-medium tracking-[-0.01em] text-[var(--color-primary-100)]">
          {title}
        </h2>
        {description && <p className="mt-1 text-[14px] leading-[1.5] text-[var(--color-primary-60)]">{description}</p>}
      </div>
      <div className="divide-y divide-[var(--color-primary-12)]">{children}</div>
    </div>
  )
}

export function SettingsRow({
  label,
  description,
  children,
  wide,
}: {
  label: string
  description?: ReactNode
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-start sm:gap-10 sm:py-6">
      <div className="w-full shrink-0 sm:w-64">
        <p className="text-[14px] font-medium text-[var(--color-primary-100)]">{label}</p>
        {description && <p className="mt-1 text-[13px] leading-[1.5] text-[var(--color-primary-60)]">{description}</p>}
      </div>
      <div className={'min-w-0 w-full flex-1 ' + (wide ? '' : 'max-w-md')}>{children}</div>
    </div>
  )
}

export function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-[14px] tabular-nums sm:gap-6">
      <span className="shrink-0 text-[var(--color-primary-60)]">{label}</span>
      <span className="min-w-0 break-all text-right font-mono text-[13px] text-[var(--color-primary-100)]">{value}</span>
    </div>
  )
}
