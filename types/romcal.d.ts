// Minimal types for romcal 1.x, which ships none. Only what lib/utils/calendar.ts uses.
declare module 'romcal' {
  export type RomcalType =
    | 'SOLEMNITY'
    | 'SUNDAY'
    | 'TRIDUUM'
    | 'HOLY_WEEK'
    | 'FEAST'
    | 'MEMORIAL'
    | 'OPT_MEMORIAL'
    | 'COMMEMORATION'
    | 'FERIA'

  export type RomcalEntry = {
    /** ISO string at UTC midnight of the calendar day, e.g. "2026-12-25T00:00:00.000Z". */
    moment: string
    type: RomcalType
    name: string
    key: string
    data: {
      season: { key: string; value: string }
      meta: {
        liturgicalColor?: { key: string; value: string }
        cycle?: { key: number; value: string }
        psalterWeek?: { key: number; value: string }
        titles?: string[]
      }
    }
  }

  export function calendarFor(options: {
    year: number
    country?: string
    locale?: string
    ascensionOnSunday?: boolean
    epiphanyOnSunday?: boolean
    corpusChristiOnSunday?: boolean
  }): RomcalEntry[]
}
