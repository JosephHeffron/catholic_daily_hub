import { createHash, randomBytes } from 'node:crypto'
import {
  listAdd,
  listNewest,
  listRemove,
  listScores,
  listSize,
  storeDelete,
  storeGet,
  storeGetMany,
  storeSet,
} from '@/lib/store'
import { forgetSent, waitingCount } from '@/lib/contribute/sent'
import { forgetUnshown, forgetWriter, forOwnerCount } from '@/lib/board/posts'
import { hashPassword, pretendToVerify, temporaryPassword, verifyPassword } from './password'
import {
  emailProblem,
  normalizeEmail,
  passwordProblem,
  usernameProblem,
  type Me,
  type Member,
  type ResetRequest,
} from './rules'

// Unit 122: accounts, kept in the site's Redis database (lib/store.ts). SERVER ONLY.
//
//   user:<id>          the account (Account)
//   name:<username>    its id, by username in lower case
//   mail:<hash>        its id, by a hash of the email, so no key shows an address
//   users              every id, by the time it joined
//   resets             ids that asked for a new password, by the time they asked
//   stats:<id>         their quiz stats (stats.ts)
//   sent-by:<id>       what they sent in (lib/contribute/sent.ts)
//   posts-by:<id>      what they wrote on the question board (lib/board/posts.ts)
//   session:<hash>     a sign-in (Session), by a hash of the cookie's token

export type Account = {
  id: string
  username: string
  email: string
  /** The scrambled password (password.ts). */
  hash: string
  /** ISO time. */
  joined: string
  /** Goes up when the password changes or the account is blocked, which ends every sign-in. */
  version: number
  blocked?: boolean
  /** The owner approved something they wrote on the question board. */
  mayPost?: boolean
  /** A temporary password the owner made, and the ISO time it stops working. */
  temp?: { hash: string; until: string }
}

/** `temp`: signed in with the temporary password that works until this ISO time. */
type Session = { id: string; version: number; temp?: string }
export type SignedIn = { account: Account; mustChange: boolean }

export const SESSION_SECONDS = 30 * 24 * 3600
export const TEMP_DAYS = 3
/** How many members /owner lists, newest first. */
export const MEMBERS_SHOWN = 50

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')
const userKey = (id: string) => `user:${id}`
export const statsKey = (id: string) => `stats:${id}`
const nameKey = (username: string) => `name:${username.toLowerCase()}`
const mailKey = (email: string) => `mail:${sha256(normalizeEmail(email))}`
const sessionKey = (token: string) => `session:${sha256(token)}`

/** The owner's username, set in Vercel once their account exists. */
const ownerName = () => (process.env.OWNER_USERNAME ?? '').trim().toLowerCase()
export const isOwner = (account: Account) =>
  ownerName() !== '' && account.username.toLowerCase() === ownerName()

/** Whether what they write on the question board appears at once, or waits for the owner. */
export const mayPost = (account: Account) => account.mayPost === true || isOwner(account)

const day = (iso: string) => iso.slice(0, 10)
const byId = (id: string) => storeGet<Account>(userKey(id))

/**
 * Changes an account as it stands now, not as it was read earlier: scrambling a password takes a
 * moment, and a block or a deletion made meanwhile must not be undone. Null if it is gone.
 */
async function update(id: string, change: (now: Account) => Account): Promise<Account | null> {
  const now = await byId(id)
  if (!now) return null
  const next = change(now)
  return (await storeSet(userKey(id), next, { onlyExisting: true })) ? next : null
}

/** The temporary password, while it still works. */
const liveTemp = ({ temp }: Account) =>
  temp && temp.until > new Date().toISOString() ? temp : undefined
const withoutTemp = ({ temp: _temp, ...rest }: Account): Account => rest

export type Problem = { problem: string; field?: 'username' | 'email' | 'password' | 'current' }

