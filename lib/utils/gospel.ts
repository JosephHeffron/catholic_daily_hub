import questions from '@/data/gospelQuestions.json'
import { pickForDate } from './daily'
import type { MassReadings, ReadingRef } from '../types'

// "Pray with today's Gospel" on the readings card: the reference and a link to the text at
// USCCB (never the text itself), our reflection, and one question of our own to ponder.

const BY_SEASON = questions as unknown as Record<string, string[]>

/** Our question for the day, chosen by season and rotated daily. */
export function gospelQuestionFor(date: Date, season: string): string {
  return pickForDate(BY_SEASON[season] ?? BY_SEASON['Ordinary Time'], date)
}

/**
 * The Gospel of the Mass, if the readings have one. It is the last Gospel listed: on Palm
 * Sunday the Gospel of the procession with palms comes first. An "or" option is skipped.
 */
export function gospelRef(readings: MassReadings): ReadingRef | undefined {
  return readings.refs.filter(r => r.kind === 'gospel' && !r.alternative).at(-1)
}
