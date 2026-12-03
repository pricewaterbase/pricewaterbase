'use client'

import { useState } from 'react'
import Link from 'next/link'
import { GitHubIcon } from '@/components/github-icon'

const NAV_LINKS = [
  { href: '/docs', label: 'Docs' },
  { href: '/studio', label: 'Studio' },
  { href: '/browser', label: 'Browser' },
  { href: '/compare', label: 'Compare' },
  { href: '/#benchmarks', label: 'Benchmarks' },
] as const

export function MobileNav({ version }: { version: string }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="mobile-nav-menu"
        aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        className="flex size-10 items-center justify-center rounded-md text-fg transition-colors hover:bg-surface-2 md:hidden"
      >
        {open ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        ) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        )}
      </button>

      {open && (
        <div
          id="mobile-nav-menu"
          className="absolute inset-x-0 top-full z-40 border-b border-border bg-bg/95 px-4 pb-4 pt-2 shadow-xl backdrop-blur md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-fg hover:bg-surface-2"
              >
                {item.label}
              </Link>
            ))}
            <a
              href="https://github.com/pwb/pwb"
              onClick={() => setOpen(false)}
              className="flex min-h-[44px] items-center gap-2 rounded-md px-3 text-sm font-medium text-fg hover:bg-surface-2"
            >
              <GitHubIcon />
              <span>GitHub</span>
            </a>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-border px-3 pt-3 text-xs text-subtle sm:hidden">
            <span>{version}</span>
            <span className="font-semibold uppercase tracking-wide text-warn">alpha</span>
          </div>
        </div>
      )}
    </>
  )
}
