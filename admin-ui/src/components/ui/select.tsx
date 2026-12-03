import * as RadixSelect from '@radix-ui/react-select'
import clsx from 'clsx'
import { Check, ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'

export interface SelectOption {
  value: string
  /** defaults to the value itself */
  label?: ReactNode
  disabled?: boolean
}

const EMPTY = '__select-empty__'
const toRadix = (v: string) => (v === '' ? EMPTY : v)
const fromRadix = (v: string) => (v === EMPTY ? '' : v)

export function Select({
  value,
  onValueChange,
  options,
  placeholder = 'Select…',
  disabled,
  autoFocus,
  mono,
  size = 'sm',
  className = 'w-full',
}: {
  value: string
  onValueChange: (value: string) => void
  options: SelectOption[]
  placeholder?: ReactNode
  disabled?: boolean
  autoFocus?: boolean
  mono?: boolean
  size?: 'sm' | 'xs'
  className?: string
}) {
  return (
    <RadixSelect.Root value={toRadix(value)} onValueChange={(v) => onValueChange(fromRadix(v))} disabled={disabled}>
      <RadixSelect.Trigger
        autoFocus={autoFocus}
        className={clsx(
          'flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--color-hairline)] bg-[var(--color-paper)] text-left text-[var(--color-obsidian)] shadow-none transition-colors motion-reduce:transition-none',
          size === 'xs' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-[14px]',
          'hover:border-[var(--border-strong)] focus:border-[var(--brand)] focus:outline-none disabled:pointer-events-none disabled:bg-[var(--color-ash)] disabled:text-[var(--color-smoke)]',
          'data-placeholder:text-[var(--color-graphite)]',
          mono && 'font-mono text-[13px]',
          className
        )}
      >
        <span className="min-w-0 flex-1 truncate">
          <RadixSelect.Value placeholder={placeholder} />
        </span>
        <RadixSelect.Icon>
          <ChevronDown size={14} strokeWidth={1.75} className="shrink-0 text-[var(--color-graphite)]" />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content
          position="popper"
          sideOffset={4}
          className="oai-panel z-90 max-h-64 min-w-(--radix-select-trigger-width) overflow-hidden rounded-[2rem] border border-[var(--color-hairline)] bg-[var(--color-paper)]"
        >
          <RadixSelect.Viewport className="p-1.5">
            {options.map((o) => (
              <RadixSelect.Item
                key={o.value}
                value={toRadix(o.value)}
                disabled={o.disabled}
                className={clsx(
                  'flex cursor-pointer select-none items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-[13px] text-[var(--color-obsidian)] outline-none',
                  'data-highlighted:bg-[var(--color-whisper)] data-disabled:pointer-events-none data-disabled:opacity-40',
                  mono && 'font-mono'
                )}
              >
                <span className="min-w-0 flex-1 truncate">
                  <RadixSelect.ItemText>{o.label ?? o.value}</RadixSelect.ItemText>
                </span>
                <RadixSelect.ItemIndicator>
                  <Check size={13} strokeWidth={2} className="shrink-0 text-[var(--brand)]" />
                </RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  )
}
