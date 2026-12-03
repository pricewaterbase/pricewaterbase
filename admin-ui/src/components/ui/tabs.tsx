export function Tabs({
  tabs,
  active,
  onSelect,
}: {
  tabs: { id: string; label: string }[]
  active: string
  onSelect: (id: string) => void
}) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--color-hairline)] bg-[var(--color-paper)] p-1">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onSelect(t.id)}
          className={
            'whitespace-nowrap rounded-full px-4 py-1.5 text-[13px] leading-5 font-medium transition-colors motion-reduce:transition-none ' +
            (active === t.id
              ? 'bg-[var(--brand)] text-white'
              : 'bg-transparent text-[var(--color-graphite)] hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)]')
          }
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
