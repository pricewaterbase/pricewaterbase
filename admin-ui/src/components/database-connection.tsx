import { Database } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, type DatabaseConnectionInfo } from '../api'
import { Badge, CodeBlock, CopyButton, Input, KeyField, Label, Spinner } from './ui'

function resolveClientHost(serverHost: string): string {
  const browserHost = typeof window !== 'undefined' ? window.location.hostname : ''
  if (serverHost === '0.0.0.0' || serverHost === '::' || serverHost === '127.0.0.1') {
    return browserHost || '127.0.0.1'
  }
  return serverHost || browserHost || '127.0.0.1'
}

export function DatabaseConnectionPanel({
  compact = false,
}: {
  compact?: boolean
}) {
  const [info, setInfo] = useState<DatabaseConnectionInfo | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .databaseConnection()
      .then(setInfo)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load Postgres connection info'))
  }, [])

  if (!info && !error) {
    return (
      <div className="py-4">
        <Spinner />
      </div>
    )
  }

  if (error || !info) {
    return (
      <div className="rounded-[8px] border border-[var(--color-primary-12)] bg-[var(--color-primary-4)] px-3.5 py-2.5 text-[12.5px] text-[#de282f] dark:text-[#ff6764]">
        {error || 'Postgres connection info unavailable.'}
      </div>
    )
  }

  const host = resolveClientHost(info.host)
  const uri = info.enabled
    ? `postgresql://${encodeURIComponent(info.user)}:${encodeURIComponent(info.password)}@${host}:${info.port}/${encodeURIComponent(info.database)}`
    : ''
  const envSnippet = info.enabled ? `DATABASE_URL="${uri}"` : ''
  const pgSnippet = info.enabled
    ? `import { Pool } from 'pg'\n\nconst pool = new Pool({\n  connectionString: '${uri}',\n})`
    : ''

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--color-primary-12)] bg-[var(--color-primary-4)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Database size={15} strokeWidth={1.75} className="shrink-0 text-[var(--color-primary-100)]" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-medium text-[var(--color-primary-100)]">
                PostgreSQL Connection
              </span>
              <Badge variant={info.enabled ? 'brand' : 'neutral'}>
                {info.enabled ? 'Listening' : 'Off'}
              </Badge>
              <Badge variant="neutral">{info.engine}</Badge>
            </div>
            <p className="mt-0.5 truncate font-mono text-[11.5px] text-[var(--color-primary-60)]">
              {info.version || 'PostgreSQL'} · {host}:{info.port}/{info.database}
            </p>
          </div>
        </div>
      </div>

      {!info.enabled ? (
        <p className="text-[13px] leading-[1.5] text-[var(--color-primary-60)]">
          Direct PostgreSQL TCP server is not enabled for this runtime (start PWB without{' '}
          <code className="font-mono">--no-pg</code> or <code className="font-mono">--database-url</code>).
        </p>
      ) : (
        <>
          <p className="text-[13px] leading-[1.5] text-[var(--color-primary-60)]">
            Connect another app, ORM (Drizzle, Prisma), or SQL client directly to this PWB PostgreSQL instance:
          </p>

          <KeyField
            label="Connection string (URI)"
            hint={`port ${info.port} · sslmode=${info.sslmode}`}
            value={uri}
            danger
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label>Host</Label>
              <div className="flex items-center gap-2">
                <Input mono readOnly value={host} />
                <CopyButton value={host} label="Host" variant="outline" size="icon" iconSize={13} />
              </div>
            </div>
            <div>
              <Label>Port</Label>
              <div className="flex items-center gap-2">
                <Input mono readOnly value={String(info.port)} />
                <CopyButton value={String(info.port)} label="Port" variant="outline" size="icon" iconSize={13} />
              </div>
            </div>
            <div>
              <Label>Database</Label>
              <div className="flex items-center gap-2">
                <Input mono readOnly value={info.database} />
                <CopyButton value={info.database} label="Database" variant="outline" size="icon" iconSize={13} />
              </div>
            </div>
            <div>
              <Label>User</Label>
              <div className="flex items-center gap-2">
                <Input mono readOnly value={info.user} />
                <CopyButton value={info.user} label="User" variant="outline" size="icon" iconSize={13} />
              </div>
            </div>
          </div>

          <KeyField
            label="Password"
            hint="full superuser access"
            value={info.password}
            danger
          />

          <div className="space-y-3">
            <div>
              <Label>.env / ORM (Prisma, Drizzle)</Label>
              <CodeBlock code={envSnippet} />
            </div>
            {!compact && (
              <div>
                <Label>node-postgres (pg)</Label>
                <CodeBlock code={pgSnippet} lang="js" />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
