import Link from 'next/link'

export const metadata = { title: 'Offline — Catholic Daily Hub' }

/** Shown by the service worker when a page is requested offline and was never cached. */
export default function OfflinePage() {
  return (
    <section className="card p-6 space-y-3 max-w-xl">
      <h1 className="page-title">You’re offline</h1>
      <p className="text-soft">
        This page hasn’t been saved on this device yet. Pages you’ve opened before are still
        available, and today’s content will load again as soon as you’re back online.
      </p>
      <p className="text-soft">
        In the meantime, the Rosary, the Angelus and the prayers you know by heart need no
        connection.
      </p>
      <Link className="inline-block text-link hover:underline" href="/">
        Try the home page
      </Link>
    </section>
  )
}
