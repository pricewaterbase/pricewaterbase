import type { ReactNode } from 'react'
import { ResizablePanel } from '../ui'

export interface SubNavItem {
  id: string
  label: string
  badge?: ReactNode
}

export interface SubNavGroup {
  /** group heading (Manage / Configuration …); omit for none */
  title?: string
  items: SubNavItem[]
}

export function SubNav({
  title,
  groups,
  active,
  onSelect,
  footer,
}: {
  title: string
  groups: SubNavGroup[]
  active: string
  onSelect: (id: string) => void
  footer?: ReactNode
}) {
  return (
    <>
      {/* Mobile horizontal bar */}
      <div className="shrink-0 border-b border-[var(--color-hairline)] bg-[var(--color-paper)] md:hidden">
        <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-3">
          <span className="text-[15px] font-medium text-[var(--color-obsidian)]">
            {title}
          </span>
          {footer && <div className="min-w-0 shrink-0">{footer}</div>}
        </div>
        <nav className="flex items-center gap-1 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {groups.flatMap((g) =>
            g.items.map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() => onSelect(it.id)}
                className={
                  'flex min-h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[2.5rem] px-3 py-1.5 text-[13px] transition-colors motion-reduce:transition-none ' +
                  (active === it.id
                    ? 'bg-[var(--brand-soft)] font-medium text-[var(--brand)]'
                    : 'font-normal text-[var(--color-graphite)] hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)]')
                }
              >
                <span>{it.label}</span>
                {it.badge}
              </button>
            ))
          )}
        </nav>
      </div>

      {/* Desktop resizable sub-sidebar */}
      <ResizablePanel
        id="sub-nav"
        side="left"
        defaultSize={224}
        min={184}
        max={340}
        className="hidden flex-col border-r border-[var(--color-hairline)] bg-[var(--color-paper)] md:flex"
      >
        <div className="px-5 pb-2 pt-5 text-[16px] leading-[1.3] font-medium tracking-[-0.01em] text-[var(--color-obsidian)]">
          {title}
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          {groups.map((g, gi) => (
            <div key={gi} className="pt-4 first:pt-2">
              {g.title && (
                <p className="px-3 pb-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--color-graphite)]">
                  {g.title}
                </p>
              )}
              <div className="space-y-0.5">
                {g.items.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => onSelect(it.id)}
                    className={
                      'flex w-full items-center gap-2 rounded-[2.5rem] px-3 py-1.5 text-left text-[14px] transition-colors motion-reduce:transition-none ' +
                      (active === it.id
                        ? 'bg-[var(--brand-soft)] font-medium text-[var(--color-obsidian)]'
                        : 'font-normal text-[var(--color-graphite)] hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)]')
                    }
                  >
                    <span className="min-w-0 flex-1 truncate">{it.label}</span>
                    {it.badge}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>
        {footer && <div className="shrink-0 border-t border-[var(--color-hairline)] p-3">{footer}</div>}
      </ResizablePanel>
    </>
  )
}
