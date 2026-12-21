import LatinSearch from '@/components/LatinSearch'
import PageHeader from '@/components/PageHeader'
import { LATIN_KINDS, LATIN_TEXTS, latinSearchText } from '@/lib/utils/latin'

export const metadata = {
  title: 'Learn Latin: prayers and hymns — Catholic Daily Hub',
  description: 'Catholic prayers, Mass parts and hymns in Latin, with the English side by side.',
}

export default function LatinPage() {
  const items = LATIN_TEXTS.map((t) => ({
    slug: t.slug,
    title: t.title,
    english: t.english,
    season: t.season,
    kind: t.kind,
    search: latinSearchText(t),
  }))
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Learn" title="Learn Latin">
        <p>
          The Church’s prayers and hymns in Latin, with the English beside each verse. Open one to
          read along, then hide the English to test yourself.
        </p>
      </PageHeader>
      <LatinSearch groups={LATIN_KINDS} items={items} />
    </div>
  )
}
