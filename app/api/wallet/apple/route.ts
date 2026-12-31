import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createApplePass } from '@/lib/wallet/apple'
import { readPassToken } from '@/lib/wallet/pass-link'

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get('token')
  let userId = token ? readPassToken(token) : null

  if (!token) {
    const supabase = await createClient()
    const { data } = await supabase.auth.getUser()
    userId = data.user?.id ?? null
  }

  if (!userId) return NextResponse.redirect(new URL('/auth/login', req.url))

  try {
    const pass = await createApplePass(userId)
    if (pass) {
      return new NextResponse(new Uint8Array(pass), {
        headers: {
          'Content-Type': 'application/vnd.apple.pkpass',
          'Content-Disposition': 'inline; filename="rommana-rewards.pkpass"',
          'Cache-Control': 'private, no-store',
        },
      })
    }
  } catch (error) {
    console.error('APPLE WALLET ERROR:', error)
  }

  return NextResponse.redirect(new URL('/dashboard?wallet=error', req.url))
}
