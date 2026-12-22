import { bibleHref } from '@/lib/bible/cite'
import { quizBooks } from '@/lib/quiz/bank'
import type { ChecklistDay } from '@/components/PlanChecklist'
import { prayerById } from './prayers'
import type { PlanDay } from './plans'

// Server only (it reads the quiz bank): turns plan days into what PlanChecklist shows.

const DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
export const dateLabel = (d: Date) =>
  DATE.format(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())))

/** The day's passage, prayer and quiz: the quiz on the passage's book when it has one, else the daily quiz. */
export function checklistDay({ day, date, entry }: PlanDay, note?: string): ChecklistDay {
  const link = bibleHref(entry.read)
  const book = link ? quizBooks().find((b) => b.slug === link.book.slug) : undefined
  const prayer = prayerById(entry.prayer)
  return {
    day,
    dateLabel: dateLabel(date),
    read: entry.read,
    readHref: link?.href ?? null,
    prayer: prayer && { title: prayer.title, text: prayer.text },
    line: entry.line,
    quiz: book
      ? { href: `/learn?book=${book.slug}`, label: `A quiz on ${book.name}` }
      : { href: '/quiz', label: 'Today’s quiz' },
    ...(entry.more ? { more: entry.more } : {}),
    ...(note ? { note } : {}),
  }
}
