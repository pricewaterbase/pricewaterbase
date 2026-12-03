import { Eye, EyeOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../../api'
import { Badge, Button, Input, Spinner, toast } from '../../components/ui'
import { SettingsRow, SettingsSection } from './shared'

type AssistantSettingsState = {
  configured: boolean
  maskedKey: string
  source: 'settings' | 'env' | 'none'
}

/** Configure the persistent server-side Gemini API key used by the Studio Assistant. */
export function AssistantSettings() {
  const [state, setState] = useState<AssistantSettingsState | null>(null)
  const [apiKey, setApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api
      .assistantSettings()
      .then(setState)
      .catch(() => setState({ configured: false, maskedKey: '', source: 'none' }))
  }, [])

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = apiKey.trim()
    if (!trimmed) {
      toast.error('Enter a Gemini API key first')
      return
    }
    setSaving(true)
    try {
      const next = await api.updateAssistantSettings(trimmed)
      setState(next)
      setApiKey('')
      toast.success('Gemini API key saved')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save Gemini API key')
    } finally {
      setSaving(false)
    }
  }

  const onClear = async () => {
    setSaving(true)
    try {
      const next = await api.updateAssistantSettings('')
      setState(next)
      setApiKey('')
      toast.success('Stored Gemini API key removed')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove Gemini API key')
    } finally {
      setSaving(false)
    }
  }

  if (state === null) return <Spinner />

  return (
    <SettingsSection
      title="Assistant"
      description="Store the Gemini API key used by the Studio Assistant. The key is persisted in the project database and used server-side."
    >
      <SettingsRow
        label="Status"
        description="Whether the Assistant currently has an active Gemini API key."
      >
        <div className="flex flex-wrap items-center gap-2.5">
          {state.configured ? (
            <Badge variant="brand">Configured</Badge>
          ) : (
            <Badge variant="red">Not configured</Badge>
          )}
          {state.configured && (
            <span className="font-mono text-[12.5px] text-[var(--color-graphite)]">
              {state.maskedKey}
            </span>
          )}
          <span className="text-[12.5px] text-[var(--color-smoke)]">
            {state.source === 'settings'
              ? 'Saved in database'
              : state.source === 'env'
                ? 'Using environment fallback'
                : 'No key configured'}
          </span>
        </div>
      </SettingsRow>

      <SettingsRow
        label="Gemini API key"
        description="Entered key is stored persistently in the database and never exposed back in plaintext."
      >
        <form onSubmit={onSave} className="space-y-3">
          <div className="relative flex items-center">
            <Input
              mono
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={state.configured ? 'Enter a new Gemini API key to replace…' : 'Enter Gemini API key…'}
              autoComplete="off"
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              aria-label={showKey ? 'Hide key' : 'Show key'}
              title={showKey ? 'Hide key' : 'Show key'}
              className="absolute right-2.5 flex size-7 items-center justify-center rounded-md text-[var(--color-graphite)] transition-colors hover:text-[var(--color-obsidian)]"
            >
              {showKey ? <EyeOff size={15} strokeWidth={1.75} /> : <Eye size={15} strokeWidth={1.75} />}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={saving || !apiKey.trim()}>
              {saving ? 'Saving…' : 'Save key'}
            </Button>
            {state.source === 'settings' && (
              <Button type="button" variant="outline" disabled={saving} onClick={onClear}>
                Remove saved key
              </Button>
            )}
          </div>
        </form>
      </SettingsRow>
    </SettingsSection>
  )
}
