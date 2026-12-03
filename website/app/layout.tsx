import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const sans = Inter({ variable: '--font-inter', subsets: ['latin'], weight: ['300', '400', '500', '600', '700'] })

const SITE_URL = 'https://pwb.dev'
const TITLE = 'pwb — the Supabase-compatible backend that fits in a tin'
const DESCRIPTION =
  'Local Supabase dev without Docker — one process, real Postgres with Row Level Security, Auth, Storage, and Realtime, and it even runs in the browser. The official supabase-js SDK works unchanged.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: '%s · pwb' },
  description: DESCRIPTION,
  keywords: [
    'supabase alternative',
    'supabase local',
    'pocketbase alternative',
    'postgres backend',
    'pglite',
    'supabase-js',
    'self-hosted backend',
    'baas',
    'single binary backend',
  ],
  authors: [{ name: 'Sanket Sahu', url: 'https://x.com/sanketsahu' }],
  creator: 'Sanket Sahu',
  alternates: { canonical: '/' },
  icons: [{ rel: 'icon', url: '/logo.svg', type: 'image/svg+xml' }],
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'pwb',
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    creator: '@sanketsahu',
  },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
}

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('pwb_openai_theme');var dark=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var el=document.documentElement;if(dark){el.classList.add('dark');el.setAttribute('data-theme','dark');}else{el.classList.remove('dark');el.setAttribute('data-theme','light');}}catch(e){}})();`

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'SoftwareApplication',
      name: 'pwb',
      description: DESCRIPTION,
      url: SITE_URL,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'macOS, Linux',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      license: 'https://opensource.org/licenses/MIT',
      author: {
        '@type': 'Person',
        name: 'Sanket Sahu',
        url: 'https://x.com/sanketsahu',
        sameAs: ['https://github.com/sanketsahu', 'https://x.com/sanketsahu'],
      },
      downloadUrl: 'https://github.com/pwb/pwb/releases',
      softwareVersion: '0.1.0',
      releaseNotes: 'https://github.com/pwb/pwb/releases',
    },
    {
      '@type': 'SoftwareSourceCode',
      name: 'pwb',
      codeRepository: 'https://github.com/pwb/pwb',
      programmingLanguage: 'TypeScript',
      runtimePlatform: 'Node.js',
      license: 'https://opensource.org/licenses/MIT',
    },
    {
      '@type': 'WebSite',
      name: 'pwb',
      url: SITE_URL,
    },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className={`${sans.variable} bg-[var(--color-background)] font-sans text-[var(--color-primary-100)] antialiased`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
        {children}
      </body>
    </html>
  )
}
