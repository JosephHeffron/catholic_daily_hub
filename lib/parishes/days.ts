// On its own, with no imports: the home page's cards need the weekday names, and taking them
// from schema.ts would send zod to every visitor.
export const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const
