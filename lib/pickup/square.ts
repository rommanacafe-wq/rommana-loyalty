// Talks to the café's Square account. SQUARE_ACCESS_TOKEN is only ever used on the server.
export const SQUARE_LOCATION = 'LM82W42QD11ZD'

const BASE_URL = process.env.SQUARE_BASE_URL?.trim() || 'https://connect.squareup.com'

export const isSquareConfigured = () => !!process.env.SQUARE_ACCESS_TOKEN?.trim()

export class SquareError extends Error {
  constructor(
    readonly status: number,
    detail: string
  ) {
    super(`Square ${status}: ${detail}`)
  }
}

export async function square<T>(
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  body?: object,
  cacheSeconds?: number
): Promise<T> {
  const res = await fetch(`${BASE_URL}/v2${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.SQUARE_ACCESS_TOKEN?.trim()}`,
      'Content-Type': 'application/json',
      'Square-Version': '2026-12-16',
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
    ...(cacheSeconds ? { next: { revalidate: cacheSeconds } } : { cache: 'no-store' as const }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new SquareError(res.status, JSON.stringify(data.errors ?? data).slice(0, 500))
  }
  return data as T
}

export type Money = { amount: number; currency: string }
