'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import FormField from '@/components/FormField'
import QuizStats from '@/components/QuizStats'
import { loadAccount, send, setAccount, useAccount } from '@/lib/accounts/client'
import {
  PASSWORD_MIN,
  USERNAME_MAX,
  USERNAME_MIN,
  emailProblem,
  passwordProblem,
  usernameProblem,
  type Me,
} from '@/lib/accounts/rules'

type Wrong = { message: string; field?: string }
type Mode = 'signin' | 'signup' | 'forgot'

/**
 * Sign in, make an account or ask for a new password; then `signedIn` for a member, or their
 * account to manage.
 */
export default function AccountPanel({ signedIn }: { signedIn?: ReactNode }) {
  const { status, me, error } = useAccount()
  const box = useRef<HTMLDivElement>(null)
  const shown = useRef<string>(undefined)
  const view = status !== 'ready' ? undefined : !me ? 'out' : me.mustChange ? 'new' : 'in'
  useEffect(() => {
    void loadAccount()
  }, [])
  // Signing in or out swaps the whole view, often with the page scrolled down to a button that is
  // now gone, so go back up and tell screen readers where they are.
  useEffect(() => {
    if (!view) return
    if (shown.current && shown.current !== view) {
      // Further down a long page (a reply on the question board), only to the top of this panel.
      const top = (box.current?.getBoundingClientRect().top ?? 0) + window.scrollY
      window.scrollTo(0, top < window.innerHeight ? 0 : top - 100)
      const heading = box.current?.querySelector<HTMLElement>('h2')
      heading?.setAttribute('tabindex', '-1')
      heading?.focus({ preventScroll: true })
    }
    shown.current = view
  }, [view])

  return <div ref={box}>{content()}</div>

  function content() {
    if (status === 'error')
      return (
        <div className="card space-y-4 p-5 sm:p-6">
          <p role="alert">{error}</p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => void loadAccount({ again: true })}
          >
            Try again
          </button>
        </div>
      )
    if (status !== 'ready') return <div className="card min-h-[24rem]" aria-busy="true" />
    if (!me) return <SignedOut />
    if (me.mustChange) return <NewPassword me={me} />
    return signedIn ?? <SignedInView me={me} />
  }
}

/** Sends a form once at a time and keeps what went wrong. */
export function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [wrong, setWrong] = useState<Wrong | null>(null)
  const form = useRef<HTMLFormElement>(null)
  // The first field marked wrong gets the focus, so the message is read out and easy to act on.
  useEffect(() => {
    if (wrong) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [wrong])

  async function submit<T>(
    e: FormEvent,
    check: () => Wrong | null,
    path: string,
    method: string,
    body: unknown,
    done: (data: T) => void,
  ) {
    e.preventDefault()
    if (busy) return
    const problem = check()
    setWrong(problem)
    if (problem) return
    setBusy(true)
    const got = await send<T>(path, method, body)
    setBusy(false)
    if (got.ok) done(got.data)
    else setWrong({ message: got.error, field: got.field })
  }
  const errorOf = (field: string) => (wrong?.field === field ? wrong.message : undefined)
  // An error that belongs to no field on this form.
  const general = wrong && !wrong.field ? wrong.message : null
  return { form, busy, submit, errorOf, general, clear: () => setWrong(null) }
}

export function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className={children ? 'rounded-lg bg-inset p-3 text-sm font-medium' : ''}>
      {children}
    </p>
  )
}

function ShowPassword({ shown, onShown }: { shown: boolean; onShown: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="h-5 w-5"
        checked={shown}
        onChange={(e) => onShown(e.target.checked)}
      />
      Show password
    </label>
  )
}

