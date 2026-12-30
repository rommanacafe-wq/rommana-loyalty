import { createSign } from 'crypto'

export type ServiceAccount = { clientEmail: string; privateKey: string }

export function signJwt(claims: object, privateKey: string) {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const body = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode(claims)}`
  const signature = createSign('RSA-SHA256').update(body).sign(privateKey, 'base64url')
  return `${body}.${signature}`
}

const tokens = new Map<string, { value: string; expiresAt: number }>()

export async function getGoogleAccessToken(account: ServiceAccount, scope: string) {
  const now = Math.floor(Date.now() / 1000)
  const key = `${account.clientEmail} ${scope}`
  const cached = tokens.get(key)
  if (cached && cached.expiresAt > now + 60) return cached.value

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: signJwt(
        {
          iss: account.clientEmail,
          scope,
          aud: 'https://oauth2.googleapis.com/token',
          iat: now,
          exp: now + 3600,
        },
        account.privateKey
      ),
    }),
  })

  if (!res.ok) throw new Error(`Google token request failed: ${res.status} ${await res.text()}`)

  const data = await res.json()
  tokens.set(key, { value: data.access_token, expiresAt: now + data.expires_in })
  return data.access_token as string
}
