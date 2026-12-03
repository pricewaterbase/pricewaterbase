import clsx from 'clsx'

export function Switch({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={clsx(
        'relative h-5 w-9 shrink-0 rounded-full border transition-colors motion-reduce:transition-none',
        checked
          ? 'border-[var(--brand)] bg-[var(--brand)]'
          : 'border-[var(--color-hairline)] bg-[var(--color-whisper)]',
        disabled && 'pointer-events-none opacity-40'
      )}
    >
      <span
        className={clsx(
          'absolute left-0 top-0.5 size-3.5 rounded-full transition-transform motion-reduce:transition-none',
          checked
            ? 'translate-x-4.5 bg-white'
            : 'translate-x-0.5 bg-[var(--color-graphite)]'
        )}
      />
    </button>
  )
}