function SignedOut() {
  const [mode, setMode] = useState<Mode>('signin')
  // Kept when switching between the forms.
  const [who, setWho] = useState('')
  if (mode === 'forgot') return <Forgot who={who} setWho={setWho} back={() => setMode('signin')} />
  const tab = (m: Mode, label: string) => (
    <button
      type="button"
      aria-pressed={mode === m}
      onClick={() => setMode(m)}
      className="rounded-full px-4 py-2 text-sm font-semibold text-soft hover:text-fg aria-pressed:bg-accent aria-pressed:text-accent-ink"
    >
      {label}
    </button>
  )
  return (
    <div className="card space-y-6 p-5 sm:p-6">
      <div className="inline-flex gap-1 rounded-full border border-line bg-inset p-1">
        {tab('signin', 'Sign in')}
        {tab('signup', 'Create an account')}
      </div>
      {mode === 'signin' ? (
        <SignIn who={who} setWho={setWho} onForgot={() => setMode('forgot')} />
      ) : (
        <SignUp />
      )}
    </div>
  )
}

function SignIn({
  who,
  setWho,
  onForgot,
}: {
  who: string
  setWho: (v: string) => void
  onForgot: () => void
}) {
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const { form, busy, submit, errorOf, general } = useSubmit()
  return (
    <form
      ref={form}
      noValidate
      className="space-y-4"
      onSubmit={(e) =>
        submit<{ account: Me }>(
          e,
          () =>
            !who.trim()
              ? { field: 'who', message: 'Enter your username or email.' }
              : !password
                ? { field: 'password', message: 'Enter your password.' }
                : null,
          '/api/account/signin',
          'POST',
          { who, password },
          ({ account }) => setAccount(account),
        )
      }
    >
      <h2 className="text-2xl font-semibold outline-none">Sign in</h2>
      <Problem>{general}</Problem>
      <FormField
        label="Username or email"
        value={who}
        onValue={setWho}
        error={errorOf('who')}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
      />
      <FormField
        label="Password"
        type={shown ? 'text' : 'password'}
        value={password}
        onValue={setPassword}
        error={errorOf('password')}
        autoComplete="current-password"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ShowPassword shown={shown} onShown={setShown} />
        <button type="button" className="more" onClick={onForgot}>
          Forgot password?
        </button>
      </div>
      <button type="submit" className="btn-primary" disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  )
}

function SignUp() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [over13, setOver13] = useState(false)
  const { form, busy, submit, errorOf, general } = useSubmit()

  function check(): Wrong | null {
    const name = usernameProblem(username.trim())
    if (name) return { field: 'username', message: name }
    const mail = emailProblem(email)
    if (mail) return { field: 'email', message: mail }
    const pass = passwordProblem(password, [username.trim(), email.trim()])
    if (pass) return { field: 'password', message: pass }
    return over13 ? null : { message: 'Accounts are for people aged 13 or older. Tick the box.' }
  }

  return (
    <form
      ref={form}
      noValidate
      className="space-y-4"
      onSubmit={(e) =>
        submit<{ account: Me }>(
          e,
          check,
          '/api/account',
          'POST',
          { username, email, password, over13 },
          ({ account }) => setAccount(account),
        )
      }
    >
      <h2 className="text-2xl font-semibold">Create an account</h2>
      <p className="text-sm text-soft">
        It’s free. Everything on the site still works without one.
      </p>
      <Problem>{general}</Problem>
      <FormField
        label="Username"
        value={username}
        onValue={setUsername}
        error={errorOf('username')}
        hint={`Others can see this, so don’t use your full name. ${USERNAME_MIN} to ${USERNAME_MAX} letters, numbers, - or _.`}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={USERNAME_MAX}
      />
      <FormField
        label="Email"
        type="email"
        inputMode="email"
        value={email}
        onValue={setEmail}
        error={errorOf('email')}
        hint="Only the person who runs this site sees it, to send a new password if you forget yours. Check it’s right."
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
      />
      <FormField
        label="Password"
        type={shown ? 'text' : 'password'}
        value={password}
        onValue={setPassword}
        error={errorOf('password')}
        hint={`At least ${PASSWORD_MIN} characters. Three or four unrelated words work well.`}
        autoComplete="new-password"
      />
      <ShowPassword shown={shown} onShown={setShown} />
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          className="mt-0.5 h-5 w-5 shrink-0"
          checked={over13}
          onChange={(e) => setOver13(e.target.checked)}
        />
        <span>
          I am 13 or older, and I agree to the{' '}
          <Link href="/terms" className="text-link underline hover:no-underline">
            terms
          </Link>{' '}
          and the{' '}
          <Link href="/privacy" className="text-link underline hover:no-underline">
            privacy policy
          </Link>
          .
        </span>
      </label>
      <button type="submit" className="btn-primary" disabled={busy}>
        {busy ? 'Creating…' : 'Create my account'}
      </button>
    </form>
  )
}