export async function createAccount(input: {
  username: string
  email: string
  password: string
}): Promise<Account | Problem> {
  const username = input.username.trim()
  const email = normalizeEmail(input.email)
  const nameIssue = usernameProblem(username)
  if (nameIssue) return { problem: nameIssue, field: 'username' }
  const emailIssue = emailProblem(email)
  if (emailIssue) return { problem: emailIssue, field: 'email' }
  const passwordIssue = passwordProblem(input.password, [username, email])
  if (passwordIssue) return { problem: passwordIssue, field: 'password' }
  const account: Account = {
    id: `u${randomBytes(9).toString('hex')}`,
    username,
    email,
    hash: await hashPassword(input.password),
    joined: new Date().toISOString(),
    version: 1,
  }
  // Whoever held the owner's name would be the owner, so it can't be taken once the setting is
  // made. Checked here so that it takes as long to refuse as any other name.
  if (isOwner(account) || !(await storeSet(nameKey(username), account.id, { onlyNew: true })))
    return { problem: 'That username is taken. Choose another.', field: 'username' }
  if (!(await storeSet(mailKey(email), account.id, { onlyNew: true }))) {
    await storeDelete(nameKey(username))
    return {
      problem:
        'We couldn’t make an account with that email. If you already have one, sign in, or use “Forgot password?”.',
      field: 'email',
    }
  }
  await storeSet(userKey(account.id), account)
  await listAdd('users', Date.now(), account.id)
  return account
}

/** The account with this username or email, or null. */
export async function findAccount(who: string): Promise<Account | null> {
  const w = who.trim()
  if (!w) return null
  const id = await storeGet<string>(w.includes('@') ? mailKey(w) : nameKey(w))
  return id ? byId(id) : null
}

/** The account and whether it was the temporary password, or null if either is wrong. */
export async function checkSignIn(
  account: Account | null,
  password: string,
): Promise<{ account: Account; temp: boolean } | null> {
  if (!account) {
    await pretendToVerify(password)
    return null
  }
  if (await verifyPassword(password, account.hash)) {
    // They know their password after all, so a request for a new one is over.
    await listRemove('resets', account.id)
    if (account.temp) await update(account.id, withoutTemp)
    return { account, temp: false }
  }
  const temp = liveTemp(account)
  if (temp && (await verifyPassword(password, temp.hash))) return { account, temp: true }
  return null
}

/** Starts a sign-in and returns the token for the cookie; only its hash is stored. */
export async function startSession(account: Account, temp = false): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  const until = temp ? { temp: account.temp?.until ?? '' } : {}
  const session: Session = { id: account.id, version: account.version, ...until }
  await storeSet(sessionKey(token), session, { ttl: SESSION_SECONDS })
  return token
}

export async function sessionAccount(token: string): Promise<SignedIn | null> {
  const session = await storeGet<Session>(sessionKey(token))
  if (!session) return null
  const account = await byId(session.id)
  if (!account || account.blocked || account.version !== session.version) return null
  // A temporary sign-in ends with its password: when it expires, is replaced, or the real one is
  // used after all.
  const temporary = session.temp !== undefined
  if (temporary && liveTemp(account)?.until !== session.temp) return null
  return { account, mustChange: temporary }
}

export const endSession = (token: string) => storeDelete(sessionKey(token))

/**
 * Sets a new password and ends every sign-in. `current` is needed unless they signed in with
 * a temporary password.
 */
export async function changePassword(
  { account, mustChange }: SignedIn,
  current: string,
  next: string,
): Promise<Account | Problem> {
  if (!mustChange && !(await verifyPassword(current, account.hash)))
    return { problem: 'That isn’t your current password.', field: 'current' }
  const issue = passwordProblem(next, [account.username, account.email])
  if (issue) return { problem: issue, field: 'password' }
  const hash = await hashPassword(next)
  const updated = await update(account.id, (now) => ({
    ...withoutTemp(now),
    hash,
    version: now.version + 1,
  }))
  if (!updated) return { problem: 'This account no longer exists.' }
  await listRemove('resets', account.id)
  return updated
}

/** Deletes the account and everything kept about it, once the password is right. */
export async function deleteAccount(account: Account, password: string): Promise<Problem | null> {
  if (isOwner(account))
    return { problem: 'The owner’s account can’t be deleted here, or nobody could open /owner.' }
  if (!(await verifyPassword(password, account.hash)))
    return { problem: 'That isn’t your current password.', field: 'current' }
  await forgetSent(account.id)
  await forgetUnshown(account.id)
  await forgetWriter(account.id)
  await storeDelete(
    userKey(account.id),
    nameKey(account.username),
    mailKey(account.email),
    statsKey(account.id),
  )
  await listRemove('users', account.id)
  await listRemove('resets', account.id)
  return null
}

