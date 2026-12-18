import data from '@/data/sundayChildren.json'
import { pickForDate } from './daily'

// Unit 103: Sunday prep for families (/sunday). Our own question for children and a family
// activity, by season, one of each per Sunday. Consecutive Sundays are 7 days apart, so a
// list of 8 steps back one item a week and shows every item in turn.

type BySeason = Record<string, string[]>
const CHILDREN = data.children as BySeason
const ACTIVITIES = data.activities as BySeason

const forSeason = (lists: BySeason, season: string) => lists[season] ?? lists['Ordinary Time']

/** Our question for children on the Sunday's Gospel. */
export function childQuestionFor(date: Date, season: string): string {
  return pickForDate(forSeason(CHILDREN, season), date)
}

/** Something for the family to do together in the week. */
export function familyActivityFor(date: Date, season: string): string {
  return pickForDate(forSeason(ACTIVITIES, season), date)
}

/** "/sunday/2026/12/20" */
export function sundayPath(isoDate: string): string {
  return `/sunday/${isoDate.replaceAll('-', '/')}`
}
