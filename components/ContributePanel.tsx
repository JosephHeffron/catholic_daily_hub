'use client'

import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import AccountPanel, { Problem, useSubmit } from '@/components/AccountPanel'
import FormField from '@/components/FormField'
import { useSentTimes } from '@/components/useSentTimes'
import { send, type Answer } from '@/lib/accounts/client'
import {
  contributionProblem,
  linesOf,
  MAX,
  tidy,
  type ConfessionLine,
  type Contribution,
  type MassLine,
  type NewChurch,
  type SentItem,
  type SentStatus,
} from '@/lib/contribute/rules'
import { DAYS } from '@/lib/parishes/days'
import { matchesName } from '@/lib/parishes/listView'
import { fetchDiocese } from '@/lib/parishes/timesLists'
import {
  DIOCESES,
  diocesesOf,
  hasOwnSite,
  stateOf,
  STATES,
  type Day,
  type Diocese,
  type StateSlug,
  type TimesChurch,
} from '@/lib/parishes/timesTable'

const PATH = '/api/account/contributions'
const FOUND = 8
const link = 'text-link underline hover:no-underline'

/** /contribute: sign in first, then send in times or a correction (Unit 124). */
export default function ContributePanel() {
  return <AccountPanel signedIn={<Contribute />} />
}

function Contribute() {
  const params = useSearchParams()
  const page = params.get('page')
  const [kind, setKind] = useState<Contribution['kind']>(page ? 'correction' : 'times')
  const [thanks, setThanks] = useState(false)
  const [mine, setMine] = useState<Answer<{ sent: SentItem[] }> | null>(null)
  const thanked = useRef<HTMLHeadingElement>(null)

  const load = useCallback(async () => {
    setMine(await send<{ sent: SentItem[] }>(PATH))
  }, [])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shows what the server answers
    void load()
  }, [load])
  useEffect(() => {
    if (!thanks) return
    window.scrollTo(0, 0)
    thanked.current?.focus({ preventScroll: true })
  }, [thanks])

  function onSent() {
    setThanks(true)
    void load()
  }

  return (
    <div className="space-y-6">
      {thanks ? (
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 ref={thanked} tabIndex={-1} className="text-2xl font-semibold outline-none">
            Thank you
          </h2>
          <p>
            We check everything before it goes on the site. Come back to this page to see whether it
            has been used.
          </p>
          <button type="button" className="btn-primary" onClick={() => setThanks(false)}>
            Send something else
          </button>
        </section>
      ) : (
        <section className="card space-y-6 p-5 sm:p-6">
          <h2 className="text-2xl font-semibold outline-none">What would you like to send?</h2>
          <div className="switch">
            {(
              [
                ['times', 'Church times'],
                ['correction', 'A correction'],
              ] as const
            ).map(([k, label]) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {label}
              </button>
            ))}
          </div>
          {kind === 'correction' ? (
            <CorrectionForm page={page ?? ''} onSent={onSent} />
          ) : (
            <Times
              from={STATES.find((s) => s.slug === params.get('state'))?.slug ?? null}
              first={params.get('church')}
              onSent={onSent}
            />
          )}
        </section>
      )}
      <Mine got={mine} />
    </div>
  )
}

function CorrectionForm({ page: first, onSent }: { page: string; onSent: () => void }) {
  const [page, setPage] = useState(first)
  const [wrong, setWrong] = useState('')
  const [right, setRight] = useState('')
  const { form, busy, submit, errorOf, general } = useSubmit()
  const body: Contribution = { kind: 'correction', page, wrong, right }
  return (
    <form
      ref={form}
      noValidate
      className="space-y-4"
      onSubmit={(e) =>
        submit(
          e,
          () => check(body, null),
          PATH,
          'POST',
          tidied(body),
          () => onSent(),
        )
      }
    >
      <Problem>{general}</Problem>
      <FormField
        label="Which page?"
        value={page}
        onValue={setPage}
        error={errorOf('page')}
        hint="Its address, such as /rosary or the whole link."
        autoCapitalize="none"
        spellCheck={false}
        maxLength={MAX.link}
      />
      <FormField
        label="What is wrong?"
        rows={4}
        value={wrong}
        onValue={setWrong}
        error={errorOf('wrong')}
        maxLength={MAX.words}
      />
      <FormField
        label="What should it say? (optional)"
        rows={4}
        value={right}
        onValue={setRight}
        hint="If you can, say where you found the right version."
        maxLength={MAX.words}
      />
      <SendButton busy={busy} />
    </form>
  )
}

