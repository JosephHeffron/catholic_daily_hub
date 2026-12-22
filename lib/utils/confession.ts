import data from '@/data/confession.json'
import { prayerById } from './prayers'
import type { Prayer } from '@/lib/types'

// Unit 20: the /confession guide. All text is in data/confession.json (our own, see its _note).

export type Commandment = { number: number; text: string; questions: string[] }
export type ConfessionStep = { title: string; text: string; say?: string; prayer?: Prayer }

export const CONFESSION_INTRO: string = data.intro
export const COMMANDMENTS: Commandment[] = data.commandments
export const PRECEPTS: { title: string; questions: string[] } = data.precepts

/** The steps of the rite, with any prayer they name looked up in data/prayers.json. */
export const CONFESSION_STEPS: ConfessionStep[] = data.steps.map(
  ({ prayer, ...s }: { title: string; text: string; say?: string; prayer?: string }) => {
    if (!prayer) return s
    const p = prayerById(prayer)
    if (!p) throw new Error(`confession step names an unknown prayer: ${prayer}`)
    return { ...s, prayer: p }
  },
)
