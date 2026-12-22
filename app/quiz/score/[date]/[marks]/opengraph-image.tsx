import { ImageResponse } from 'next/og'
import { SITE_NAME } from '@/lib/config/site'
import { NEUTRALS } from '@/lib/theme'
import { parseScore } from '@/lib/quiz/share'

export const alt = 'A Daily Quiz score on Catholic Daily Hub'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
})

/** The shared result's preview: the site, the quiz's date, the score and one square per answer. */
export default async function ScoreImage({
  params,
}: {
  params: Promise<{ date: string; marks: string }>
}) {
  const { date, marks } = await params
  // An invalid link still gets a plain card rather than an error.
  const result = parseScore(date, marks)
  const n = NEUTRALS.dark
  const gold = n.nightGold
  const got = result?.marks.filter(Boolean).length ?? 0
  const when = result ? DATE.format(new Date(`${result.date}T12:00:00Z`)) : ''

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: n.night,
        color: n.nightFg,
        padding: 72,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        <div style={{ display: 'flex', position: 'relative', width: 56, height: 56 }}>
          <div
            style={{
              position: 'absolute',
              left: 21,
              top: 0,
              width: 14,
              height: 56,
              background: gold,
              borderRadius: 3,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 4,
              top: 15,
              width: 48,
              height: 14,
              background: gold,
              borderRadius: 3,
            }}
          />
        </div>
        <div style={{ fontSize: 40, fontWeight: 700 }}>{SITE_NAME}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        <div style={{ fontSize: 34, color: n.nightSoft }}>
          {when ? `Daily Quiz · ${when}` : 'Daily Quiz'}
        </div>
        {result ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 56 }}>
            <div
              style={{ fontSize: 168, fontWeight: 700, lineHeight: 1 }}
            >{`${got}/${result.marks.length}`}</div>
            <div style={{ display: 'flex', gap: 18 }}>
              {result.marks.map((right, i) => (
                <div
                  key={i}
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 14,
                    border: `6px solid ${gold}`,
                    background: right ? gold : 'transparent',
                  }}
                />
              ))}
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 96, fontWeight: 700 }}>Five questions a day</div>
        )}
      </div>
      <div style={{ display: 'flex' }} />
    </div>,
    size,
  )
}
