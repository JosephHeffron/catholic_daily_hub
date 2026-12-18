import './globals.css'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { SerwistProvider } from '@serwist/turbopack/react'
import { EB_Garamond } from 'next/font/google'
import Link from 'next/link'
import SiteNav from '@/components/SiteNav'
import { liturgicalDayOffline } from '@/lib/utils/liturgicalDay'
import { todayInZone } from '@/lib/utils/date'
import { THEME_COLOR, themeCss } from '@/lib/theme'
import { HIDE_SCRIPT, hideCss } from '@/lib/layout/cards'
import { features } from '@/lib/config/features'
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from '@/lib/config/site'

// Self-hosted by next/font at build time, so the CSP's font-src 'self' covers it.
const serif = EB_Garamond({ subsets: ['latin'], variable: '--font-serif', display: 'swap' })

const THEME_CSS = themeCss() + hideCss()

// The header band shows today's colour, so even otherwise static pages are rebuilt hourly.
export const revalidate = 3600

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  appleWebApp: { capable: true, title: 'Daily Hub', statusBarStyle: 'default' },
  openGraph: { type: 'website', siteName: SITE_NAME, title: SITE_NAME, description: SITE_DESCRIPTION, url: '/' },
  twitter: { card: 'summary_large_image' },
  ...(features.ui.rssExport ? { alternates: { types: { 'application/rss+xml': [{ url: '/feed.xml', title: SITE_NAME }] } } } : {}),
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
    // suppressHydrationWarning: HIDE_SCRIPT sets data-hide on <html> before React hydrates.
    <html lang="en" className={serif.variable} data-lit={today.color} suppressHydrationWarning>
      <head>
        <style>{THEME_CSS}</style>
        {/* Hidden cards (lib/layout/cards.ts), applied before paint. */}
        <script dangerouslySetInnerHTML={{ __html: HIDE_SCRIPT }} />
      </head>
      <body className="bg-page text-fg antialiased">
        {/* The service worker is production-only, so the dev server always serves fresh code. */}
        <SerwistProvider swUrl="/serwist/sw.js" disable={process.env.NODE_ENV !== 'production'}>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 bg-inset px-3 py-2 rounded">
            Skip to content
          </a>
          <div className="h-2 bg-lit print:hidden" aria-hidden="true" />
          <div className="mx-auto max-w-7xl px-4 py-6">
            <header className="mb-6 print:hidden">
              <h1 className="text-3xl md:text-4xl font-semibold">{SITE_NAME}</h1>
              <p className="text-sm text-muted">Pray, learn, and live the liturgical day.</p>
              <SiteNav />
            </header>
            <main id="main">{children}</main>
            <footer className="mt-16 text-sm text-muted print:hidden">
              <p>
                &copy; {new Date().getFullYear()} {SITE_NAME} ·{' '}
                <Link href="/install" className="underline underline-offset-4 hover:no-underline">
                  Add to your home screen
                </Link>{' '}
                ·{' '}
                <Link href="/about" className="underline underline-offset-4 hover:no-underline">
                  About
                </Link>{' '}
                ·{' '}
                <Link href="/plans" className="underline underline-offset-4 hover:no-underline">
                  Seasonal plans
                </Link>{' '}
                ·{' '}
                <Link href="/embed" className="underline underline-offset-4 hover:no-underline">
                  For parishes
                </Link>
              </p>
            </footer>
          </div>
        </SerwistProvider>
      </body>
    </html>
  )
}
