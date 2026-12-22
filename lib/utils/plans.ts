import data from '@/data/plans.json'
import { addDays, dayNumber } from './date'
import { easterSunday } from './easter'
import { firstSundayOfAdvent } from './seasons'

// Units 104–105: seasonal plans (/plans), Advent and Lent. A plan is a list of days in
// data/plans.json, each with a passage, a prayer id and a line of our own, laid on the
// calendar of a given year. Everything is offline; a visitor's ticks are kept in their
// browser only (PlanChecklist).

/** `more`: an extra link of ours for the day, such as /confession. */
export type PlanEntry = {
  read: string
  prayer: string
  line: string
  more?: { href: string; label: string }
}
export type Plan = { id: PlanId; title: string; season: string; summary: string; days: PlanEntry[] }
export type PlanId = 'advent' | 'lent'
export type PlanDay = { day: number; date: Date; entry: PlanEntry }

const PLANS = data.plans as Record<PlanId, Omit<Plan, 'id'>>

export const PLAN_IDS = Object.keys(PLANS) as PlanId[]

export function planById(id: string): Plan | null {
  return id in PLANS ? { id: id as PlanId, ...PLANS[id as PlanId] } : null
}

/** The days of the plan in `year`, in order, with their dates. */
export function planDays(id: PlanId, year: number): PlanDay[] {
  const { days } = PLANS[id]
  if (id === 'lent') {
    // Ash Wednesday (Easter − 46) to Holy Saturday: 46 days, one entry each.
    const start = addDays(easterSunday(year), -46)
    return days.map((entry, i) => ({ day: i + 1, date: addDays(start, i), entry }))
  }
  // Advent runs from its first Sunday to Christmas Eve: 22 to 28 days. The last 8 entries
  // always fall on December 17–24 (the O Antiphons); a shorter Advent skips entries before them.
  const start = firstSundayOfAdvent(year)
  const total = dayNumber(new Date(year, 11, 24)) - dayNumber(start) + 1
  const late = days.length - 8
  return Array.from({ length: total }, (_, i) => {
    const date = addDays(start, i)
    const index = date.getMonth() === 11 && date.getDate() >= 17 ? late + date.getDate() - 17 : i
    return { day: i + 1, date, entry: days[index] }
  })
}

/** The year whose plan is under way on `today`, or else the next one to begin. */
export function planYearFor(id: PlanId, today: Date): number {
  const year = today.getFullYear()
  const last = planDays(id, year).at(-1)!.date
  return dayNumber(today) > dayNumber(last) ? year + 1 : year
}

export type ActivePlan = { plan: Plan; year: number; day: PlanDay; total: number }

/** The plan day that falls on `date`, if a plan is under way. */
export function planDayFor(date: Date): ActivePlan | null {
  const n = dayNumber(date)
  for (const id of PLAN_IDS) {
    const days = planDays(id, date.getFullYear())
    const day = days.find((d) => dayNumber(d.date) === n)
    if (day) return { plan: planById(id)!, year: date.getFullYear(), day, total: days.length }
  }
  return null
}
