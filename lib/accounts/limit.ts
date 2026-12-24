import { createHash } from 'node:crypto'
import { hourKey } from '@/lib/parishes/limit'
import { cacheIncr } from '@/lib/utils/cache'

// How often accounts may be tried, counted like the parish routes (lib/parishes/limit.ts).
// Scrambling a password takes about a third of a second of processor time, so the daily caps for
// the whole site also keep an attack from using up Vercel's free plan. SERVER ONLY.

const HOUR = 3600
const DAY = 24 * HOUR

export const LIMITS = {
  /** Password checks: from one address, on one account, and in all. */
  checksPerHour: 20,
  checksPerAccountPerHour: 20,
  checksPerAddressPerDay: 60,
  checksPerDay: 1000,
  signUpsPerHour: 5,
  signUpsPerDay: 50,
  forgotPerHour: 5,
  /** Finished quizzes counted for one member: more than anyone could take. */
  quizzesPerHour: 120,
  /** Times and corrections sent in: from one member, and in all. */
  sentPerHour: 10,
  sentPerDay: 200,
  /** Questions, posts and replies written: by one member, and in all. */
  postsPerHour: 15,
  postsPerDay: 300,
  reportsPerHour: 20,
} as const

export const LIMIT_MESSAGE = 'Too many tries. Please wait an hour and try again.'

const dayKey = () => hourKey().slice(0, 10)

/** Counts each in turn and stops at the first that is over, so a refused try costs nothing more. */
async function allow(counters: [key: string, seconds: number, limit: number][]): Promise<boolean> {
  for (const [key, seconds, limit] of counters)
    if ((await cacheIncr(`rl:account:${key}`, seconds)) > limit) return false
  return true
}

/**
 * What to count sign-in tries under: a hash of the username or email typed. Not the account's id,
 * or the count would show which username an email belongs to.
 */
export const typedName = (typed: string) =>
  `x${createHash('sha256').update(typed.trim().toLowerCase()).digest('hex').slice(0, 24)}`

/** Before any password is checked. `account` is its id once signed in, or `typedName`. */
export const allowCheck = (ip: string, account: string) =>
  allow([
    [`check:ip:${ip}:${hourKey()}`, HOUR, LIMITS.checksPerHour],
    [`check:ip:${ip}:${dayKey()}`, DAY, LIMITS.checksPerAddressPerDay],
    [`check:who:${account}:${hourKey()}`, HOUR, LIMITS.checksPerAccountPerHour],
    [`check:all:${dayKey()}`, DAY, LIMITS.checksPerDay],
  ])

export const allowSignUp = (ip: string) =>
  allow([
    [`new:ip:${ip}:${hourKey()}`, HOUR, LIMITS.signUpsPerHour],
    [`new:all:${dayKey()}`, DAY, LIMITS.signUpsPerDay],
  ])

export const allowForgot = (ip: string) =>
  allow([[`forgot:ip:${ip}:${hourKey()}`, HOUR, LIMITS.forgotPerHour]])

export const allowQuiz = (id: string) =>
  allow([[`quiz:${id}:${hourKey()}`, HOUR, LIMITS.quizzesPerHour]])

export const allowSend = (id: string) =>
  allow([
    [`send:${id}:${hourKey()}`, HOUR, LIMITS.sentPerHour],
    [`send:all:${dayKey()}`, DAY, LIMITS.sentPerDay],
  ])

export const allowPost = (id: string) =>
  allow([
    [`post:${id}:${hourKey()}`, HOUR, LIMITS.postsPerHour],
    [`post:all:${dayKey()}`, DAY, LIMITS.postsPerDay],
  ])

export const allowReport = (id: string) =>
  allow([[`report:${id}:${hourKey()}`, HOUR, LIMITS.reportsPerHour]])
