import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { SiteNav } from '@/components/site-nav'
import { ComparisonTable } from '@/components/comparison-table'
import { LinkButton } from '@/components/ui'
import {
  SectionHead,
  FaqSection,
  ChooseGrid,
  LinkCard,
  CtaBand,
  MarketingFooter,
} from '@/components/marketing'
import { GitHubIcon } from '@/components/github-icon'
import {
  COMPETITORS,
  competitorFromVsSlug,
  altSlug,
  vsSlug,
} from '@/lib/comparisons'

export const dynamicParams = false

export function generateStaticParams() {
  return COMPETITORS.map((c) => ({ slug: vsSlug(c) }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const c = competitorFromVsSlug(slug)
  if (!c) return {}
  return {
    title: c.vsTitle,
    description: c.vsDescription,
    alternates: { canonical: `/compare/${slug}` },
    openGraph: {
      type: 'article',
      url: `/compare/${slug}`,
      title: c.vsTitle,
      description: c.vsDescription,
    },
    twitter: { card: 'summary_large_image', title: c.vsTitle, description: c.vsDescription },
  }
}

export default async function ComparePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const c = competitorFromVsSlug(slug)
  if (!c) notFound()

  const others = COMPETITORS.filter((x) => x.id !== c.id)

  return (
    <>
      <SiteNav />
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* hero */}
        <section className="py-12 sm:py-20">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-accent">
            Comparison
          </p>
          <h1 className="max-w-3xl text-balance text-3xl font-bold tracking-tight sm:text-5xl">
            pwb <span className="text-subtle">vs</span> {c.name}
          </h1>
          <p className="mt-4 max-w-2xl text-pretty text-base text-muted sm:mt-5 sm:text-lg">{c.vsIntro}</p>
          <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-8">
            <LinkButton href="/docs">Get started</LinkButton>
            <LinkButton variant="outline" href="https://github.com/pwb/pwb">
              <GitHubIcon /> Star on GitHub
            </LinkButton>
          </div>
        </section>

        {/* at a glance */}
        <section className="border-t border-border py-10 sm:py-14">
          <SectionHead title="At a glance" />
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="oai-card rounded-[2rem] p-6">
              <div className="font-mono text-xs font-medium uppercase tracking-wide text-[var(--color-primary-100)]">pwb</div>
              <p className="mt-3 leading-relaxed text-[var(--color-primary-100)]">{c.pwbInAWord}</p>
            </div>
            <div className="rounded-[2rem] border border-[var(--color-primary-12)] bg-[var(--color-background)] p-6">
              <div className="font-mono text-xs font-medium uppercase tracking-wide text-[var(--color-primary-60)]">{c.name}</div>
              <p className="mt-3 leading-relaxed text-[var(--color-primary-60)]">{c.otherInAWord}</p>
            </div>
          </div>
        </section>

        {/* full table */}
        <section className="border-t border-border py-10 sm:py-14">
          <SectionHead eyebrow="Feature by feature" title={`pwb vs ${c.name}, compared`} />
          <p className="mt-3 max-w-2xl text-muted">
            Colour is a hint, not a verdict: green marks a pwb strength, amber an area where it is
            still catching up. Footprint figures come from the{' '}
            <Link className="text-accent hover:text-accent-hover" href="/docs#benchmarks">
              reproducible benchmarks
            </Link>
            .
          </p>
          <div className="mt-8">
            <ComparisonTable rows={c.rows} competitorName={c.name} />
          </div>
        </section>

        {/* who should choose what */}
        <section className="border-t border-border py-10 sm:py-14">
          <SectionHead title="Which should you choose?" />
          <ChooseGrid
            otherLabel={`Choose ${c.name} if`}
            pwbPoints={c.choosePwb}
            otherPoints={c.chooseOther}
          />
        </section>

        {/* related */}
        <section className="border-t border-border py-10 sm:py-14">
          <SectionHead title="Keep exploring" />
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <LinkCard
              href={`/${altSlug(c)}`}
              icon={c.icon}
              title={`${c.name} alternative`}
              body={`Why pwb works as a ${c.name} alternative, and the migration path.`}
            />
            {others.map((o) => (
              <LinkCard
                key={o.id}
                href={`/compare/${vsSlug(o)}`}
                icon={o.icon}
                title={`pwb vs ${o.name}`}
                body={o.otherInAWord}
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
