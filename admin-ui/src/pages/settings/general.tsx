import { useSidebarMode, useThemePref, type SidebarMode, type ThemePref } from '../../lib/prefs'
import { SettingsRow, SettingsSection } from './shared'

/** Appearance + interface preferences (applied live, persisted in this browser). */
export function GeneralSettings() {
  const [theme, setTheme] = useThemePref()
  const [sidebar, setSidebar] = useSidebarMode()

  return (
    <SettingsSection title="Appearance" description="Preferences are stored in this browser and apply instantly.">
      <SettingsRow
        label="Theme"
        description="Switch between the light and dark adaptive neutral surface systems, or follow your operating system preference."
        wide
      >
        <ThemePicker value={theme} onChange={setTheme} />
      </SettingsRow>
      <SettingsRow
        label="Sidebar Layout"
        description="Choose whether the navigation sidebar stays expanded, collapsed to an icon rail, or expands on hover."
        wide
      >
        <SidebarPicker value={sidebar} onChange={setSidebar} />
      </SettingsRow>
    </SettingsSection>
  )
}

/* ── sidebar picker: mini navigation previews ── */

const SIDEBAR_OPTIONS: { value: SidebarMode; label: string }[] = [
  { value: 'expanded', label: 'Expanded' },
  { value: 'collapsed', label: 'Collapsed' },
  { value: 'hover', label: 'Expand on hover' },
]

function NavRow({ label }: { label: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="size-1.5 shrink-0 rounded-full bg-[var(--color-primary-100)]" />
      {label && <div className="h-1 flex-1 rounded-full bg-[var(--color-primary-44)]" />}
    </div>
  )
}

function SidebarArt({ variant }: { variant: SidebarMode }) {
  return (
    <div className="absolute inset-0 flex bg-[var(--color-background)]">
      <div
        className={
          'flex shrink-0 flex-col gap-2 border-r border-[var(--color-primary-12)] bg-[var(--color-surface)] p-2.5 ' +
          (variant === 'expanded' ? 'w-[42%]' : 'w-[22%]')
        }
      >
        {[0, 1, 2, 3].map((i) => (
          <NavRow key={i} label={variant === 'expanded'} />
        ))}
      </div>

      {variant === 'hover' && (
        <div className="oai-panel absolute inset-y-0 left-[22%] flex w-[42%] flex-col gap-2 rounded-none border-y-0 border-l-0 p-2.5">
          {[0, 1, 2, 3].map((i) => (
            <NavRow key={i} label />
          ))}
        </div>
      )}

      <div className="flex-1 bg-[var(--color-background)]" />
    </div>
  )
}

function SidebarPicker({ value, onChange }: { value: SidebarMode; onChange: (v: SidebarMode) => void }) {
  return (
    <div className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
      {SIDEBAR_OPTIONS.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={active}
            className={
              'group relative flex h-32 flex-col overflow-hidden rounded-[12px] border text-left transition-colors motion-reduce:transition-none ' +
              (active
                ? 'border-[var(--color-primary-100)] ring-1 ring-[var(--color-primary-100)]'
                : 'border-[var(--color-primary-12)] hover:border-[var(--color-primary-44)]')
            }
          >
            <div className="relative flex-1 overflow-hidden">
              <SidebarArt variant={o.value} />
            </div>
            <div
              className={
                'flex h-9 shrink-0 items-center border-t px-3 text-[13px] font-medium ' +
                (active
                  ? 'border-[var(--color-primary-12)] bg-[var(--color-primary-12)] text-[var(--color-primary-100)]'
                  : 'border-[var(--color-primary-12)] bg-[var(--color-surface)] text-[var(--color-primary-60)] group-hover:text-[var(--color-primary-100)]')
              }
            >
              {o.label}
            </div>
          </button>
        )
      })}
    </div>
  )
}

/* ── adaptive light/dark/system theme picker ── */

const THEME_OPTIONS: { value: ThemePref; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

function ThemeWireframe({ mode }: { mode: 'light' | 'dark' }) {
  const isDark = mode === 'dark'
  return (
    <div
      className="flex h-full w-full flex-col gap-1.5 p-2.5"
      style={{ background: isDark ? '#000000' : '#ffffff' }}
    >
      <div
        className="flex h-4 items-center gap-1 rounded-[4px] px-1.5"
        style={{ background: isDark ? '#181818' : '#f3f3f3' }}
      >
        <div
          className="h-1 w-8 rounded-full"
          style={{ background: isDark ? '#ffffff' : '#000944' }}
        />
        <div
          className="ml-auto h-1.5 w-3 rounded-full"
          style={{ background: isDark ? '#ffffff' : '#000000' }}
        />
      </div>
      <div className="flex flex-1 gap-1.5">
        <div
          className="w-1/3 rounded-[4px]"
          style={{
            background: isDark ? '#141414' : '#f9f9f9',
            border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,9,68,0.12)'}`,
          }}
        />
        <div
          className="flex flex-1 flex-col gap-1 rounded-[4px] p-1.5"
          style={{
            background: isDark ? '#141414' : '#f9f9f9',
            border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,9,68,0.12)'}`,
          }}
        >
          <div
            className="h-1 w-2/3 rounded-full"
            style={{ background: isDark ? '#ededed' : '#000944' }}
          />
          <div
            className="h-1 w-1/2 rounded-full"
            style={{ background: isDark ? '#8f8f8f' : '#8f8f8f' }}
          />
        </div>
      </div>
    </div>
  )
}

function ThemePicker({ value, onChange }: { value: ThemePref; onChange: (v: ThemePref) => void }) {
  return (
    <div className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
      {THEME_OPTIONS.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={active}
            className={
              'group relative flex h-32 flex-col overflow-hidden rounded-[12px] border text-left transition-colors motion-reduce:transition-none ' +
              (active
                ? 'border-[var(--color-primary-100)] ring-1 ring-[var(--color-primary-100)]'
                : 'border-[var(--color-primary-12)] hover:border-[var(--color-primary-44)]')
            }
          >
            <div className="relative flex-1 overflow-hidden">
              {o.value === 'system' ? (
                <div className="flex h-full w-full">
                  <div className="w-1/2 overflow-hidden border-r border-[var(--color-primary-12)]">
                    <ThemeWireframe mode="light" />
                  </div>
                  <div className="w-1/2 overflow-hidden">
                    <ThemeWireframe mode="dark" />
                  </div>
                </div>
              ) : (
                <ThemeWireframe mode={o.value} />
              )}
            </div>
            <div
              className={
                'flex h-9 shrink-0 items-center border-t px-3 text-[13px] font-medium ' +
                (active
                  ? 'border-[var(--color-primary-12)] bg-[var(--color-primary-12)] text-[var(--color-primary-100)]'
                  : 'border-[var(--color-primary-12)] bg-[var(--color-surface)] text-[var(--color-primary-60)] group-hover:text-[var(--color-primary-100)]')
              }
            >
              {o.label}
            </div>
          </button>
        )
      })}
    </div>
  )
}