const hosts = () => [window.location.host]
const tidied = (body: Contribution) => (typeof window === 'undefined' ? body : tidy(body, hosts()))
const check = (body: Contribution, now: ReturnType<typeof linesOf> | null) =>
  contributionProblem(tidied(body), now)

function SendButton({ busy }: { busy: boolean }) {
  return (
    <button type="submit" className="btn-primary" disabled={busy}>
      {busy ? 'Sending…' : 'Send'}
    </button>
  )
}

/** These dioceses' churches, once they have all arrived. */
function useChurches(dioceses: readonly Diocese[]) {
  const [got, setGot] = useState<{ of: readonly Diocese[]; churches: TimesChurch[] | null }>()
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let shown = true
    Promise.all(dioceses.map((d) => fetchDiocese(d.slug)))
      .then((lists) => lists.flat())
      .catch(() => null)
      .then((churches) => shown && setGot({ of: dioceses, churches }))
    return () => {
      shown = false
    }
  }, [dioceses, tries])
  const mine = got?.of === dioceses ? got : null
  return {
    churches: mine?.churches ?? null,
    failed: mine?.churches === null,
    retry: () => {
      setGot(undefined)
      setTries((n) => n + 1)
    },
  }
}

const NONE: TimesChurch[] = []

/** Choose the state, then the church, then its times. A link from the table has the first two. */
function Times({
  from,
  first,
  onSent,
}: {
  from: StateSlug | null
  first: string | null
  onSent: () => void
}) {
  const [state, setState] = useState(from)
  // A link made before the table had states names only the church, so look for it in all of them.
  const dioceses = useMemo(
    () => (state ? diocesesOf(state) : first ? DIOCESES : []),
    [state, first],
  )
  const { churches: ours, failed, retry } = useChurches(dioceses)
  const { churches: all, ready } = useSentTimes(ours ?? NONE)
  const churches = useMemo(
    () => (state ? all.filter((c) => stateOf(c.region) === state) : all),
    [all, state],
  )
  const id = useId()
  const [chosen, setChosen] = useState(false)
  return (
    <div className="space-y-4">
      {!chosen && (
        <div>
          <label htmlFor={id} className="block font-medium">
            Which state?
          </label>
          <select
            id={id}
            value={state ?? ''}
            onChange={(e) => setState((e.target.value || null) as StateSlug | null)}
            className="field mt-1 w-full max-w-sm"
          >
            <option value="">Choose a state</option>
            {STATES.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-sm text-soft">The tables cover only these states for now.</p>
        </div>
      )}
      {!dioceses.length ? null : failed ? (
        <div className="space-y-3">
          <p role="alert">We couldn’t load the churches. Please check your connection.</p>
          <button type="button" className="btn-ghost" onClick={retry}>
            Try again
          </button>
        </div>
      ) : ours && ready ? (
        <ChurchTimes
          key={state}
          dioceses={dioceses}
          churches={churches}
          first={first}
          onChosen={setChosen}
          onSent={onSent}
        />
      ) : (
        <div className="min-h-[16rem]" aria-busy="true" />
      )}
    </div>
  )
}

/** Choose the church, then its times. `onChosen` hides the choice of state meanwhile. */
function ChurchTimes({
  dioceses,
  churches,
  first,
  onChosen,
  onSent,
}: {
  dioceses: readonly Diocese[]
  churches: TimesChurch[]
  first: string | null
  onChosen: (chosen: boolean) => void
  onSent: () => void
}) {
  const [chosen, setChosen] = useState<TimesChurch | 'new' | null>(
    () => churches.find((c) => c.id === first) ?? null,
  )
  const isChosen = chosen !== null
  useEffect(() => onChosen(isChosen), [onChosen, isChosen])
  const [query, setQuery] = useState('')
  const found = useMemo(
    () =>
      query.trim().length < 2
        ? []
        : churches.filter((c) => matchesName({ ...c, aka: [c.town] }, query)),
    [churches, query],
  )
  if (chosen)
    return (
      <TimesForm
        key={chosen === 'new' ? 'new' : chosen.id}
        church={chosen === 'new' ? null : chosen}
        dioceses={dioceses}
        typed={query}
        onBack={() => setChosen(null)}
        onSent={onSent}
      />
    )
  return (
    <div className="space-y-4">
      <FormField
        label="Which church?"
        type="search"
        value={query}
        onValue={setQuery}
        placeholder="Its name or town"
        maxLength={60}
      />
      <p role="status" className="text-sm text-soft">
        {query.trim().length < 2
          ? ''
          : found.length === 0
            ? 'No church in our table matches.'
            : found.length > FOUND
              ? `${found.length} churches match. Here are the first ${FOUND}; type more to narrow them.`
              : found.length === 1
                ? '1 church matches.'
                : `${found.length} churches match.`}
      </p>
      {found.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {found.slice(0, FOUND).map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setChosen(c)}
                className="block w-full px-4 py-3 text-left hover:bg-inset"
              >
                <span className="font-semibold text-link">{c.name}</span>{' '}
                <span className="text-soft">
                  {c.town}
                  {c.masses?.length ? '' : ' · no times yet'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <button type="button" className="btn-ghost" onClick={() => setChosen('new')}>
        Add a church that isn’t listed
      </button>
    </div>
  )
}

/** `line` tells the rows apart; `added` ones take the focus when they appear. */
type Row<T> = T & { line: number; added?: boolean }
let lines = 0
const rows = <T extends object>(list: T[]): Row<T>[] => list.map((x) => ({ ...x, line: ++lines }))
const bare = <T extends object>(list: Row<T>[]) =>
  list.map(({ line: _line, added: _added, ...x }) => x as unknown as T)

function TimesForm({
  church,
  dioceses,
  typed,
  onBack,
  onSent,
}: {
  church: TimesChurch | null
  dioceses: readonly Diocese[]
  typed: string
  onBack: () => void
  onSent: () => void
}) {
  const now = useMemo(() => (church ? linesOf(church) : null), [church])
  const [masses, setMasses] = useState(() => rows<MassLine>(now?.masses ?? []))
  const [confessions, setConfessions] = useState(() => rows<ConfessionLine>(now?.confessions ?? []))
  const [details, setDetails] = useState<NewChurch>({
    name: typed,
    town: '',
    region: dioceses[0].regions[0],
    address: '',
    website: '',
  })
  const [source, setSource] = useState('')
  const [comment, setComment] = useState('')
  const { form, busy, submit, errorOf, general } = useSubmit()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])

  const body: Contribution = {
    kind: 'times',
    church: church?.id ?? null,
    ...(church ? {} : { details }),
    source,
    masses: bare(masses),
    confessions: bare(confessions),
    comment,
  }
  const set = (field: keyof NewChurch) => (value: string) =>
    setDetails((d) => ({ ...d, [field]: value }))

  return (
    <form
      ref={form}
      noValidate
      className="space-y-6"
      onSubmit={(e) =>
        submit(
          e,
          () => check(body, now),
          PATH,
          'POST',
          tidied(body),
          () => onSent(),
        )
      }
    >
      <div>
        <h3 ref={heading} tabIndex={-1} className="font-serif text-2xl font-semibold outline-none">
          {church ? church.name : 'A church that isn’t listed'}
        </h3>
        {church ? (
          <p className="text-soft">
            {church.address}
            {hasOwnSite(church) ? (
              <>
                {' · '}
                <a href={church.website} target="_blank" rel="noreferrer" className={link}>
                  Parish website
                </a>
              </>
            ) : null}
          </p>
        ) : null}
        <button type="button" className="more mt-1" onClick={onBack}>
          Choose another church
        </button>
      </div>
      <Problem>{general}</Problem>

      {church ? null : (
        <div className="space-y-4">
          <FormField
            label="Church’s name"
            value={details.name}
            onValue={set('name')}
            error={errorOf('name')}
            placeholder="St. Mary"
            maxLength={MAX.name}
          />
          <FormField
            label="Town or neighborhood"
            value={details.town}
            onValue={set('town')}
            error={errorOf('town')}
            maxLength={MAX.town}
          />
          <FormField
            label="Full address"
            value={details.address}
            onValue={set('address')}
            error={errorOf('address')}
            placeholder="12 Main St, Springfield, OH 45502"
            maxLength={MAX.address}
          />
          <RegionField
            dioceses={dioceses}
            value={details.region}
            onValue={(region) => setDetails((d) => ({ ...d, region }))}
          />
          <FormField
            label="Parish website"
            inputMode="url"
            value={details.website}
            onValue={set('website')}
            error={errorOf('website')}
            autoCapitalize="none"
            spellCheck={false}
            maxLength={MAX.link}
          />
        </div>
      )}

      <Lines
        title="Mass times"
        hint="An ordinary week, without holy days. A Saturday Mass from 3:00 PM on is shown as the Sunday vigil."
        error={errorOf('masses')}
        list={masses}
        max={MAX.masses}
        what="Mass"
        blank={{ day: masses.at(-1)?.day ?? 'Sunday', time: '', detail: '' }}
        onList={setMasses}
      >
        {(m, change, label, bad) => (
          <TimeInput
            label={`${label}, time`}
            value={m.time}
            bad={bad && !m.time}
            onValue={(time) => change({ time })}
          />
        )}
      </Lines>
      <Lines
        title="Confession times"
        hint="Leave the second time empty if the parish doesn’t say when it ends."
        error={errorOf('confessions')}
        list={confessions}
        max={MAX.confessions}
        what="Confession"
        blank={{ day: confessions.at(-1)?.day ?? 'Saturday', start: '', end: '', detail: '' }}
        onList={setConfessions}
      >
        {(c, change, label, bad) => (
          <span className="flex items-center gap-2">
            <TimeInput
              label={`${label}, starts`}
              value={c.start}
              bad={bad && !c.start}
              onValue={(start) => change({ start })}
            />
            <span aria-hidden="true">–</span>
            <TimeInput
              label={`${label}, ends`}
              value={c.end}
              bad={bad && !!c.end && c.end <= c.start}
              onValue={(end) => change({ end })}
            />
          </span>
        )}
      </Lines>

      <FormField
        label="Where did you read these times?"
        inputMode="url"
        value={source}
        onValue={setSource}
        error={errorOf('source')}
        placeholder="www.stmary.org/mass-times"
        hint="A link to the page or bulletin on the parish’s own website. We can’t use MassTimes.org or other directories."
        autoCapitalize="none"
        spellCheck={false}
        maxLength={MAX.link}
      />
      <FormField
        label="Anything else we should know? (optional)"
        rows={3}
        value={comment}
        onValue={setComment}
        maxLength={MAX.words}
      />
      <SendButton busy={busy} />
    </form>
  )
}

function RegionField({
  dioceses,
  value,
  onValue,
}: {
  dioceses: readonly Diocese[]
  value: NewChurch['region']
  onValue: (region: NewChurch['region']) => void
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="block font-medium">
        Region
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onValue(e.target.value as NewChurch['region'])}
        className="field mt-1 w-full max-w-sm"
      >
        {dioceses.map((d) => (
          <optgroup key={d.name} label={d.name}>
            {d.regions.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  )
}

function TimeInput({
  label,
  value,
  bad,
  onValue,
}: {
  label: string
  value: string
  bad: boolean
  onValue: (value: string) => void
}) {
  return (
    <input
      type="time"
      aria-label={label}
      aria-invalid={bad || undefined}
      value={value}
      onChange={(e) => onValue(e.target.value)}
      className="field h-11 min-w-0"
    />
  )
}

/** The lines of one kind of time: each has its day, `children` for the time, and a detail. */
function Lines<T extends { day: Day; detail: string }>({
  title,
  hint,
  error,
  list,
  max,
  what,
  blank,
  onList,
  children,
}: {
  title: string
  hint: string
  error?: string
  list: Row<T>[]
  max: number
  what: string
  blank: T
  onList: (list: Row<T>[]) => void
  children: (row: T, change: (to: Partial<T>) => void, label: string, bad: boolean) => ReactNode
}) {
  const add = useRef<HTMLButtonElement>(null)
  return (
    <fieldset className="space-y-3">
      <legend className="text-lg font-semibold">{title}</legend>
      <p className="text-sm text-soft">{hint}</p>
      <ul className="space-y-3">
        {list.map((row, i) => {
          const label = `${what} ${i + 1}`
          const change = (to: Partial<T>) =>
            onList(list.map((r) => (r.line === row.line ? { ...r, ...to } : r)))
          return (
            <li
              key={row.line}
              className="flex flex-wrap items-center gap-2 border-b border-line pb-3 last:border-b-0"
            >
              <select
                aria-label={`${label}, day`}
                autoFocus={row.added}
                value={row.day}
                onChange={(e) => change({ day: e.target.value as Day } as Partial<T>)}
                className="field h-11"
              >
                {DAYS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              {children(row, change, label, !!error)}
              <input
                aria-label={`${label}, language or note`}
                placeholder="Language or note"
                value={row.detail}
                onChange={(e) => change({ detail: e.target.value } as Partial<T>)}
                maxLength={MAX.detail}
                className="field h-11 min-w-0 flex-1 basis-40"
              />
              <button
                type="button"
                className="more"
                onClick={() => {
                  onList(list.filter((r) => r.line !== row.line))
                  add.current?.focus()
                }}
              >
                Remove<span className="sr-only"> {label}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {error ? (
        <p role="alert" className="text-sm font-medium text-link">
          {error}
        </p>
      ) : null}
      {list.length < max ? (
        <button
          ref={add}
          type="button"
          className="btn-ghost"
          onClick={() => onList([...list, { ...blank, line: ++lines, added: true }])}
        >
          Add a {what === 'Mass' ? 'Mass' : 'confession time'}
        </button>
      ) : null}
    </fieldset>
  )
}

const STATUS: Record<SentStatus, string> = {
  waiting: 'Waiting to be checked',
  approved: 'Used on the site',
  declined: 'Not used',
}

/** What this member sent in, and what became of it. */
function Mine({ got }: { got: Answer<{ sent: SentItem[] }> | null }) {
  if (got && got.ok && !got.data.sent.length) return null
  return (
    <section className="card space-y-3 p-5 sm:p-6" aria-labelledby="sent-title" aria-busy={!got}>
      <h2 id="sent-title" className="text-2xl font-semibold">
        What you’ve sent
      </h2>
      {!got ? null : !got.ok ? (
        <p role="alert">{got.error}</p>
      ) : (
        <ul className="divide-y divide-line">
          {got.data.sent.map((s) => (
            <li key={s.id} className="flex flex-wrap justify-between gap-x-4 py-2">
              <span className="min-w-0 break-words">
                {s.title}{' '}
                <span className="text-sm text-soft">
                  {new Date(s.at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
                </span>
              </span>
              <span className="text-sm font-semibold">{STATUS[s.status]}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
