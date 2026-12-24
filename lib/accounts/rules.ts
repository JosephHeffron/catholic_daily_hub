// What a username, an email and a password may be. Pure and safe in client components, so the
// form and the server (lib/accounts/accounts.ts) check the same rules.

export const USERNAME_MIN = 3
export const USERNAME_MAX = 20
export const PASSWORD_MIN = 10
export const PASSWORD_MAX = 128
export const EMAIL_MAX = 254

/** Names that would pass for the site itself or a person in charge of it. */
const RESERVED =
  /^(admin(istrator)?|owner|mod(erator)?|staff|support|help|root|system|site|webmaster|official|catholic[-_]?daily[-_]?hub|deleted([-_]?member)?|anonymous)$/i

/** Long enough, but among the first an attacker tries. */
const COMMON =
  /^(password\d*|1234567890?\d*|0123456789|qwertyuiop\d*|q1w2e3r4t5|1q2w3e4r5t|iloveyou\d*|letmein\d*|abcdefghij|catholicdailyhub)$/i

/** What is wrong with a username, in words for the visitor, or null. */
export function usernameProblem(name: string): string | null {
  if (name.length < USERNAME_MIN || name.length > USERNAME_MAX)
    return `Choose a username of ${USERNAME_MIN} to ${USERNAME_MAX} characters.`
  if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(name))
    return 'Start your username with a letter, and use only letters, numbers, - and _.'
  if (RESERVED.test(name)) return 'That username is kept for the site. Choose another.'
  return null
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase()

export function emailProblem(email: string): string | null {
  const e = normalizeEmail(email)
  // Plain letters only (nearly every address): others may not survive the owner's email app.
  if (
    /[^!-~]/.test(e) ||
    e.length > EMAIL_MAX ||
    !/^[^@<>()[\],;:"\\]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(e)
  )
    return 'Enter an email address, such as name@example.com.'
  return null
}

/** `known` is what others may know of the person: the password can't be one of them. */
export function passwordProblem(password: string, known: string[] = []): string | null {
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`
  if (password.length > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters.`
  const p = password.trim().toLowerCase()
  if (COMMON.test(p) || new Set(p).size < 4)
    return 'That password is too easy to guess. Try three or four unrelated words.'
  if (known.some((k) => k && (p === k.toLowerCase() || p === k.toLowerCase().split('@')[0])))
    return 'Your password can’t be your username or email.'
  return null
}

/** What the browser is told about the signed-in account. */
export type Me = {
  username: string
  email: string
  /** YYYY-MM-DD */
  joined: string
  owner: boolean
  /** Signed in with a temporary password: a new one must be chosen first. */
  mustChange: boolean
  /** What they write on the question board appears at once, without waiting for the owner. */
  mayPost: boolean
  /** For the owner: how many things wait on /owner. */
  waiting?: number
}

/** A member as /owner lists them. */
export type Member = {
  id: string
  username: string
  email: string
  joined: string
  blocked: boolean
  /** The owner's own account, which can't be blocked. */
  owner: boolean
}

/** A forgotten password waiting for the owner. */
export type ResetRequest = Member & {
  /** ISO time until which the temporary password works, once one is made. */
  tempUntil?: string
}
