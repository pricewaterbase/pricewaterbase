import Image from 'next/image'
import Link from 'next/link'
import { GitHubIcon } from '@/components/github-icon'
import { MobileNav } from '@/components/mobile-nav'
import { ThemeToggle } from '@/components/theme-toggle'

// injected at build time from the root package.json (see next.config.ts)
const VERSION = `v${process.env.NEXT_PUBLIC_PWB_VERSION ?? '0.0.0'}`

export function SiteNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-primary-12)] bg-[var(--color-background)]/90 backdrop-blur-md">
      <nav className="relative mx-auto flex h-14 max-w-[1120px] items-center justify-between gap-2 px-6 md:px-8">
        <div className="flex min-w-0 shrink items-center gap-2.5">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 text-[15px] font-medium tracking-[-0.01em] text-[var(--color-primary-100)] whitespace-nowrap"
          >
            <Image src="/logo.svg" alt="" width={22} height={22} />
            pwb
          </Link>
          <span className="hidden items-center rounded-[4px] bg-[var(--color-primary-4)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--color-primary-60)] sm:inline-flex">
            {VERSION}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-[14px]">
          <div className="hidden items-center gap-1 md:flex">
            <Link
              href="/docs"
              className="rounded-[2.5rem] px-3 py-1.5 font-medium text-[var(--color-primary-60)] transition-colors hover:bg-[var(--color-primary-4)] hover:text-[var(--color-primary-100)] whitespace-nowrap shrink-0 motion-reduce:transition-none"
            >
              Docs
            </Link>
            <Link
              href="/studio"
              className="rounded-[2.5rem] px-3 py-1.5 font-medium text-[var(--color-primary-60)] transition-colors hover:bg-[var(--color-primary-4)] hover:text-[var(--color-primary-100)] whitespace-nowrap shrink-0 motion-reduce:transition-none"
            >
              Studio
            </Link>
            <Link
              href="/browser"
              className="rounded-[2.5rem] px-3 py-1.5 font-medium text-[var(--color-primary-60)] transition-colors hover:bg-[var(--color-primary-4)] hover:text-[var(--color-primary-100)] whitespace-nowrap shrink-0 motion-reduce:transition-none"
            >
              Browser
            </Link>
            <Link
              href="/compare"
              className="rounded-[2.5rem] px-3 py-1.5 font-medium text-[var(--color-primary-60)] transition-colors hover:bg-[var(--color-primary-4)] hover:text-[var(--color-primary-100)] whitespace-nowrap shrink-0 motion-reduce:transition-none"
            >
              Compare
            </Link>
            <Link
              href="/#benchmarks"
              className="rounded-[2.5rem] px-3 py-1.5 font-medium text-[var(--color-primary-60)] transition-colors hover:bg-[var(--color-primary-4)] hover:text-[var(--color-primary-100)] whitespace-nowrap shrink-0 motion-reduce:transition-none"
            >
              Benchmarks
            </Link>
            <div className="mx-1">
              <ThemeToggle />
            </div>
            <a
              href="https://github.com/pwb/pwb"
              aria-label="GitHub"
              className="flex h-8 items-center gap-1.5 rounded-[2.5rem] bg-[var(--color-primary-100)] px-4 text-[13px] font-medium text-[var(--color-background)] transition-opacity hover:opacity-85 whitespace-nowrap shrink-0 motion-reduce:transition-none"
            >
              <GitHubIcon /> <span>GitHub</span>
            </a>
          </div>
          <div className="flex items-center gap-1.5 md:hidden">
            <ThemeToggle />
            <MobileNav version={VERSION} />
          </div>
        </div>
      </nav>
    </header>
  )
}
