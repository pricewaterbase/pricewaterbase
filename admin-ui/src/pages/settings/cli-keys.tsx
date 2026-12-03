import { useEffect, useState } from 'react'
import { api } from '../../api'
import { CopyButton, Input, KeyField } from '../../components/ui'
import { apiUrl } from '../../lib/snippet'
import { SettingsRow, SettingsSection } from './shared'

/** CLI and environment keys (previously printed in startup logs / `pwb keys`). */
export function CliKeysSettings() {
  const [anonKey, setAnonKey] = useState('')
  const [serviceRoleKey, setServiceRoleKey] = useState('')
  const [pgConnectionString, setPgConnectionString] = useState('')
  const [s3, setS3] = useState<{
    enabled: boolean
    endpoint?: string
    accessKeyId?: string
    secretAccessKey?: string
    region?: string
  } | null>(null)
  const url = apiUrl()

  useEffect(() => {
    api.keys().then(
      (k) => {
        setAnonKey(k.anonKey ?? '')
        setServiceRoleKey(k.serviceRoleKey ?? '')
        setPgConnectionString(k.pgConnectionString ?? '')
        setS3(k.s3 ?? null)
      },
      () => {
        setAnonKey('')
        setServiceRoleKey('')
        setPgConnectionString('')
        setS3(null)
      }
    )
  }, [])

  return (
    <>
      <SettingsSection
        title="CLI &amp; environment keys"
        description="Drop-in credentials for .env.local, scripts, and CLI tooling — the same keys derived for this instance."
      >
        <SettingsRow label="SUPABASE_URL" description="Project API base URL for CLI tools and client SDKs.">
          <div className="flex items-center gap-2">
            <Input mono readOnly value={url} />
            <CopyButton value={url} label="SUPABASE_URL" variant="outline" size="icon" iconSize={13} />
          </div>
        </SettingsRow>
        <SettingsRow
          label="SUPABASE_ANON_KEY"
          description="Public client key — Row Level Security applies to every request."
        >
          <KeyField bare label="SUPABASE_ANON_KEY" hint="" value={anonKey} />
        </SettingsRow>
        <SettingsRow
          label="SUPABASE_SERVICE_ROLE_KEY"
          description={<span className="text-destructive/80">Server-side CLI and admin key — bypasses Row Level Security.</span>}
        >
          <KeyField bare label="SUPABASE_SERVICE_ROLE_KEY" hint="" value={serviceRoleKey} danger />
        </SettingsRow>
        {pgConnectionString && (
          <SettingsRow
            label="DATABASE_URL"
            description="Direct PostgreSQL connection string for psql, Drizzle, or Prisma."
          >
            <KeyField bare label="DATABASE_URL" hint="" value={pgConnectionString} danger />
          </SettingsRow>
        )}
      </SettingsSection>

      {s3?.enabled && (
        <SettingsSection
          title="S3 protocol keys"
          description="S3-compatible Storage credentials derived for this instance (path-style)."
        >
          <SettingsRow label="S3 endpoint" description="Path-style S3 endpoint for AWS CLI and S3 SDKs.">
            <div className="flex items-center gap-2">
              <Input mono readOnly value={s3.endpoint ?? `${url}/storage/v1/s3`} />
              <CopyButton
                value={s3.endpoint ?? `${url}/storage/v1/s3`}
                label="S3 endpoint"
                variant="outline"
                size="icon"
                iconSize={13}
              />
            </div>
          </SettingsRow>
          <SettingsRow label="S3 access key id" description="Access key identifier for Storage S3 requests.">
            <KeyField bare label="S3 access key id" hint="" value={s3.accessKeyId ?? ''} />
          </SettingsRow>
          <SettingsRow
            label="S3 secret access key"
            description={<span className="text-destructive/80">Acts with service_role permissions across all buckets.</span>}
          >
            <KeyField bare label="S3 secret access key" hint="" value={s3.secretAccessKey ?? ''} danger />
          </SettingsRow>
          <SettingsRow label="S3 region" description="Configured signing region for S3 clients.">
            <div className="flex items-center gap-2">
              <Input mono readOnly value={s3.region ?? 'us-east-1'} />
              <CopyButton
                value={s3.region ?? 'us-east-1'}
                label="S3 region"
                variant="outline"
                size="icon"
                iconSize={13}
              />
            </div>
          </SettingsRow>
        </SettingsSection>
      )}
    </>
  )
}
