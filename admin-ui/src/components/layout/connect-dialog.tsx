import * as RadixDialog from '@radix-ui/react-dialog'
import clsx from 'clsx'
import { Check, Code2, Copy, Database, Eye, EyeOff, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { api, type DatabaseConnectionInfo } from '../../api'
import { useCopy } from '../ui'
import { apiUrl, inProcessSnippet } from '../../lib/snippet'

type ConnectSection = 'sdk' | 'database'

const sections: { value: ConnectSection; label: string; icon: ReactNode }[] = [
  {
    value: 'sdk',
    label: 'SDK',
    icon: <Code2 size={16} strokeWidth={1.75} className="shrink-0" />,
  },
  {
    value: 'database',
    label: 'Postgres URL',
    icon: <Database size={16} strokeWidth={1.75} className="shrink-0" />,
  },
]

function resolveClientHost(serverHost: string): string {
  const browserHost = typeof window !== 'undefined' ? window.location.hostname : ''
  if (serverHost === '0.0.0.0' || serverHost === '::' || serverHost === '127.0.0.1') {
    return browserHost || '127.0.0.1'
  }
  return serverHost || browserHost || '127.0.0.1'
}

export function ConnectDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const [rendered, setRendered] = useState(open)
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    if (open) {
      setRendered(true)
      setClosing(false)
      return
    }
    if (!rendered) {
      return
    }
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) {
      setRendered(false)
      setClosing(false)
      return
    }
    setClosing(true)
    const timer = setTimeout(() => {
      setRendered(false)
      setClosing(false)
    }, 220)
    return () => clearTimeout(timer)
  }, [open, rendered])

  if (!rendered && !open) {
    return null
  }

  return <ConnectDialogContent open={open} rendered={rendered} closing={closing} onClose={onClose} />
}

function OutlinedCopyButton({
  value,
  label,
  disabled,
}: {
  value: string
  label: string
  disabled?: boolean
}) {
  const { copied, copy } = useCopy(value, label)
  return (
    <button
      type="button"
      disabled={disabled || !value}
      onClick={copy}
      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-paper)] px-3 text-[13px] font-medium text-[var(--color-obsidian)] transition-colors hover:bg-[var(--color-whisper)] disabled:pointer-events-none disabled:opacity-45"
    >
      {copied ? <Check size={14} strokeWidth={2} className="text-[var(--brand)]" /> : <Copy size={14} strokeWidth={1.75} />}
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  )
}

function SettingCell({
  label,
  description,
  action,
  monoDescription,
}: {
  label: string
  description?: ReactNode
  action?: ReactNode
  monoDescription?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[var(--color-hairline)] py-3.5 first:pt-1 last:border-b-0">
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-medium leading-[1.4] text-[var(--color-obsidian)]">
          {label}
        </div>
        {description !== undefined && description !== null && (
          <div
            className={clsx(
              'mt-0.5 truncate text-[12.5px] leading-[1.45] text-[var(--color-graphite)]',
              monoDescription && 'font-mono text-[12px]'
            )}
          >
            {description}
          </div>
        )}
      </div>
      {action && <div className="flex shrink-0 items-center gap-1.5">{action}</div>}
    </div>
  )
}

function SecretSettingCell({
  label,
  hint,
  value,
}: {
  label: string
  hint: string
  value: string
}) {
  const [revealed, setRevealed] = useState(false)
  const preview = !value
    ? 'unavailable'
    : revealed
      ? value
      : `${value.slice(0, 8)}••••••••••••`

  return (
    <SettingCell
      label={label}
      description={
        <span>
          <span className="font-mono text-[12px] text-[var(--color-obsidian)]">{preview}</span>
          <span className="mx-1.5 text-[var(--color-smoke)]">·</span>
          <span>{hint}</span>
        </span>
      }
      action={
        <>
          <button
            type="button"
            disabled={!value}
            onClick={() => setRevealed((v) => !v)}
            aria-label={revealed ? `Hide ${label}` : `Reveal ${label}`}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--color-hairline)] bg-[var(--color-paper)] text-[var(--color-graphite)] transition-colors hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)] disabled:pointer-events-none disabled:opacity-45"
          >
            {revealed ? <EyeOff size={14} strokeWidth={1.75} /> : <Eye size={14} strokeWidth={1.75} />}
          </button>
          <OutlinedCopyButton value={value} label={label} />
        </>
      }
    />
  )
}

