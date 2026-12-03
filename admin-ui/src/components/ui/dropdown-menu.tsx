import * as Dropdown from '@radix-ui/react-dropdown-menu'
import clsx from 'clsx'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

export const Menu = Dropdown.Root
export const MenuTrigger = Dropdown.Trigger
export const MenuSub = Dropdown.Sub

const CONTENT_CLS = 'oai-panel z-50 min-w-[180px] rounded-[2rem] border border-[var(--color-hairline)] bg-[var(--color-paper)] p-1.5'

export function MenuContent({
  children,
  align = 'start',
  side,
  className,
}: {
  children: ReactNode
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'right' | 'bottom' | 'left'
  className?: string
}) {
  return (
    <Dropdown.Portal>
      <Dropdown.Content
        align={align}
        side={side}
        sideOffset={4}
        className={clsx(CONTENT_CLS, className)}
      >
        {children}
      </Dropdown.Content>
    </Dropdown.Portal>
  )
}

export function MenuItem({
  children,
  onSelect,
  danger,
  disabled,
  shortcut,
}: {
  children: ReactNode
  onSelect?: () => void
  danger?: boolean
  disabled?: boolean
  shortcut?: ReactNode
}) {
  return (
    <Dropdown.Item
      disabled={disabled}
      onSelect={onSelect}
      className={clsx(
        'flex cursor-pointer select-none items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-[13px] outline-none',
        danger
          ? 'text-[#b51c04] dark:text-[#f87171] data-[highlighted]:bg-[#b51c04]/8 dark:data-[highlighted]:bg-[#f87171]/12'
          : 'text-[var(--color-obsidian)] data-[highlighted]:bg-[var(--color-whisper)]',
        disabled && 'pointer-events-none opacity-40'
      )}
    >
      {children}
      {shortcut !== undefined && <span className="ml-auto pl-4 font-mono text-[11px] text-[var(--color-graphite)]">{shortcut}</span>}
    </Dropdown.Item>
  )
}

export function MenuSubTrigger({ children }: { children: ReactNode }) {
  return (
    <Dropdown.SubTrigger className="flex cursor-pointer select-none items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-[13px] text-[var(--color-obsidian)] outline-none data-[highlighted]:bg-[var(--color-whisper)] data-[state=open]:bg-[var(--color-whisper)]">
      {children}
      <ChevronRight size={13} strokeWidth={1.75} className="ml-auto text-[var(--color-graphite)]" />
    </Dropdown.SubTrigger>
  )
}

export function MenuSubContent({ children }: { children: ReactNode }) {
  return (
    <Dropdown.Portal>
      <Dropdown.SubContent sideOffset={6} className={CONTENT_CLS}>
        {children}
      </Dropdown.SubContent>
    </Dropdown.Portal>
  )
}

export function MenuSeparator() {
  return <Dropdown.Separator className="my-1 h-px bg-[var(--color-hairline)]" />
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <Dropdown.Label className="px-2.5 py-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--color-graphite)]">{children}</Dropdown.Label>
}
