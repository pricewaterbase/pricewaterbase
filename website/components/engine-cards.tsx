/* Card grid for the docs "Engines" section — OpenAI DESIGN.md flat 12px cards. */
import type { ReactNode } from 'react'

const ic = 'rounded-[4px] bg-[var(--color-primary-4)] px-1.5 py-0.5 font-mono text-[0.85em] text-[var(--color-primary-100)]'
const a = 'font-medium text-[var(--color-primary-100)] underline decoration-[var(--color-primary-44)] underline-offset-4 hover:decoration-[var(--color-primary-100)]'

const BADGE_TONE = {
  default: 'bg-[var(--color-primary-4)] text-[var(--color-primary-60)]',
  new: 'bg-[#e8f3fe] text-[#133463] dark:bg-[#133463] dark:text-[#e8f3fe]',
  preview: 'bg-[#def3e5] text-[#14361a] dark:bg-[#14361a] dark:text-[#def3e5]',
} as const

function EngineCard({
  name,
  badge,
  tone = 'default',
  tagline,
  facts,
}: {
  name: string
  badge: string
  tone?: keyof typeof BADGE_TONE
  tagline: ReactNode
  facts: { label: string; value: ReactNode }[]
}) {
  return (
    <div className="oai-card rounded-[2rem] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <code className="font-mono text-sm font-medium text-[var(--color-primary-100)] break-all">{name}</code>
        <span className={`rounded-[4px] px-2 py-0.5 text-[11px] font-medium ${BADGE_TONE[tone]}`}>{badge}</span>
      </div>
      <p className="mt-3 text-sm font-medium leading-snug text-[var(--color-primary-100)]">{tagline}</p>
      <dl className="mt-4 grid grid-cols-1 items-baseline gap-y-2 text-sm sm:grid-cols-[6rem_1fr] sm:gap-x-5 sm:gap-y-2.5">
        {facts.map((f) => (
          <div key={f.label} className="contents">
            <dt className="pt-1 font-mono text-[11px] font-medium uppercase tracking-wide text-[var(--color-primary-60)] sm:pt-0">{f.label}</dt>
            <dd className="min-w-0 break-words leading-relaxed text-[var(--color-primary-60)]">{f.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function EngineCards() {
  return (
    <div className="mt-6 space-y-4">
      <EngineCard
        name="native"
        badge="Default · macOS/Linux"
        tagline="Embedded Postgres 17 — real Postgres, PocketBase-class footprint"
        facts={[
          { label: 'Memory', value: '~59 MB at boot' },
          {
            label: 'Setup',
            value: (
              <>
                first run downloads ~12 MB binaries (cached in <code className={ic}>~/.cache/pwb</code>)
              </>
            ),
          },
          { label: 'Access', value: 'private unix socket, trust auth — never TCP' },
          { label: 'Platform', value: 'macOS / Linux on x64 / arm64' },
        ]}
      />

      <EngineCard
        name="wasm"
        badge="Default · Windows · Browser"
        tagline="PGlite — Postgres compiled to WebAssembly"
        facts={[
          { label: 'Setup', value: 'none — runs anywhere Node runs, including a browser tab' },
          { label: 'Memory', value: '~575–650 MB WASM heap (does not shrink under load)' },
          { label: 'Parity', value: 'identical bootstrap, migrations, RLS, and realtime CDC to native' },
        ]}
      />

      <EngineCard
        name="pgmem"
        badge="Preview · local-dev only"
        tone="preview"
        tagline={
          <>
            Ultralight pure-JS, in-memory — no WASM — via{' '}
            <a className={a} href="https://www.npmjs.com/package/@tinbase/pg-mem">
              @tinbase/pg-mem
            </a>
            , our{' '}
            <a className={a} href="https://github.com/oguimbal/pg-mem">
              pg-mem
            </a>{' '}
            fork
          </>
        }
        facts={[
          {
            label: 'Runs',
            value:
              'a full Supabase bootstrap + real migrations unchanged (PL/pgSQL, triggers, RLS DDL, correlated subqueries, MERGE, partitioning); REST, auth, edge functions, realtime, webhooks',
          },
          {
            label: 'Caveats',
            value: (
              <>
                <code className={ic}>LISTEN</code>/<code className={ic}>NOTIFY</code> are no-ops (CDC synthesized in
                JS); RLS created but <span className="font-medium text-[var(--color-primary-100)]">not enforced</span> (superuser); no cron / pgmq
              </>
            ),
          },
          { label: 'Use', value: 'local-dev / preview — never production' },
        ]}
      />

      <EngineCard
        name="--database-url"
        badge="New in 0.10"
        tone="new"
        tagline="Bring your own external Postgres — REST, Auth, and Storage run against a database you already run"
        facts={[
          {
            label: 'Connect',
            value: (
              <>
                <code className={ic}>pwb start --database-url postgres://…</code>, the{' '}
                <code className={ic}>DATABASE_URL</code> env, or <code className={ic}>createBackend(&#123; databaseUrl &#125;)</code>
              </>
            ),
          },
          { label: 'Auth', value: 'TCP with SCRAM-SHA-256 (or md5)' },
          { label: 'Shared', value: 'idempotent bootstrap; migrations/seed stay tracked — never assumes an empty or exclusive DB' },
          {
            label: 'Soon',
            value: (
              <>
                TLS / <code className={ic}>sslmode</code> (managed providers), realtime CDC without superuser, pooling
              </>
            ),
          },
        ]}
      />
    </div>
  )
}