/** Flags the account for the owner. Says nothing about whether there was one. */
export async function askForReset(who: string): Promise<void> {
  const account = await findAccount(who)
  if (account && !account.blocked) await listAdd('resets', Date.now(), account.id)
}

/** How much waits for the owner on /owner, of each kind. */
export async function waitingForOwner() {
  const [resets, sent, posts] = await Promise.all([
    listSize('resets'),
    waitingCount(),
    forOwnerCount(),
  ])
  return { resets, sent, posts }
}

export async function describe({ account, mustChange }: SignedIn): Promise<Me> {
  const owner = isOwner(account)
  const waits = owner && !mustChange ? await waitingForOwner() : null
  return {
    username: account.username,
    email: account.email,
    joined: day(account.joined),
    owner,
    mustChange,
    mayPost: mayPost(account),
    ...(waits ? { waiting: waits.resets + waits.sent + waits.posts } : {}),
  }
}

// ——— For the owner (/owner) ———

const member = (a: Account): Member => ({
  id: a.id,
  username: a.username,
  email: a.email,
  joined: day(a.joined),
  blocked: a.blocked === true,
  owner: isOwner(a),
})

const accountsOf = async (ids: string[]) =>
  (await storeGetMany<Account>(ids.map(userKey))).filter((a): a is Account => a !== null)

export async function resetRequests(): Promise<ResetRequest[]> {
  return (await accountsOf(await listNewest('resets', MEMBERS_SHOWN))).map((a) => ({
    ...member(a),
    tempUntil: liveTemp(a)?.until,
  }))
}

export const memberCount = () => listSize('users')

export async function members(): Promise<{ total: number; newest: Member[] }> {
  const [total, ids] = await Promise.all([memberCount(), listNewest('users', MEMBERS_SHOWN)])
  return { total, newest: (await accountsOf(ids)).map(member) }
}

/** When the newest accounts were made, for the owner's statistics (lib/analytics). */
export const joinTimes = async (): Promise<Date[]> =>
  (await listScores('users', 1000)).map((ms) => new Date(ms))

export const findMember = async (who: string): Promise<Member | null> => {
  const account = await findAccount(who)
  return account ? member(account) : null
}

/** Makes a temporary password for the owner to email: shown once, stored only scrambled. */
export async function makeTemporaryPassword(
  id: string,
): Promise<{ password: string; until: string } | null> {
  const account = await byId(id)
  if (!account || account.blocked) return null
  const password = temporaryPassword()
  const until = new Date(Date.now() + TEMP_DAYS * 24 * 3600 * 1000).toISOString()
  const hash = await hashPassword(password)
  return (await update(id, (now) => ({ ...now, temp: { hash, until } })))
    ? { password, until }
    : null
}

/** Takes a request off the list; the account stays as it is. */
export const dismissReset = (id: string) => listRemove('resets', id)

/** Usernames by account id. Ids whose account is gone are left out. */
export const usernames = async (ids: string[]): Promise<Map<string, string>> =>
  new Map((await accountsOf([...new Set(ids)])).map((a) => [a.id, a.username]))

/**
 * The names to show on the question board, by account id: null for someone who is blocked, whose
 * words aren't shown. Ids whose account is gone are left out.
 */
export const authors = async (ids: string[]): Promise<Map<string, string | null>> =>
  new Map((await accountsOf([...new Set(ids)])).map((a) => [a.id, a.blocked ? null : a.username]))

/** From now on, what this member writes on the question board appears at once. */
export const letPost = async (id: string): Promise<void> => {
  await update(id, (now) => ({ ...now, mayPost: true }))
}

/**
 * Blocks or unblocks a member. Blocking ends their sign-ins, removes what they sent in, and
 * takes what they wrote off the question board while it lasts. The owner can't be blocked.
 */
export async function setBlocked(id: string, blocked: boolean): Promise<Member | null> {
  const account = await byId(id)
  if (!account || isOwner(account)) return null
  const updated = await update(id, (now) => ({
    ...now,
    blocked,
    version: now.version + (blocked ? 1 : 0),
  }))
  if (blocked) {
    await listRemove('resets', id)
    await forgetSent(id)
    await forgetUnshown(id)
  }
  return updated && member(updated)
}
