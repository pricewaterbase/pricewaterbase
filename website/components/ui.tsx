/* OpenAI — DESIGN.md (https://openai.com/) UI primitives */
import { cn } from '@/lib/utils'
import type { ButtonHTMLAttributes, HTMLAttributes, AnchorHTMLAttributes } from 'react'

const buttonVariants = {
  default:
    'rounded-[2.5rem] bg-[var(--color-primary-100)] font-medium text-[var(--color-background)] hover:opacity-85',
  outline:
    'rounded-[2.5rem] border border-[var(--color-primary-12)] bg-[var(--color-primary-4)] font-medium text-[var(--color-primary-100)] hover:bg-[var(--color-primary-12)]',
  ghost:
    'rounded-[2.5rem] bg-transparent font-medium text-[var(--color-primary-60)] hover:bg-[var(--color-primary-4)] hover:text-[var(--color-primary-100)]',
}

export function Button({
  variant = 'default',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonVariants }) {
  return (
    <button
      className={cn(
        'inline-flex h-10 items-center justify-center gap-2 px-5 text-[14px] leading-5 transition-colors motion-reduce:transition-none',
        buttonVariants[variant],
        className
      )}
      {...props}
    />
  )
}

export function LinkButton({
  variant = 'default',
  className,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: keyof typeof buttonVariants }) {
  return (
    <a
      className={cn(
        'inline-flex h-10 items-center justify-center gap-2 px-5 text-[14px] leading-5 transition-colors motion-reduce:transition-none',
        buttonVariants[variant],
        className
      )}
      {...props}
    />
  )
}

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[4px] bg-[var(--color-primary-4)] px-2.5 py-1 text-[12px] leading-4 font-medium text-[var(--color-primary-60)]',
        className
      )}
      {...props}
    />
  )
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'oai-card rounded-[2rem] p-6',
        className
      )}
      {...props}
    />
  )
}
