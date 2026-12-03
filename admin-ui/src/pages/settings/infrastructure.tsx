import { useCallback, useEffect, useState } from 'react'
import { api, type Stats } from '../../api'
import { DatabaseConnectionPanel } from '../../components/database-connection'
import { Badge, Spinner } from '../../components/ui'
import { Fact, SettingsRow, SettingsSection } from './shared'

const Path = ({ children }: { children: string }) => (
  <code className="rounded bg-code px-1 py-px font-mono text-foreground/90">{children}</code>
)

/** Instance status, active database connection, and data locations. */
export function InfrastructureSettings() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [healthy, setHealthy] = useState<boolean | null>(null)

  const refreshStats = useCallback(() => {
    api.stats().then(
      (s) => {
        setStats(s)
        setHealthy(true)
      },
      () => setHealthy(false)
    )
  }, [])

  useEffect(() => {
    refreshStats()
    const onDbChanged = () => refreshStats()
    window.addEventListener('pwb:db-changed', onDbChanged)
    return () => window.removeEventListener('pwb:db-changed', onDbChanged)
  }, [refreshStats])

  if (stats === null && healthy === null) return <Spinner />

  return (
    <>
      <SettingsSection title="Instance" description="One process — embedded Postgres, no Docker.">
        <SettingsRow label="Status" description="Whether the admin API responds.">
          {healthy ? <Badge variant="brand">Healthy</Badge> : <Badge variant="red">Unreachable</Badge>}
        </SettingsRow>
        <SettingsRow label="Database" description="Engine version and current on-disk size.">
          <Fact label="Postgres" value={stats?.version ?? '—'} />
          <Fact label="Size" value={stats?.dbSize ?? '—'} />
          <Fact label="Tables (public)" value={stats?.tables ?? '—'} />
          <Fact label="Applied migrations" value={stats?.migrations ?? '—'} />
        </SettingsRow>
        <SettingsRow label="Services" description="Counts across auth and storage.">
          <Fact label="Auth users" value={stats?.users ?? '—'} />
          <Fact label="Buckets" value={stats?.buckets ?? '—'} />
          <Fact label="Objects" value={stats?.objects ?? '—'} />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection
        title="Database connection"
        description="Direct PostgreSQL connection string for external apps, ORMs, and SQL clients connecting to this PWB instance."
      >
        <SettingsRow
          label="Connection URI"
          description="PostgreSQL v3 wire endpoint exposed by this server."
        >
          <DatabaseConnectionPanel />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title="Data locations" description="Configured by CLI flags when starting PWB.">
        <SettingsRow label="On disk" description="Where this project's data lives, relative to the project directory.">
          <div className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
            <p>
              Database: <Path>.pwb/db</Path> (PGlite) or <Path>.pwb/pgdata</Path> (native)
            </p>
            <p>
              Storage objects: <Path>.pwb/storage</Path>
            </p>
            <p>
              Override with <Path>--data-dir</Path> / <Path>--storage-dir</Path> · wipe + reseed with <Path>pwb db reset</Path>
            </p>
          </div>
        </SettingsRow>
      </SettingsSection>
    </>
  )
}
