import * as Dialog from '@radix-ui/react-dialog'
import clsx from 'clsx'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

export const SheetClose = Dialog.Close

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  actions,
  flush,
  hideHeader,
  width = 'w-[500px]',
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  footer?: ReactNode
  actions?: ReactNode
  flush?: boolean
  hideHeader?: boolean
  width?: string
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content
          className={clsx(
            'fixed inset-y-0 right-0 z-50 flex max-w-full flex-col border-l border-[var(--oai-panel-border)] bg-[var(--oai-panel-bg)] text-[var(--color-obsidian)] shadow-[var(--oai-shadow-panel-lg)] sm:max-w-[92vw]',
            'focus:outline-none',
            width
          )}
        >
          {hideHeader ? (
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
          ) : (
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--color-hairline)] px-6 py-4">
              <Dialog.Title className="min-w-0 truncate text-[16px] leading-[1.35] font-medium text-[var(--color-obsidian)]">
                {title}
              </Dialog.Title>
              <div className="flex shrink-0 items-center gap-1.5">
                {actions}
                <Dialog.Close
                  aria-label="Close"
                  className="flex size-8 items-center justify-center rounded-full text-[var(--color-graphite)] transition-colors hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)] motion-reduce:transition-none"
                >
                  <X size={16} strokeWidth={1.75} />
                </Dialog.Close>
              </div>
            </div>
          )}
          <div className={clsx('min-h-0 flex-1', flush ? 'overflow-hidden' : 'overflow-y-auto px-6 py-5')}>{children}</div>
          {footer && (
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-[var(--color-hairline)] bg-[var(--color-ash)] px-6 py-3.5">{footer}</div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
