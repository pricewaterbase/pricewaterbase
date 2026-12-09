import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { api, clearKey, setKey } from '../../api'
import { Button, Input, Label, Spinner } from '../ui'
import { Logo } from './logo'

type AuthStep = 'username' | 'password' | 'confirm'

/**
 * PWB Editorial Sign-in Screen:
 * Crisp pure canvas, top 3px stepped PWB ribbon, authoritative typography,
 * sharp architectural form card, and multi-step single-input auth flow.
 */
export function Login({ onOk }: { onOk: () => void }) {
  const [initialized, setInitialized] = useState<boolean | null>(null)
  const [step, setStep] = useState<AuthStep>('username')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    api
      .studioAuthStatus()
      .then((res) => {
        if (active) setInitialized(res.initialized)
      })
      .catch((e) => {
        if (active) {
          setInitialized(true)
          setErr((e as Error).message || 'Could not reach server')
        }
      })
    return () => {
      active = false
    }
  }, [])

  function goBack() {
    if (busy) return
    setErr('')
    if (step === 'confirm') {
      setConfirmPassword('')
      setStep('password')
    } else if (step === 'password') {
      setPassword('')
      setConfirmPassword('')
      setStep('username')
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (initialized === null || busy) return

    const trimmedUser = username.trim()

    if (step === 'username') {
      if (!trimmedUser) {
        setErr('Username is required.')
        return
      }
      setErr('')
      setStep('password')
      return
    }

    if (step === 'password') {
      if (!initialized) {
        if (password.length < 4) {
          setErr('Password must be at least 4 characters.')
          return
        }
        setErr('')
        setStep('confirm')
        return
      }

      if (!password) {
        setErr('Password is required.')
        return
      }
    }

    if (step === 'confirm') {
      if (password !== confirmPassword) {
        setErr('Passwords do not match.')
        return
      }
    }

    setBusy(true)
    setErr('')
    try {
      const res = initialized
        ? await api.studioAuthLogin(trimmedUser, password)
        : await api.studioAuthSetup(trimmedUser, password)
      setKey(res.token)
      onOk()
    } catch (errVal) {
      clearKey()
      const msg = (errVal as Error).message || 'Authentication failed'
      setErr(msg)
      if (!initialized && msg.toLowerCase().includes('already exists')) {
        setInitialized(true)
        setConfirmPassword('')
        setStep('password')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative flex min-h-full flex-col justify-between overflow-hidden bg-[var(--color-paper)] text-[var(--color-obsidian)]">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 1920 1080"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
        >
          <defs>
            {/* Główny brzoskwiniowy gradient z prawego górnego rogu */}
            <radialGradient id="peach-top-right" gradientUnits="userSpaceOnUse" cx="1850" cy="50" r="1450">
              <stop offset="0%" stopColor="#FFA37D" stopOpacity="1" />
              <stop offset="35%" stopColor="#FFC0A6" stopOpacity="0.85" />
              <stop offset="65%" stopColor="#FFE4D9" stopOpacity="0.4" />
              <stop offset="92%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>

            {/* Delikatny różowy akcent w lewym górnym rogu */}
            <radialGradient id="pink-top-left" gradientUnits="userSpaceOnUse" cx="100" cy="80" r="950">
              <stop offset="0%" stopColor="#FBDCE5" stopOpacity="0.85" />
              <stop offset="45%" stopColor="#FDEBF0" stopOpacity="0.45" />
              <stop offset="85%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>

            {/* Subtelne ocieplenie prawej krawędzi w stronę dołu */}
            <radialGradient id="peach-bottom-right" gradientUnits="userSpaceOnUse" cx="1920" cy="750" r="850">
              <stop offset="0%" stopColor="#FFD6C4" stopOpacity="0.55" />
              <stop offset="50%" stopColor="#FFECE4" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Tło */}
          <rect width="1920" height="1080" fill="#FFFFFF" />
          <rect width="1920" height="1080" fill="url(#pink-top-left)" />
          <rect width="1920" height="1080" fill="url(#peach-bottom-right)" />
          <rect width="1920" height="1080" fill="url(#peach-top-right)" />
        </svg>
      </div>

      <header className="relative z-10 border-b border-[var(--color-hairline)] bg-[var(--color-paper)]">
        <div className="pwb-ribbon" aria-hidden="true" />
        <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between px-6 md:px-8">
          <Logo size={46} />
          <span className="font-mono text-[11.5px] uppercase tracking-wider text-[var(--color-graphite)]">
            Studio
          </span>
        </div>
      </header>

      <main className="relative z-10 mx-auto my-12 w-full max-w-[440px] px-6">
        <div className="oai-card rounded-[2rem] border border-[var(--color-hairline)] bg-[var(--color-paper)] shadow-[var(--shadow-sm)]">
          <div className="p-6 sm:p-8">
            <div className="mb-6 text-center">
              <h1 className="text-[clamp(26px,2.5vw,32px)] leading-[1.12] font-medium tracking-[-0.02em] text-[var(--color-obsidian)]">
                {initialized === false ? 'Initialize PWB Studio' : 'Sign in to PWB'}
              </h1>
              {initialized !== null && (
                <p className="mt-2.5 text-[14px] leading-[1.5] text-[var(--color-graphite)]">
                  {step === 'username'
                    ? initialized
                      ? 'Enter your administrator username to continue.'
                      : 'Choose an administrator username to get started.'
                    : step === 'password'
                      ? initialized
                        ? `Enter the password for ${username.trim()}.`
                        : `Create a password for ${username.trim()} (minimum 4 characters).`
                      : `Confirm the password for ${username.trim()}.`}
                </p>
              )}
            </div>

            {initialized === null ? (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4 text-left">
                {step === 'username' && (
                  <div>
                    <Label>Username</Label>
                    <Input
                      key="username"
                      id="studio-username"
                      type="text"
                      autoFocus
                      autoComplete="username"
                      placeholder={initialized ? 'Username' : 'e.g. admin'}
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value)
                        if (err) setErr('')
                      }}
                    />
                  </div>
                )}

                {step === 'password' && (
                  <div>
                    <Label>Password</Label>
                    <Input
                      key="password"
                      id="studio-password"
                      type="password"
                      autoFocus
                      autoComplete={initialized ? 'current-password' : 'new-password'}
                      placeholder={initialized ? 'Password' : 'Minimum 4 characters'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value)
                        if (err) setErr('')
                      }}
                    />
                  </div>
                )}

                {step === 'confirm' && !initialized && (
                  <div>
                    <Label>Confirm password</Label>
                    <Input
                      key="confirm"
                      id="studio-password-confirm"
                      type="password"
                      autoFocus
                      autoComplete="new-password"
                      placeholder="Repeat password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value)
                        if (err) setErr('')
                      }}
                    />
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2">
                  {step !== 'username' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      onClick={goBack}
                      disabled={busy}
                    >
                      <ArrowLeft size={15} strokeWidth={1.75} />
                      Back
                    </Button>
                  )}
                  <Button
                    type="submit"
                    size="md"
                    className="flex-1"
                    disabled={
                      busy ||
                      (step === 'username' && !username.trim()) ||
                      (step === 'password' && !password) ||
                      (step === 'confirm' && !confirmPassword)
                    }
                  >
                    {busy
                      ? initialized
                        ? 'Signing in…'
                        : 'Creating account…'
                      : step === 'username'
                        ? 'Continue'
                        : step === 'password'
                          ? initialized
                            ? 'Sign in'
                            : 'Continue'
                          : 'Create account & continue'}
                    {!busy && <ArrowRight size={15} strokeWidth={1.75} />}
                  </Button>
                </div>

                {err && (
                  <div className="rounded-[6px] border border-[#b51c04]/30 bg-[#b51c04]/8 px-3.5 py-2.5 text-[13px] text-[#b51c04] dark:border-[#f87171]/35 dark:bg-[#f87171]/12 dark:text-[#f87171]">
                    {err}
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-[var(--color-hairline)] bg-[var(--color-paper)] px-6 py-6 text-[13px] text-[var(--color-graphite)] md:px-8">
        <div className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-[var(--color-obsidian)]">PWB Studio</span>
          <span className="font-mono text-[12px]">Postgres · PostgREST · GoTrue · Realtime · Storage</span>
        </div>
      </footer>
    </div>
  )
}