function SnippetBlock({
  label,
  code,
  copyLabel,
}: {
  label: string
  code: string
  copyLabel: string
}) {
  const { copied, copy } = useCopy(code, copyLabel)
  return (
    <div className="pt-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[14px] font-medium text-[var(--color-obsidian)]">{label}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-paper)] px-2.5 text-[12px] font-medium text-[var(--color-obsidian)] transition-colors hover:bg-[var(--color-whisper)]"
        >
          {copied ? <Check size={13} strokeWidth={2} className="text-[var(--brand)]" /> : <Copy size={13} strokeWidth={1.75} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ash)] px-3.5 py-3 font-mono text-[12px] leading-[1.6] text-[var(--color-obsidian)]">
        <code>{code}</code>
      </pre>
    </div>
  )
}

function ParamCard({ label, value }: { label: string; value: string }) {
  const { copied, copy } = useCopy(value, label)
  return (
    <button
      type="button"
      onClick={copy}
      className="group flex flex-col items-start rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ash)] px-3.5 py-2.5 text-left transition-colors hover:border-[var(--brand)]/50 hover:bg-[var(--color-whisper)]"
    >
      <div className="flex w-full items-center justify-between gap-2 text-[11.5px] text-[var(--color-graphite)]">
        <span>{label}</span>
        {copied ? (
          <Check size={12} strokeWidth={2} className="text-[var(--brand)]" />
        ) : (
          <Copy size={12} strokeWidth={1.75} className="opacity-0 transition-opacity group-hover:opacity-100" />
        )}
      </div>
      <span className="mt-0.5 w-full truncate font-mono text-[13px] font-medium text-[var(--color-obsidian)]">
        {value}
      </span>
    </button>
  )
}

