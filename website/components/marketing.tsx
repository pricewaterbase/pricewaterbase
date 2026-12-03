/**
 * Shared building blocks for the SEO landing pages (alternatives + comparisons).
 * Styled strictly with OpenAI — DESIGN.md (https://openai.com/) neutral tokens.
 */
import Link from 'next/link'
import { GitHubIcon } from '@/components/github-icon'
import { LinkButton } from '@/components/ui'
import { FeatureIcon } from '@/components/feature-icon'
import type { Faq } from '@/lib/comparisons'

/** Eyebrow + H2 section heading, matching OpenAI editorial rhythm. */
export function SectionHead({ eyebrow, title }: { eyebrow?: string; title: string }) {
  return (
    <>
      {eyebrow && (
        <p className="mb-2 font-mono text-[12px] font-medium text-[var(--color-primary-60)]">{eyebrow}</p>
      )}
      <h2 className="text-[clamp(27px,2.75vw,38px)] leading-[1.15] font-medium tracking-[-0.01em] text-[var(--color-primary-100)]">
        {title}
      </h2>
    </>
  )
}

/**
 * FAQ list that also emits FAQPage structured data so the questions are
 * eligible for rich results. Answers are plain text (no markup).
 */
export function FaqSection({ items }: { items: Faq[] }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  }
  return (
    <section className="border-t border-[var(--color-primary-12)] py-12 sm:py-16">
      <SectionHead title="Frequently asked questions" />
      <dl className="mt-8 space-y-6">
        {items.map((f) => (
          <div key={f.q} className="border-b border-[var(--color-primary-12)] pb-6 last:border-0">
            <dt className="font-medium text-[var(--color-primary-100)]">{f.q}</dt>
            <dd className="mt-2 leading-relaxed text-[var(--color-primary-60)]">{f.a}</dd>
          </div>
        ))}
      </dl>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </section>
  )
}

/** "Choose X if ..." two-column honest summary. */
export function ChooseGrid({
  pwbLabel = 'Choose pwb if',
  otherLabel,
  pwbPoints,
  otherPoints,
}: {
  pwbLabel?: string
  otherLabel: string
  pwbPoints: string[]
  otherPoints: string[]
}) {
  return (
    <div className="mt-8 grid gap-4 md:grid-cols-2">
      <div className="oai-card rounded-[2rem] p-6">
        <h3 className="font-medium text-[var(--color-primary-100)]">{pwbLabel}</h3>
        <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[var(--color-primary-100)]">
          {pwbPoints.map((p) => (
            <li key={p} className="flex gap-2.5">
              <span aria-hidden className="mt-0.5 shrink-0 font-medium text-[#3a843f] dark:text-[#53b559]">✓</span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-[2rem] border border-[var(--color-primary-12)] bg-[var(--color-background)] p-6">
        <h3 className="font-medium text-[var(--color-primary-100)]">{otherLabel}</h3>
        <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[var(--color-primary-60)]">
          {otherPoints.map((p) => (
            <li key={p} className="flex gap-2.5">
              <span aria-hidden className="mt-0.5 shrink-0 text-[var(--color-primary-44)]">→</span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** A card that links elsewhere (other comparisons, docs). */
export function LinkCard({
  href,
  icon,
  title,
  body,
}: {
  href: string
  icon: string
  title: string
  body: string
}) {
  return (
    <Link
      href={href}
      className="oai-card rounded-[2rem] group flex gap-4 p-5 transition-colors hover:bg-[var(--color-primary-4)] motion-reduce:transition-none"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-[8px] border border-[var(--color-primary-12)] bg-[var(--color-background)] text-[var(--color-primary-100)]">
        <FeatureIcon name={icon} className="size-4" />
      </span>
      <span className="min-w-0">
        <span className="block font-medium text-[var(--color-primary-100)] group-hover:underline underline-offset-4">{title}</span>
        <span className="mt-1 block text-sm leading-relaxed text-[var(--color-primary-60)]">{body}</span>
      </span>
    </Link>
  )
}

/** Bottom "get started" call to action, shared across landing pages. */
export function CtaBand() {
  return (
    <section className="oai-card rounded-[2rem] my-12 px-6 py-12 text-center sm:py-16">
      <h2 className="text-[clamp(27px,2.75vw,38px)] leading-[1.15] font-medium tracking-[-0.01em] text-[var(--color-primary-100)]">
        Try it in one command
      </h2>
      <p className="mx-auto mt-3 max-w-[650px] text-[var(--color-primary-60)]">
        No Docker, no sign-up. Point the supabase-js SDK you already know at a real Postgres backend
        running in a single process.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <LinkButton href="/docs">Get started</LinkButton>
        <LinkButton variant="outline" href="https://github.com/pwb/pwb">
          <GitHubIcon /> Star on GitHub
        </LinkButton>
      </div>
      <code className="mt-7 inline-block max-w-full overflow-x-auto rounded-[8px] border border-[var(--color-primary-12)] bg-[var(--color-background)] px-4 py-2 font-mono text-sm font-medium text-[var(--color-primary-100)]">
        npx pwb start
      </code>
    </section>
  )
}

/** Minimal hairline footer for the marketing pages. */
export function MarketingFooter() {
  return (
    <footer className="mt-16 border-t border-[var(--color-primary-12)] py-10 text-[var(--color-primary-60)]">
      <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-4 px-6 text-sm md:px-8">
        <span>
          Built by{' '}
          <a href="https://x.com/sanketsahu" className="font-medium text-[var(--color-primary-100)] hover:underline underline-offset-4">
            Sanket Sahu (@sanketsahu)
          </a>{' '}
          · MIT
        </span>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[var(--color-primary-60)]">
          <Link href="/" className="transition-colors hover:text-[var(--color-primary-100)]">Home</Link>
          <Link href="/docs" className="transition-colors hover:text-[var(--color-primary-100)]">Docs</Link>
          <Link href="/compare" className="transition-colors hover:text-[var(--color-primary-100)]">Compare</Link>
          <a href="https://github.com/pwb/pwb" className="transition-colors hover:text-[var(--color-primary-100)]">GitHub</a>
        </div>
      </div>
    </footer>
  )
}
