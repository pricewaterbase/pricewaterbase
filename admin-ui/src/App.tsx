import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, ApiError, clearKey, getKey, setKey } from './api'
import { AdvisorPage } from './components/advisor'
import { AssistantWidget } from './components/assistant-widget'
import { CommandPalette, Header, Login, Sidebar } from './components/layout'
import { Spinner, Toaster } from './components/ui'
import { navigate, useRoute } from './lib/router'
import { AssistantPage } from './pages/assistant'
import { Authentication } from './pages/authentication'
import { Automations } from './pages/automations'
import { DatabaseSection } from './pages/database'
import { EdgeFunctions } from './pages/edge-functions'
import { HomePage } from './pages/home'
import { LogsPage } from './pages/logs'
import { RealtimePage } from './pages/realtime'
import { SettingsPage } from './pages/settings'
import { SqlEditor } from './pages/sql-editor'
import { StoragePage } from './pages/storage'
import { TableEditor } from './pages/table-editor'

/**
 * Root studio shell following OpenAI DESIGN.md:
 * Adaptive light/dark neutral canvas (--color-background / --color-primary-100),
 * flat hairline chrome (--color-primary-12), and restored left sidebar.
 */
export function App() {
  const [authed, setAuthed] = useState(!!getKey())
  const [checking, setChecking] = useState(!getKey())
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const { tab } = useRoute()

  useEffect(() => {
    if (getKey()) {
      api.ping().catch((e) => {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          clearKey()
          setAuthed(false)
        }
      })
      return
    }
    let active = true
    api
      .studioAuthSession()
      .then((res) => {
        if (!active) return
        if (res.authenticated && res.token) {
          setKey(res.token)
          setAuthed(true)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setChecking(false)
      })
    return () => {
      active = false
    }
  }, [])

  if (checking) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--color-background)]">
        <Spinner />
      </div>
    )
  }

  if (!authed)
    return (
      <>
        <Login onOk={() => setAuthed(true)} />
        <Toaster />
      </>
    )

  return (
    <div className="flex h-full flex-col bg-[var(--color-background)] text-[var(--color-primary-100)]">
      <Toaster />
      <CommandPalette />
      <div className="pwb-ribbon shrink-0" aria-hidden="true" />
      <div className="relative flex min-h-0 flex-1">
        <Sidebar
          tab={tab}
          mobileOpen={mobileNavOpen}
          onMobileClose={() => setMobileNavOpen(false)}
          onTab={(t) => {
            setMobileNavOpen(false)
            navigate(t)
          }}
          onLogout={() => {
            setMobileNavOpen(false)
            setAssistantOpen(false)
            clearKey()
            setAuthed(false)
            void api.studioAuthLogout().catch(() => {})
          }}
        />
        <div className="relative flex min-w-0 flex-1 flex-col">
          {tab === 'home' ? (
            <Header
              tab={tab}
              onTab={(t) => {
                setMobileNavOpen(false)
                navigate(t)
              }}
              mobileNavOpen={mobileNavOpen}
              onMenuClick={() => setMobileNavOpen((o) => !o)}
              assistantOpen={assistantOpen}
              onAssistantToggle={() => setAssistantOpen((o) => !o)}
            />
          ) : (
            <button
              type="button"
              onClick={() => setMobileNavOpen((o) => !o)}
              aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={mobileNavOpen}
              className="fixed top-2.5 right-3 z-30 flex size-9 items-center justify-center rounded-full border border-[var(--color-hairline)] bg-[var(--color-paper)]/90 text-[var(--color-obsidian)] backdrop-blur-md transition-colors hover:bg-[var(--color-whisper)] md:hidden"
            >
              {mobileNavOpen ? <X size={18} strokeWidth={1.75} /> : <Menu size={18} strokeWidth={1.75} />}
            </button>
          )}
          <AssistantWidget
            open={assistantOpen}
            onClose={() => setAssistantOpen(false)}
            onExpand={() => {
              setAssistantOpen(false)
              navigate('assistant')
            }}
          />
          <main className="@container relative z-1 min-w-0 flex-1 overflow-hidden bg-[var(--color-background)] outline-none">
            {tab === 'home' && <HomePage />}
            {tab === 'assistant' && <AssistantPage />}
            {tab === 'table' && <TableEditor />}
            {tab === 'sql' && <SqlEditor />}
            {tab === 'database' && <DatabaseSection />}
            {tab === 'auth' && <Authentication />}
            {tab === 'storage' && <StoragePage />}
            {tab === 'functions' && <EdgeFunctions />}
            {tab === 'realtime' && <RealtimePage />}
            {tab === 'automations' && <Automations />}
            {tab === 'advisor' && <AdvisorPage />}
            {tab === 'logs' && <LogsPage />}
            {tab === 'settings' && <SettingsPage />}
          </main>
        </div>
      </div>
    </div>
  )
}
