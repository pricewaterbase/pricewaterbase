import { useEffect, useState } from 'react'
import { api } from '../../api'
import { CopyButton, Input, KeyField } from '../../components/ui'
import { SettingsRow, SettingsSection } from './shared'

/** JWT signing secret and derived HS256 JWT keys. */
export function JwtSettings() {
  const [jwtSecret, setJwtSecret] = useState('')
  const [anonKey, setAnonKey] = useState('')
  const [serviceRoleKey, setServiceRoleKey] = useState('')
  const [jwtExpiry, setJwtExpiry] = useState(3600)

  useEffect(() => {
    api.keys().then(
      (k) => {
        setJwtSecret(k.jwtSecret ?? '')
        setAnonKey(k.anonKey ?? '')
        setServiceRoleKey(k.serviceRoleKey ?? '')
        setJwtExpiry(k.jwtExpiry ?? 3600)
      },
      () => {
        setJwtSecret('')
        setAnonKey('')
        setServiceRoleKey('')
      }
    )
  }, [])

  const expiryText = `${jwtExpiry}s (${Math.round(jwtExpiry / 60)} min)`

  return (
    <SettingsSection
      title="JWT keys"
      description="All tokens — anon key, service_role key, and user sessions — are HS256 JWTs signed with this secret."
    >
      <SettingsRow
        label="JWT Secret"
        description={<span className="text-destructive/80">Server-side only — signs and verifies every JWT.</span>}
      >
        <KeyField bare label="JWT Secret" hint="" value={jwtSecret} danger />
      </SettingsRow>
      <SettingsRow label="anon JWT" description="Safe for browsers — Row Level Security applies to every request.">
        <KeyField bare label="anon JWT" hint="" value={anonKey} />
      </SettingsRow>
      <SettingsRow
        label="service_role JWT"
        description={<span className="text-destructive/80">Server-side only — bypasses Row Level Security.</span>}
      >
        <KeyField bare label="service_role JWT" hint="" value={serviceRoleKey} danger />
      </SettingsRow>
      <SettingsRow label="Algorithm" description="Signature algorithm used across Auth, REST, Storage, and Realtime.">
        <div className="flex items-center gap-2">
          <Input mono readOnly value="HS256" />
          <CopyButton value="HS256" label="Algorithm" variant="outline" size="icon" iconSize={13} />
        </div>
      </SettingsRow>
      <SettingsRow label="Access token expiry" description="Default lifetime for minted user session JWTs.">
        <Input mono readOnly value={expiryText} />
      </SettingsRow>
    </SettingsSection>
  )
}
