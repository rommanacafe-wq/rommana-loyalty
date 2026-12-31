import { createHmac, timingSafeEqual } from 'crypto'

// The iPhone app opens the card in a Safari window that isn't logged in,
// so it gets a link that only works for this customer and only for a few minutes.
const LIFETIME_SECONDS = 5 * 60

function sign(value: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY')
  return createHmac('sha256', secret).update(`wallet-pass-link:${value}`).digest()
}

export function createPassToken(userId: string) {
  const value = `${userId}.${Math.floor(Date.now() / 1000) + LIFETIME_SECONDS}`
  return `${value}.${sign(value).toString('base64url')}`
}

export function readPassToken(token: string) {
  const [userId, expiresAt, signature] = token.split('.')
  if (!userId || !expiresAt || !signature) return null

  const given = Buffer.from(signature, 'base64url')
  const expected = sign(`${userId}.${expiresAt}`)
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null

  return Number(expiresAt) > Date.now() / 1000 ? userId : null
}
