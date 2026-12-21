// A visitor's ticks on a seasonal plan, kept only in their browser (localStorage), one key
// per plan and year: "plan:advent:2026" = [1, 2, 5]. Safe for client components.

/** localStorage key for a plan's ticks in a year. */
export function progressKey(id: string, year: number): string {
  return `plan:${id}:${year}`
}

/** The stored ticks: day numbers from 1 to `total`, sorted, without repeats. */
export function parseProgress(raw: string | null, total: number): number[] {
  if (!raw) return []
  try {
    const list: unknown = JSON.parse(raw)
    if (!Array.isArray(list)) return []
    return [
      ...new Set(list.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= total)),
    ].sort((a, b) => a - b)
  } catch {
    return []
  }
}

/** The ticks with `day` added or removed. */
export function toggleDay(done: number[], day: number): number[] {
  return done.includes(day) ? done.filter((d) => d !== day) : [...done, day].sort((a, b) => a - b)
}
