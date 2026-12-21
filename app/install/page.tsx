import PageHeader from '@/components/PageHeader'
import Link from 'next/link'
import InstallButton from '@/components/InstallButton'

export const metadata = {
  title: 'Add to Your Home Screen — Catholic Daily Hub',
  description:
    'How to add Catholic Daily Hub to the home screen of an iPhone, iPad or Android phone, so it opens like an app.',
}

function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="mt-4 list-decimal space-y-3 pl-6 marker:font-semibold marker:text-muted">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ol>
  )
}

export default function InstallPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader eyebrow="Tools" title="Add to your home screen">
        <p>
          Catholic Daily Hub can sit on your home screen like an app: one tap opens today’s
          readings, saint and prayers, full screen, without the browser’s address bar. There is
          nothing to download from an app store, and no account.
        </p>
      </PageHeader>

      <div className="flex justify-start">
        <InstallButton />
      </div>

      <section className="card p-5 sm:p-7" aria-labelledby="ios">
        <h2 id="ios" className="text-2xl font-semibold">
          iPhone and iPad
        </h2>
        <Steps
          items={[
            <>
              Open this site in <strong>Safari</strong>.
            </>,
            <>
              Tap the <strong>Share</strong> button (a square with an arrow pointing up): at the
              bottom of the screen on an iPhone, at the top on an iPad.
            </>,
            <>
              Scroll down the list and tap <strong>Add to Home Screen</strong>. If you don’t see it,
              tap <strong>Edit Actions</strong> at the bottom and add it.
            </>,
            <>
              Keep the name or change it, then tap <strong>Add</strong>.
            </>,
          ]}
        />
        <p className="mt-3 text-sm text-soft">
          On iOS 16.4 and later you can also do this from Chrome, Edge or Firefox: tap their Share
          button, then <strong>Add to Home Screen</strong>.
        </p>
      </section>

      <section className="card p-5 sm:p-7" aria-labelledby="android">
        <h2 id="android" className="text-2xl font-semibold">
          Android
        </h2>
        <Steps
          items={[
            <>
              Open this site in <strong>Chrome</strong>.
            </>,
            <>Tap the menu button (three dots, top right).</>,
            <>
              Tap <strong>Add to Home screen</strong> (on some phones it says{' '}
              <strong>Install app</strong>), then <strong>Install</strong> or <strong>Add</strong>.
            </>,
            <>Confirm, and the icon appears on your home screen and in your app list.</>,
          ]}
        />
        <p className="mt-3 text-sm text-soft">
          In <strong>Samsung Internet</strong>, tap the menu button (three lines, bottom right),
          then <strong>Add page to</strong> → <strong>Home screen</strong>. Firefox: menu →{' '}
          <strong>Install</strong>.
        </p>
      </section>

      <section className="card p-5 sm:p-7" aria-labelledby="offline">
        <h2 id="offline" className="text-2xl font-semibold">
          Good to know
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-6">
          <li>
            Pages you have opened stay available without a connection; new days need the internet.
          </li>
          <li>
            Your saved settings (your parish, quiz results, Learn choices) stay on your device.
          </li>
          <li>To remove it, press and hold the icon and choose Remove or Uninstall.</li>
        </ul>
        <p className="mt-3 text-sm">
          <Link href="/" className="text-link underline hover:no-underline">
            Back to today
          </Link>
        </p>
      </section>
    </div>
  )
}
