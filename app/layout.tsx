import './globals.css'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { SerwistProvider } from '@serwist/turbopack/react'
import SiteNav from '@/components/SiteNav'
import { features } from '@/lib/config/features'
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from '@/lib/config/site'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  appleWebApp: { capable: true, title: 'Daily Hub', statusBarStyle: 'black-translucent' },
  openGraph: { type: 'website', siteName: SITE_NAME, title: SITE_NAME, description: SITE_DESCRIPTION, url: '/' },
  twitter: { card: 'summary_large_image' },
  ...(features.ui.rssExport ? { alternates: { types: { 'application/rss+xml': [{ url: '/feed.xml', title: SITE_NAME }] } } } : {}),
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0a0a0a',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-neutral-950 text-neutral-100 antialiased">
        {/* The service worker is production-only, so the dev server always serves fresh code. */}
        <SerwistProvider swUrl="/serwist/sw.js" disable={process.env.NODE_ENV !== 'production'}>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 bg-neutral-800 px-3 py-2 rounded">
            Skip to content
          </a>
          <div className="mx-auto max-w-7xl px-4 py-6">
            <header className="mb-6">
              <h1 className="text-3xl md:text-4xl font-semibold">{SITE_NAME}</h1>
              <p className="text-sm text-neutral-400">Pray, learn, and live the liturgical day.</p>
              <SiteNav />
            </header>
            <main id="main">{children}</main>
            <footer className="mt-16 text-sm text-neutral-400">
              <p>&copy; {new Date().getFullYear()} {SITE_NAME}</p>
            </footer>
          </div>
        </SerwistProvider>
      </body>
    </html>
  )
}
