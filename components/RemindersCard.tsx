'use client'

import { useCallback, useEffect, useId, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { formatTime } from '@/components/parishText'
import { parseStored, readStored, subscribe, useDetails } from '@/lib/parishes/client'
import type { Mass } from '@/lib/parishes/schema'
import type { Parish } from '@/lib/parishes/types'
import {
  createStoredValue,
  useNotificationPermission,
  useScheduledNotification,
} from '@/lib/reminders/notify'
import {
  HOLY_DAY_EVE_HOUR,
  holyDayEveReminder,
  massReminder,
  type MassChoice,
} from '@/lib/reminders/schedule'
import { upcomingHolyDays } from '@/lib/utils/holyDays'

type Settings = { holyDayEve?: boolean; mass?: MassChoice }

// Reminder settings stay in this browser (localStorage), like the saved parish.
const settingsStore = createStoredValue<Settings>('reminders', {})

const optionKey = (m: { day: string; time: string; vigil: boolean }) =>
  `${m.day}|${m.time}|${m.vigil}`
/** With what sets a Mass apart, such as its language or "July–December". */
const optionLabel = (m: Pick<Mass, 'day' | 'time' | 'vigil' | 'language' | 'note'>) => {
  const about = [m.vigil && 'vigil', m.language, m.note].filter(Boolean).join(', ')
  return `${m.day} ${formatTime(m.time)}${about ? ` (${about})` : ''}`
}

const holyDayReminder = (now: Date) => holyDayEveReminder(now, upcomingHolyDays(now, 400))

/**
 * Opt-in reminders on Today: the evening before a holy day of obligation, and an hour
 * before a chosen weekend Mass at the saved parish. Like the Angelus, they arrive only
 * while the site is open; there is no push server.
 */
export default function RemindersCard() {
  const settings = settingsStore.useValue()
  const { permission, request } = useNotificationPermission()
  const parish = parseStored(useSyncExternalStore(subscribe, readStored, () => null))
  const [now, setNow] = useState<Date | null>(null)
  const holyId = useId()

  useEffect(() => {
    const tick = () => setNow(new Date())
    tick()
    const id = setInterval(tick, 60_000)
    return () => clearInterval(id)
  }, [])

  const granted = permission === 'granted'
  const holyOn = !!settings.holyDayEve && granted
  const massChoice =
    settings.mass && parish && settings.mass.parishId === parish.id ? settings.mass : undefined

  useScheduledNotification(holyOn, holyDayReminder)
  const parishName = parish?.name ?? ''
  const massNext = useCallback(
    (d: Date) => massReminder(d, massChoice, parishName),
    [massChoice, parishName],
  )
  useScheduledNotification(!!massChoice && granted, massNext)

  async function update(change: Settings) {
    const turningOn = change.holyDayEve === true || !!change.mass
    if (turningOn && (await request()) !== 'granted') return
    settingsStore.write({ ...settings, ...change })
  }

  const nextHoly = now ? holyDayReminder(now) : null

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="reminders">
      <h2 id="reminders" className="text-2xl font-semibold">
        Reminders
      </h2>
      {permission === 'unsupported' ? (
        <p className="mt-2 text-sm text-soft">This browser can’t show notifications.</p>
      ) : (
        <div className="mt-2 space-y-3 text-sm">
          <div>
            <label htmlFor={holyId} className="flex items-start gap-2">
              <input
                id={holyId}
                type="checkbox"
                className="mt-1"
                checked={holyOn}
                disabled={permission === 'denied'}
                onChange={(e) => void update({ holyDayEve: e.target.checked })}
              />
              <span>
                The evening before a holy day of obligation ({formatTime(`${HOLY_DAY_EVE_HOUR}:00`)}
                )
              </span>
            </label>
            {nextHoly && (
              <p className="ml-6 text-xs text-muted">
                Next:{' '}
                {nextHoly.at.toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })}
                , for {nextHoly.body.replace(/^The /, '')}
              </p>
            )}
          </div>
          {parish ? (
            <MassReminder
              parish={parish}
              choice={massChoice}
              enabled={!!massChoice && granted}
              disabled={permission === 'denied'}
              onChange={(mass) => void update({ mass })}
            />
          ) : (
            <p className="text-soft">
              <Link className="text-link underline hover:no-underline" href="/parishes">
                Save your parish
              </Link>{' '}
              to be reminded before Sunday Mass.
            </p>
          )}
          {permission === 'denied' ? (
            <p className="text-xs text-muted">
              Notifications are blocked for this site in your browser.
            </p>
          ) : (
            <p className="text-xs text-muted">
              Reminders arrive only while this site is open in a tab or as the installed app.
            </p>
          )}
        </div>
      )}
    </section>
  )
}

function MassReminder({
  parish,
  choice,
  enabled,
  disabled,
  onChange,
}: {
  parish: Parish
  choice: MassChoice | undefined
  enabled: boolean
  disabled: boolean
  onChange: (mass: MassChoice | undefined) => void
}) {
  const data = useDetails(parish.id)
  const checkId = useId()
  const selectId = useId()
  const [picked, setPicked] = useState<string | null>(null)

  if (!data) return <p className="text-soft">Loading the Mass times at {parish.name}…</p>
  const weekend =
    'error' in data || data.status !== 'ok'
      ? []
      : (data.schedule?.masses ?? []).filter((m) => m.vigil || m.day === 'Sunday')
  if (weekend.length === 0) {
    return <p className="text-soft">We couldn’t read the weekend Mass times at {parish.name}.</p>
  }

  const selectedKey = picked ?? (choice ? optionKey(choice) : optionKey(weekend[0]))
  const selected = weekend.find((m) => optionKey(m) === selectedKey) ?? weekend[0]
  const toChoice = (m: Mass): MassChoice => ({
    parishId: parish.id,
    day: m.day as MassChoice['day'],
    time: m.time,
    vigil: m.vigil,
  })

  return (
    <div>
      <label htmlFor={checkId} className="flex items-start gap-2">
        <input
          id={checkId}
          type="checkbox"
          className="mt-1"
          checked={enabled}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked ? toChoice(selected) : undefined)}
        />
        <span>An hour before Sunday Mass at {parish.name}</span>
      </label>
      <div className="ml-6 mt-1 flex items-center gap-2">
        <label htmlFor={selectId} className="text-xs text-muted">
          Which Mass
        </label>
        <select
          id={selectId}
          value={optionKey(selected)}
          onChange={(e) => {
            setPicked(e.target.value)
            const m = weekend.find((x) => optionKey(x) === e.target.value)
            if (enabled && m) onChange(toChoice(m))
          }}
          className="rounded border border-line bg-page px-2 py-1 text-sm"
        >
          {weekend.map((m) => (
            <option key={optionKey(m)} value={optionKey(m)}>
              {optionLabel(m)}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