function Forgot({
  who,
  setWho,
  back,
}: {
  who: string
  setWho: (v: string) => void
  back: () => void
}) {
  const [sent, setSent] = useState(false)
  const { form, busy, submit, errorOf, general } = useSubmit()
  const done = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (sent) done.current?.focus()
  }, [sent])

  return (
    <div className="card space-y-4 p-5 sm:p-6">
      {sent ? (
        <>
          <h2 ref={done} tabIndex={-1} className="text-2xl font-semibold outline-none">
            Your request is in
          </h2>
          <p>
            If there’s an account with that username or email, the person who runs this site will
            email a temporary password to the address on it. It’s done by hand, so please allow a
            few days, and look in your junk folder too.
          </p>
          <p className="text-sm text-soft">
            If you remember your password in the meantime, it still works.
          </p>
        </>
      ) : (
        <form
          ref={form}
          noValidate
          className="space-y-4"
          onSubmit={(e) =>
            submit(
              e,
              () =>
                who.trim() ? null : { field: 'who', message: 'Enter your username or email.' },
              '/api/account/forgot',
              'POST',
              { who },
              () => setSent(true),
            )
          }
        >
          <h2 className="text-2xl font-semibold">Forgot your password?</h2>
          <p className="text-soft">
            Nobody can look up your password, so we’ll send you a temporary one by email.
          </p>
          <Problem>{general}</Problem>
          <FormField
            label="Username or email"
            value={who}
            onValue={setWho}
            error={errorOf('who')}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
          />
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Sending…' : 'Ask for a new password'}
          </button>
        </form>
      )}
      <button type="button" className="more" onClick={back}>
        <span aria-hidden="true">←</span> Back to sign in
      </button>
    </div>
  )
}

/** After signing in with a temporary password: nothing else is offered until a new one is set. */
function NewPassword({ me }: { me: Me }) {
  return (
    <div className="card space-y-4 p-5 sm:p-6">
      <h2 className="text-2xl font-semibold outline-none">Choose a new password</h2>
      <p className="text-soft">
        Welcome back, {me.username}. You signed in with a temporary password, so please choose your
        own now.
      </p>
      <PasswordForm me={me} needsCurrent={false} />
    </div>
  )
}

function PasswordForm({
  me,
  needsCurrent,
  onDone,
}: {
  me: Me
  needsCurrent: boolean
  onDone?: () => void
}) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [shown, setShown] = useState(false)
  const { form, busy, submit, errorOf, general } = useSubmit()
  const type = shown ? 'text' : 'password'
  return (
    <form
      ref={form}
      noValidate
      className="space-y-4"
      onSubmit={(e) =>
        submit<{ account: Me }>(
          e,
          () => {
            if (needsCurrent && !current)
              return { field: 'current', message: 'Enter your current password.' }
            const problem = passwordProblem(next, [me.username, me.email])
            return problem ? { field: 'password', message: problem } : null
          },
          '/api/account/password',
          'POST',
          { current, next },
          ({ account }) => {
            setCurrent('')
            setNext('')
            setAccount(account)
            onDone?.()
          },
        )
      }
    >
      <Problem>{general}</Problem>
      {/* Tells password managers whose password this is. */}
      <input type="text" autoComplete="username" value={me.username} readOnly hidden />
      {needsCurrent ? (
        <FormField
          label="Current password"
          type={type}
          value={current}
          onValue={setCurrent}
          error={errorOf('current')}
          autoComplete="current-password"
        />
      ) : null}
      <FormField
        label="New password"
        type={type}
        value={next}
        onValue={setNext}
        error={errorOf('password')}
        hint={`At least ${PASSWORD_MIN} characters. Three or four unrelated words work well.`}
        autoComplete="new-password"
      />
      <ShowPassword shown={shown} onShown={setShown} />
      <button type="submit" className="btn-primary" disabled={busy}>
        {busy ? 'Saving…' : 'Save new password'}
      </button>
    </form>
  )
}

