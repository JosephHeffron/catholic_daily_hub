import './globals.css'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { SerwistProvider } from '@serwist/turbopack/react'
import { Cormorant_Garamond, Inter } from 'next/font/google'
import Link from 'next/link'
import CorrectionLink from '@/components/CorrectionLink'
import CountVisit from '@/components/CountVisit'
import SiteNav from '@/components/SiteNav'
import { liturgicalDayOffline } from '@/lib/utils/liturgicalDay'
import { todayInZone } from '@/lib/utils/date'
import { THEME_COLOR, themeCss } from '@/lib/theme'
import { HIDE_SCRIPT, hideCss } from '@/lib/layout/cards'
import { THEME_SCRIPT } from '@/lib/layout/themeChoice'
import { features } from '@/lib/config/features'
import { FOOTER } from '@/lib/layout/nav'
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from '@/lib/config/site'

// Self-hosted by next/font at build time, so the CSP's font-src 'self' covers them. Cormorant
// Garamond is the editorial serif (headings, prayers, Latin); Inter is the text face.
const serif = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
})
const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' })

const THEME_CSS = themeCss() + hideCss()

// The header band shows today's colour, so even otherwise static pages are rebuilt hourly.
export const revalidate = 3600

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  appleWebApp: { capable: true, title: 'Daily Hub', statusBarStyle: 'default' },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: '/',
  },
  twitter: { card: 'summary_large_image' },
  ...(features.ui.rssExport
    ? { alternates: { types: { 'application/rss+xml': [{ url: '/feed.xml', title: SITE_NAME }] } } }
    : {}),
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLOR.light },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLOR.dark },
  ],
}

export default function RootLayout({ children }: { children: ReactNode }) {
  // The header follows today's liturgical colour; a day page sets its own on its cards.
  const today = liturgicalDayOffline(todayInZone())
  return (
    // suppressHydrationWarning: the scripts set data-hide and data-theme on <html> before React
    // hydrates.
    <html
      lang="en"
      className={`${serif.variable} ${sans.variable}`}
      data-lit={today.color}
      suppressHydrationWarning
    >
      <head>
        <style>{THEME_CSS}</style>
        {/* A chosen theme (lib/layout/themeChoice.ts) and hidden cards (lib/layout/cards.ts),
            applied before paint. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + HIDE_SCRIPT }} />
      </head>
      <body className="bg-page text-fg antialiased">
        {/* The service worker is production-only, so the dev server always serves fresh code. */}
        <SerwistProvider swUrl="/serwist/sw.js" disable={process.env.NODE_ENV !== 'production'}>
          <CountVisit />
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 rounded bg-surface px-3 py-2 text-fg shadow"
          >
            Skip to content
          </a>
          {/* Today's liturgical colour, as a thin band above everything. */}
          <div className="h-1 bg-lit print:hidden" aria-hidden="true" />
          <header className="sticky top-0 z-40 border-b border-line bg-page print:hidden">
            <div className="relative mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-6 sm:px-6">
              <Link href="/" className="group flex items-baseline gap-2">
                <span className="font-serif text-2xl font-semibold leading-none tracking-tight text-fg sm:text-[1.7rem]">
                  Catholic Daily Hub
                </span>
              </Link>
              <SiteNav />
            </div>
          </header>
          <main id="main" className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 md:pt-10">
            {children}
          </main>
          <footer className="bg-night text-night-fg print:hidden">
            <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
              <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.4fr_repeat(4,1fr)] md:gap-10">
                <div className="col-span-2 md:col-span-1">
                  <p className="font-serif text-2xl font-semibold">{SITE_NAME}</p>
                  <p className="mt-2 max-w-xs text-sm text-night-soft">
                    Pray, learn, and live the liturgical day.
                  </p>
                  <span className="mt-5 block h-px w-12 bg-night-gold" aria-hidden="true" />
                </div>
                {FOOTER.map((col) => (
                  <nav key={col.label} aria-label={col.label}>
                    <p className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-night-gold">
                      {col.label}
                    </p>
                    <ul className="mt-3 space-y-2 text-sm">
                      {col.items.map((l) => (
                        <li key={l.href}>
                          <Link
                            href={l.href}
                            className="text-night-soft underline-offset-4 hover:text-night-fg hover:underline"
                          >
                            {l.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </nav>
                ))}
              </div>
              <CorrectionLink />
              <p className="mt-6 border-t border-white/10 pt-6 text-xs text-night-soft">
                &copy; {new Date().getFullYear()} {SITE_NAME}. Scripture from the Douay–Rheims Bible
                (public domain). Readings are linked, never copied.
              </p>
            </div>
          </footer>
        </SerwistProvider>
      </body>
    </html>
  )
}
