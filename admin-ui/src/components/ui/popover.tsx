import clsx from 'clsx'
import type { ReactNode } from 'react'

/**
 * Controlled floating popover styled with OpenAI .oai-panel (12px radius, ambient panel shadow).
 */
export function Popover({
  open,
  onOpenChange,
  trigger,
  children,
  align = 'start',
  className,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger: ReactNode
  children: ReactNode
  align?: 'start' | 'end'
  className?: string
}) {
  return (
    <div className="relative">
      {trigger}
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => onOpenChange(false)} />
          <div
            className={clsx(
              'oai-panel absolute top-full z-50 mt-1.5 max-w-[calc(100vw-1rem)] rounded-[1.5rem]',
              align === 'start' ? 'left-0' : 'right-0',
              className
            )}
          >
            {children}
          </div>
        </>
      )}
    </div>
  )
}