const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

function SignedInView({ me }: { me: Me }) {
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const summary = 'cursor-pointer text-lg font-semibold'

  async function signOut() {
    setBusy(true)
    const got = await send('/api/account/signout', 'POST', {})
    setBusy(false)
    if (got.ok) setAccount(null)
    else setStatus(got.error)
  }

  return (
    <div className="space-y-6">
      <section className="card space-y-4 p-5 sm:p-6" aria-labelledby="account-name">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="account-name" className="break-words text-3xl font-semibold outline-none">
              {me.username}
            </h2>
            <p className="mt-1 break-words text-sm text-soft">
              {me.email} · member since {longDate(me.joined)}
            </p>
          </div>
          <button type="button" className="btn-ghost" onClick={signOut} disabled={busy}>
            Sign out
          </button>
        </div>
        {me.owner ? (
          <Link href="/owner" className="btn-primary">
            Owner page
            {me.waiting ? ` (${me.waiting} waiting)` : ''}
          </Link>
        ) : null}
        <p role="status" className="text-sm font-medium empty:hidden">
          {status}
        </p>
      </section>

      <QuizStats />

      <section className="card space-y-3 p-5 sm:p-6" aria-labelledby="account-contribute">
        <h2 id="account-contribute" className="text-2xl font-semibold">
          Help keep the site right
        </h2>
        <p className="text-soft">
          Send in Mass and confession times, or a correction to any page, and see what became of
          what you sent.
        </p>
        <Link href="/contribute" className="btn-ghost">
          Contribute
        </Link>
      </section>

      <section className="card space-y-3 p-5 sm:p-6" aria-labelledby="account-questions">
        <h2 id="account-questions" className="text-2xl font-semibold">
          Questions and posts
        </h2>
        <p className="text-soft">Ask about the faith, share something you wrote, or reply.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/questions" className="btn-ghost">
            Read the questions
          </Link>
          <Link href="/questions?mine=1" className="btn-ghost">
            What you’ve written
          </Link>
        </div>
      </section>

      <details className="card p-5 sm:p-6">
        <summary className={summary}>Change password</summary>
        <div className="mt-4 max-w-md">
          <PasswordForm
            me={me}
            needsCurrent
            onDone={() => setStatus('Your password is changed. You’re signed out everywhere else.')}
          />
        </div>
      </details>

      {me.owner ? null : (
        <details className="card p-5 sm:p-6">
          <summary className={summary}>Delete my account</summary>
          <div className="mt-4 max-w-md">
            <DeleteForm />
          </div>
        </details>
      )}
    </div>
  )
}

function DeleteForm() {
  const [password, setPassword] = useState('')
  const { form, busy, submit, errorOf, general } = useSubmit()
  return (
    <form
      ref={form}
      noValidate
      className="space-y-4"
      onSubmit={(e) =>
        submit(
          e,
          () => (password ? null : { field: 'current', message: 'Enter your password.' }),
          '/api/account',
          'DELETE',
          { password },
          () => setAccount(null),
        )
      }
    >
      <p className="text-soft">
        This removes your username, email and everything kept with your account, at once and for
        good. What you wrote on the question board stays, without your name. If you don’t want that,{' '}
        <Link href="/questions?mine=1" className="text-link underline hover:no-underline">
          delete it first
        </Link>
        .
      </p>
      <Problem>{general}</Problem>
      <FormField
        label="Your password"
        type="password"
        value={password}
        onValue={setPassword}
        error={errorOf('current')}
        autoComplete="current-password"
      />
      <button type="submit" className="btn-ghost" disabled={busy}>
        {busy ? 'Deleting…' : 'Delete my account'}
      </button>
    </form>
  )
}
