import { describe, expect, it } from 'vitest'
import { GET } from '@/app/api/today/route'

const get = (date: string) => GET(new Request(`http://x/api/today?date=${date}`))

describe('GET /api/today', () => {
  it('refuses dates outside the years the calendar supports', async () => {
    for (const date of ['9999-01-01', '1899-12-31', '2200-01-01']) {
      const res = await get(date)
      expect(res.status, date).toBe(400)
      expect((await res.json()).error).toMatch(/between 1900 and 2199/)
    }
  })

  it('still refuses a date that is not real', async () => {
    expect((await get('2026-02-30')).status).toBe(400)
  })
})
