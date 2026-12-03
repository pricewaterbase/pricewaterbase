import * as RadixDialog from '@radix-ui/react-dialog'
import clsx from 'clsx'
import { AlertTriangle, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './button'

export function Dialog({
  open,
  onClose,
  title,
  children,
  wide,
  width,
  roundedClassName,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  wide?: boolean
  width?: string
  roundedClassName?: string
}) {
  return (
    <RadixDialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px]" />
        <RadixDialog.Content
          className={clsx(
            'oai-panel fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 border border-[var(--color-hairline)] bg-[var(--color-paper)] overflow-hidden',
            roundedClassName ?? 'rounded-[2rem]',
            'max-h-[90dvh] max-w-[calc(100vw-1rem)] overflow-y-auto focus:outline-none sm:max-w-[92vw]',
            width ?? (wide ? 'w-160' : 'w-110')
          )}
        >
          <div className="pwb-ribbon" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2 border-b border-[var(--color-hairline)] px-6 py-4">
            <RadixDialog.Title className="min-w-0 truncate text-[16px] leading-[1.35] font-medium text-[var(--color-obsidian)]">
              {title}
            </RadixDialog.Title>
            <RadixDialog.Close
              aria-label="Close"
              className="flex size-8 shrink-0 items-center justify-center rounded-full text-[var(--color-graphite)] transition-colors hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)] motion-reduce:transition-none"
            >
              <X size={16} strokeWidth={1.75} />
            </RadixDialog.Close>
          </div>
          <div className="p-6">{children}</div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="flex items-start gap-3">
        {danger && (
          <div className="flex size-8 shrink-0 items-center justify-center rounded-[6px] border border-[#b51c04]/30 bg-[#b51c04]/8 dark:border-[#f87171]/35 dark:bg-[#f87171]/12">
            <AlertTriangle size={16} strokeWidth={1.75} className="text-[#b51c04] dark:text-[#f87171]" />
          </div>
        )}
        <p className="min-w-0 text-[14px] leading-[1.5] text-[var(--color-graphite)]">{description ?? 'Are you sure?'}</p>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button
          variant={danger ? 'dangerSolid' : 'default'}
          autoFocus
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}
