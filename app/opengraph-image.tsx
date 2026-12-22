import { ImageResponse } from 'next/og'
import { SITE_NAME } from '@/lib/config/site'
import { todayInZone } from '@/lib/utils/date'
import { COLOR_LABEL, RANK_LABEL } from '@/components/liturgicalColors'
import { LITURGICAL, NEUTRALS } from '@/lib/theme'
import { liturgicalDayOffline } from '@/lib/utils/liturgicalDay'

export const alt = `${SITE_NAME}: today's liturgical day`
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
// The image names today's celebration, so it follows the daily refresh.
export const revalidate = 3600

const DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

/** The link-sharing image: the site name, today's date and celebration, in the day's colour. */
export default function OpengraphImage() {
  const date = todayInZone()
  const day = liturgicalDayOffline(date)
  const title = day.celebrations[0]?.title ?? day.season
  // The site's dark theme, with the band in the day's colour (as on the site's header).
  const lit = LITURGICAL.light[day.color]
  const n = NEUTRALS.dark
  const when = DATE.format(new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())))

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: n.page,
        color: n.fg,
        padding: 72,
        borderLeft: `24px solid ${lit.band}`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        <div style={{ display: 'flex', position: 'relative', width: 64, height: 64 }}>
          <div
            style={{
              position: 'absolute',
              left: 24,
              top: 0,
              width: 16,
              height: 64,
              background: '#d4a72c',
              borderRadius: 3,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 4,
              top: 18,
              width: 56,
              height: 16,
              background: '#d4a72c',
              borderRadius: 3,
            }}
          />
        </div>
        <div style={{ fontSize: 44, fontWeight: 700 }}>{SITE_NAME}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ fontSize: 32, color: n.muted }}>{when}</div>
        <div style={{ fontSize: title.length > 48 ? 56 : 68, fontWeight: 700, lineHeight: 1.1 }}>
          {title}
        </div>
        <div
          style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 30, color: n.soft }}
        >
          <div
            style={{
              display: 'flex',
              background: lit.band,
              color: lit.ink,
              borderRadius: 999,
              padding: '6px 22px',
              fontWeight: 700,
            }}
          >
            {COLOR_LABEL[day.color]}
          </div>
          <div>{`${RANK_LABEL[day.rank]} · ${day.season}`}</div>
        </div>
      </div>
      <div style={{ fontSize: 28, color: n.muted }}>
        Readings, saints, prayers and news, refreshed every morning.
      </div>
    </div>,
    size,
  )
}