function ConnectDialogContent({
  open,
  rendered,
  closing,
  onClose,
}: {
  open: boolean
  rendered: boolean
  closing: boolean
  onClose: () => void
}) {
  const [section, setSection] = useState<ConnectSection>('sdk')
  const [anonKey, setAnonKey] = useState('')
  const [serviceKey, setServiceKey] = useState('')
  const [dbInfo, setDbInfo] = useState<DatabaseConnectionInfo | null>(null)
  const [dbError, setDbError] = useState('')
  const url = apiUrl()

  useEffect(() => {
    if (!open) return
    api.keys().then(
      (k) => {
        setAnonKey(k.anonKey ?? '')
        setServiceKey(k.serviceRoleKey ?? '')
      },
      () => {
        setAnonKey('')
        setServiceKey('')
      }
    )
    api
      .databaseConnection()
      .then((info) => {
        setDbInfo(info)
        setDbError('')
      })
      .catch((e) => {
        setDbError(e instanceof Error ? e.message : 'Failed to load Postgres connection info')
      })
  }, [open])

  const pgHost = dbInfo ? resolveClientHost(dbInfo.host) : ''
  const pgUri =
    dbInfo && dbInfo.enabled
      ? `postgresql://${encodeURIComponent(dbInfo.user)}:${encodeURIComponent(dbInfo.password)}@${pgHost}:${dbInfo.port}/${encodeURIComponent(dbInfo.database)}`
      : ''

  return (
    <RadixDialog.Root
      open={rendered || open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !closing) {
          onClose()
        }
      }}
    >
      <RadixDialog.Portal>
        <RadixDialog.Overlay
          className={clsx(
            'fixed inset-0 z-50 bg-black/35 backdrop-blur-[1px] transition-opacity duration-200 motion-reduce:transition-none',
            closing ? 'opacity-0' : 'opacity-100'
          )}
        />
        <RadixDialog.Content
          aria-describedby={undefined}
          className={clsx(
            'fixed z-50 flex flex-col overflow-hidden border-[0.5px] border-[var(--oai-panel-border)] bg-[var(--oai-panel-bg)] text-[var(--color-obsidian)] shadow-[var(--oai-shadow-panel-lg)] focus:outline-none',
            'inset-x-0 bottom-0 max-h-[88dvh] w-full rounded-t-3xl rounded-b-none',
            'md:inset-auto md:left-1/2 md:top-1/2 md:h-[500px] md:max-h-[85dvh] md:w-[680px] md:max-w-[92vw] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl',
            'transition-all duration-200 motion-reduce:transition-none',
            closing
              ? 'translate-y-4 opacity-0 md:translate-y-0 md:scale-[0.98] md:opacity-0'
              : 'translate-y-0 opacity-100 md:scale-100 md:opacity-100'
          )}
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 px-5 pt-4 pb-3 md:px-6 md:pt-5 md:pb-3.5">
            <RadixDialog.Title className="min-w-0 truncate text-[18px] leading-[1.35] font-semibold text-[var(--color-obsidian)]">
              Connect to PWB
            </RadixDialog.Title>
            <RadixDialog.Close
              aria-label="Close"
              className="flex size-8 shrink-0 items-center justify-center rounded-full text-[var(--color-graphite)] transition-colors hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)] motion-reduce:transition-none"
            >
              <X size={16} strokeWidth={1.85} />
            </RadixDialog.Close>
          </div>

          {/* Main: Desktop left sidebar + right content | Mobile horizontal tabs above content */}
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <div
              role="tablist"
              aria-label="Connection methods"
              className="flex shrink-0 flex-row gap-1.5 overflow-x-auto border-b border-[var(--color-hairline)] px-5 pb-3 md:w-[184px] md:flex-col md:border-b-0 md:px-3 md:pb-5 md:pt-1"
            >
              {sections.map((item) => {
                const active = section === item.value
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSection(item.value)}
                    className={clsx(
                      'flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-left text-[13.5px] font-medium transition-colors motion-reduce:transition-none',
                      active
                        ? 'bg-[var(--brand-soft)] text-[var(--color-obsidian)] [&_svg]:text-[var(--brand)]'
                        : 'text-[var(--color-graphite)] hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)]'
                    )}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </div>

            <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-6 md:px-6 md:pt-1 md:pb-6">
              {section === 'sdk' ? (
                <div>
                  <SettingCell
                    label="API URL"
                    description={url}
                    monoDescription
                    action={<OutlinedCopyButton value={url} label="API URL" />}
                  />
                  <SettingCell
                    label="anon key"
                    description="Safe for browsers — RLS applies"
                    action={<OutlinedCopyButton value={anonKey} label="anon key" />}
                  />
                  <SecretSettingCell
                    label="service_role key"
                    hint="Server-side only — bypasses RLS"
                    value={serviceKey}
                  />
                  <SnippetBlock
                    label="supabase-js"
                    code={inProcessSnippet()}
                    copyLabel="SDK snippet"
                  />
                </div>
              ) : dbError ? (
                <div className="rounded-2xl border border-[#b51c04]/30 bg-[#b51c04]/8 px-4 py-3 text-[13px] text-[#b51c04] dark:border-[#f87171]/35 dark:bg-[#f87171]/12 dark:text-[#f87171]">
                  {dbError}
                </div>
              ) : !dbInfo ? (
                <div className="py-8 text-center text-[13px] text-[var(--color-graphite)]">
                  Loading connection details…
                </div>
              ) : !dbInfo.enabled ? (
                <SettingCell
                  label="PostgreSQL TCP server"
                  description="Not active for this runtime (start without --no-pg or --database-url)"
                />
              ) : (
                <div>
                  <SecretSettingCell
                    label="Connection string (URI)"
                    hint={`port ${dbInfo.port} · ${dbInfo.engine}`}
                    value={pgUri}
                  />
                  <SecretSettingCell
                    label="Password"
                    hint="Full superuser access"
                    value={dbInfo.password}
                  />
                  <div className="border-b border-[var(--color-hairline)] py-3.5">
                    <div className="mb-2.5 text-[14px] font-medium text-[var(--color-obsidian)]">
                      Parameters
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <ParamCard label="Host" value={pgHost} />
                      <ParamCard label="Port" value={String(dbInfo.port)} />
                      <ParamCard label="Database" value={dbInfo.database} />
                      <ParamCard label="User" value={dbInfo.user} />
                    </div>
                  </div>
                  <SnippetBlock
                    label=".env / ORM (Prisma, Drizzle)"
                    code={`DATABASE_URL="${pgUri}"`}
                    copyLabel="DATABASE_URL"
                  />
                </div>
              )}
            </div>
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
