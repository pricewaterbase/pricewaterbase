import { codeToHtml } from 'shiki'
import { cn } from '@/lib/utils'

/** Server-rendered OpenAI DESIGN.md flat 12px code block with adaptive light/dark Shiki themes. */
export async function Code({
  code,
  lang = 'ts',
  className,
}: {
  code: string
  lang?: string
  className?: string
}) {
  const html = await codeToHtml(code, {
    lang,
    themes: { light: 'github-light-default', dark: 'github-dark-default' },
  })
  return (
    <div
      className={cn(
        'overflow-hidden rounded-[2rem] border border-[var(--color-primary-12)] bg-[var(--color-surface)] text-[var(--color-primary-100)]',
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-[var(--color-primary-12)] px-4 py-2">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--color-primary-60)]">
          {lang}
        </span>
      </div>
      <div
        className="overflow-x-auto p-4 font-mono text-[13px] leading-[1.6] sm:p-5 [&_pre]:!bg-transparent"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  )
}
