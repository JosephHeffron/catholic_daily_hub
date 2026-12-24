import { randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto'

// Passwords are stored only as salted scrypt hashes (Node's own; OWASP's settings), so nobody,
// the owner included, can read one. SERVER ONLY.

const LOG_N = 15
const R = 8
const P = 3
const LENGTH = 32

function derive(password: string, salt: Buffer, logN: number, r: number, p: number, len: number) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password.normalize('NFKC'),
      salt,
      len,
      { N: 2 ** logN, r, p, maxmem: 256 * 2 ** logN * r },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  )
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await derive(password, salt, LOG_N, R, P, LENGTH)
  return ['scrypt', LOG_N, R, P, salt.toString('base64url'), key.toString('base64url')].join('$')
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [kind, logN, r, p, salt, key] = stored.split('$')
  if (kind !== 'scrypt' || !key) return false
  const want = Buffer.from(key, 'base64url')
  const got = await derive(
    password,
    Buffer.from(salt, 'base64url'),
    Number(logN),
    Number(r),
    Number(p),
    want.length,
  )
  return timingSafeEqual(got, want)
}

/** Takes as long as checking a real password, so a wrong name can't be told from a wrong password. */
export async function pretendToVerify(password: string): Promise<false> {
  await derive(password, Buffer.alloc(16), LOG_N, R, P, LENGTH)
  return false
}

// No 0/o, 1/i/l or vowels, so it is easy to copy by hand and never spells a word.
const ALPHABET = 'bcdfghjkmnpqrstvwxz23456789'

/** A temporary password for the owner to email, such as "k7xmq-4tzbn-w9hds". */
export function temporaryPassword(): string {
  const group = () => Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
  return [group(), group(), group()].join('-')
}
