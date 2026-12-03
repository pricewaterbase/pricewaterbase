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
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
        >
          <defs>
            <clipPath id="login-bg-clip-left-half">
              <rect x="0" y="0" width="796" height="900" />
            </clipPath>
            <clipPath id="login-bg-clip-right-half">
              <rect x="796" y="0" width="804" height="900" />
            </clipPath>
            <clipPath id="login-bg-clip-orange">
              <rect x="-200" y="0" width="546" height="900" />
            </clipPath>
            <clipPath id="login-bg-clip-pink">
              <rect x="346" y="0" width="600" height="900" />
            </clipPath>

            <g id="login-bg-pattern">
              <g fill="#FDB813">
                <polygon points="470,-170 544,-170 219,155 145,155" />
                <polygon points="470,-26 544,-26 219,299 145,299" />
                <polygon points="470,118 544,118 219,443 145,443" />
                <polygon points="470,262 544,262 219,587 145,587" />
                <polygon points="470,406 544,406 219,731 145,731" />
                <polygon points="470,550 544,550 219,875 145,875" />
                <polygon points="470,694 544,694 219,1019 145,1019" />
                <polygon points="470,838 544,838 219,1163 145,1163" />
              </g>

              <g fill="#EA8C24" clipPath="url(#login-bg-clip-orange)">
                <polygon points="85,0 157,0 -743,900 -815,900" />
                <polygon points="229,0 301,0 -599,900 -671,900" />
                <polygon points="373,0 445,0 -455,900 -527,900" />
                <polygon points="517,0 589,0 -311,900 -383,900" />
                <polygon points="661,0 733,0 -167,900 -239,900" />
                <polygon points="805,0 877,0 -23,900 -95,900" />
                <polygon points="949,0 1021,0 121,900 49,900" />
                <polygon points="1093,0 1165,0 265,900 193,900" />
                <polygon points="1237,0 1309,0 409,900 337,900" />
              </g>

              <g fill="#DC526C" clipPath="url(#login-bg-clip-pink)">
                <polygon points="373,0 445,0 -455,900 -527,900" />
                <polygon points="517,0 589,0 -311,900 -383,900" />
                <polygon points="661,0 733,0 -167,900 -239,900" />
                <polygon points="805,0 877,0 -23,900 -95,900" />
                <polygon points="949,0 1021,0 121,900 49,900" />
                <polygon points="1093,0 1165,0 265,900 193,900" />
                <polygon points="1237,0 1309,0 409,900 337,900" />
              </g>
            </g>
          </defs>

          <rect width="1600" height="900" fill="#FFFFFF" />

          <g clipPath="url(#login-bg-clip-left-half)">
            <use href="#login-bg-pattern" />
          </g>

          <g clipPath="url(#login-bg-clip-right-half)">
            <use href="#login-bg-pattern" transform="translate(896, 0)" />
          </g>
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
          <div className="pwb-ribbon" aria-hidden="true" />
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
