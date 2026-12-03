import clsx from 'clsx'
import type { ButtonHTMLAttributes } from 'react'

export type ButtonVariant = 'default' | 'outline' | 'ghost' | 'danger' | 'dangerSolid'
export type ButtonSize = 'md' | 'sm' | 'xs' | 'icon' | 'iconXs'

export function Button({
  variant = 'default',
  size = 'sm',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  const variants: Record<ButtonVariant, string> = {
    default:
      'rounded-full bg-[var(--brand)] font-medium text-white hover:bg-[var(--brand-hover)] disabled:bg-[var(--color-ash)] disabled:text-[var(--color-smoke)]',
    outline:
      'rounded-full border border-[var(--color-hairline)] bg-transparent font-medium text-[var(--color-obsidian)] hover:bg-[var(--color-whisper)] hover:shadow-[var(--shadow-sm)] disabled:opacity-50',
    ghost:
      'rounded-full bg-transparent font-medium text-[var(--color-obsidian)] hover:bg-[var(--color-whisper)] disabled:opacity-50',
    danger:
      'rounded-full border border-[#b51c04]/30 dark:border-[#f87171]/35 bg-transparent font-medium text-[#b51c04] dark:text-[#f87171] hover:bg-[#b51c04]/8 dark:hover:bg-[#f87171]/12 disabled:opacity-50',
    dangerSolid:
      'rounded-full bg-[#b51c04] font-medium text-white hover:bg-[#961603] disabled:bg-[var(--color-ash)] disabled:text-[var(--color-smoke)]',
  }
  const sizes: Record<ButtonSize, string> = {
    md: 'h-10 px-5 text-[14px]',
    sm: 'h-9 px-4 text-[13px]',
    xs: 'h-7 px-3 text-[12px]',
    icon: 'size-8 !rounded-full !p-0',
    iconXs: 'size-7 !rounded-full !p-0',
  }
  return (
    <button
      className={clsx(
        'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap shadow-none transition-colors motion-reduce:transition-none disabled:pointer-events-none disabled:opacity-50',
        sizes[size],
        variants[variant],
        className
      )}
      {...props}
    />
  )
}
