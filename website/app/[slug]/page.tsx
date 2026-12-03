import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { SiteNav } from '@/components/site-nav'
import { Code } from '@/components/code'
import { FeatureIcon } from '@/components/feature-icon'
import { ComparisonTable } from '@/components/comparison-table'
import { Badge, LinkButton } from '@/components/ui'
import {
  SectionHead,
  FaqSection,
  ChooseGrid,
  LinkCard,
  CtaBand,
  MarketingFooter,
} from '@/components/marketing'
import {
  COMPETITORS,
  competitorFromAltSlug,
  altSlug,
  vsSlug,
} from '@/lib/comparisons'

export const dynamicParams = false

export function generateStaticParams() {
  return COMPETITORS.map((c) => ({ slug: altSlug(c) }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const c = competitorFromAltSlug(slug)
  if (!c) return {}
  return {
    title: c.altTitle,
    description: c.altDescription,
    alternates: { canonical: `/${slug}` },
    openGraph: {
      type: 'article',
      url: `/${slug}`,
      title: c.altTitle,
      description: c.altDescription,
    },
    twitter: { card: 'summary_large_image', title: c.altTitle, description: c.altDescription },
  }
}

const SNIPPET = `import { createClient } from '@supabase/supabase-js'

// pwb speaks the same wire protocol, so the official SDK is unchanged
const supabase = createClient('http://127.0.0.1:54321', ANON_KEY)

await supabase.auth.signUp({ email, password })
await supabase.from('todos').insert({ title: 'hello' })
const { data } = await supabase.from('todos').select('*').eq('done', false)`

export default async function AlternativePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const c = competitorFromAltSlug(slug)
  if (!c) notFound()

  const others = COMPETITORS.filter((x) => x.id !== c.id)

  return (
    <>
      <SiteNav />
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* hero */}
        <section className="flex flex-col items-center py-12 text-center sm:py-24">
          <Image src="/logo.svg" alt="pwb logo" width={72} height={72} className="size-16 sm:size-[72px]" priority />
          <Badge className="mt-6 max-w-full text-center leading-snug sm:mt-8">
            {c.altEyebrow + ' · Open source (MIT)'}
          </Badge>
          <h1 className="mt-5 max-w-3xl text-balance text-3xl font-bold tracking-tight sm:mt-6 sm:text-5xl">
            {c.headingLead}
            <span className="text-accent">{c.name}</span>
            {c.headingTail}
          </h1>
          <p className="mt-4 max-w-2xl text-pretty text-base text-muted sm:mt-6 sm:text-lg">{c.altIntro}</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3 sm:mt-9">
            <LinkButton href="/docs">Get started</LinkButton>
            <LinkButton variant="outline" href={`/compare/${vsSlug(c)}`}>
              pwb vs {c.name} →
            </LinkButton>
          </div>
          <code className="mt-7 max-w-full overflow-x-auto rounded-lg border border-border bg-surface-2 px-3.5 py-2 font-mono text-sm text-accent sm:mt-8 sm:px-4 sm:py-2.5">
            npx pwb start
          </code>
        </section>

        {/* positioning */}
        <section className="border-t border-border py-12 sm:py-16">
          <SectionHead eyebrow="The honest version" title={`Is pwb a ${c.name} alternative?`} />
          <div className="mt-6 max-w-3xl space-y-4">
            <p className="leading-relaxed text-muted">{c.whatItIs}</p>
            {c.positioning.map((para, i) => (
              <p key={i} className="leading-relaxed text-muted">
                {para}
              </p>
            ))}
          </div>
        </section>

        {/* reasons */}
        <section className="border-t border-border py-12 sm:py-16">
          <SectionHead eyebrow="Why switch" title={`Why teams pick pwb over ${c.name}`} />
          <div className="mt-8 grid gap-4 sm:mt-10 sm:grid-cols-2">
            {c.reasons.map((r) => (
              <div
                key={r.title}
                className="oai-card rounded-[2rem] p-6"
              >
                <span className="flex size-9 items-center justify-center rounded-[8px] border border-[var(--color-primary-12)] bg-[var(--color-background)] text-[var(--color-primary-100)]">
                  <FeatureIcon name={r.icon} className="size-4" />
                </span>
                <h3 className="mt-4 font-medium text-[var(--color-primary-100)]">{r.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-primary-60)]">{r.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* comparison table */}
        <section className="border-t border-border py-12 sm:py-16">
          <SectionHead eyebrow="Side by side" title={`pwb vs ${c.name}`} />
          <p className="mt-3 max-w-2xl text-muted">
            The short version. For the full breakdown and when {c.name} is the better call, see the{' '}
            <Link className="text-accent hover:text-accent-hover" href={`/compare/${vsSlug(c)}`}>
              complete pwb vs {c.name} comparison
            </Link>
            .
          </p>
          <div className="mt-8">
            <ComparisonTable rows={c.rows} competitorName={c.name} />
          </div>
        </section>

        {/* honest tradeoffs */}
        <section className="border-t border-border py-12 sm:py-16">
          <SectionHead title="Pick the right tool" />
          <ChooseGrid
            otherLabel={`Stick with ${c.name} if`}
            pwbPoints={c.choosePwb}
            otherPoints={c.chooseOther}
          />
        </section>

        {/* getting started */}
        <section className="border-t border-border py-12 sm:py-16">
          <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
            <div>
              <SectionHead eyebrow="Getting started" title="Keep the SDK you already know" />
              <p className="mt-4 text-muted">
                pwb implements the PostgREST query grammar, GoTrue auth, the Storage API, and the
                Realtime protocol, verified by running the official supabase-js against it. Point the
                client at pwb and your code runs.
              </p>
              <Link
                href="/docs"
                className="mt-6 inline-block text-sm font-semibold text-accent hover:text-accent-hover"
              >
                Read the docs →
              </Link>
            </div>
            <Code code={SNIPPET} lang="ts" />
          </div>
        </section>

        {/* related */}
        <section className="border-t border-border py-12 sm:py-16">
          <SectionHead title="Compare with other backends" />
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <LinkCard
              href={`/compare/${vsSlug(c)}`}
              icon={c.icon}
              title={`pwb vs ${c.name}`}
              body={`The full, feature-by-feature comparison with ${c.name}.`}
            />
            {others.map((o) => (
              <LinkCard
                key={o.id}
                href={`/${altSlug(o)}`}
                icon={o.icon}
                title={`${o.name} alternative`}
                body={o.altEyebrow}
              />
            ))}
          </div>
        </section>

        <FaqSection items={c.faqs} />
        <CtaBand />
      </main>
      <MarketingFooter />
    </>
  )
}
