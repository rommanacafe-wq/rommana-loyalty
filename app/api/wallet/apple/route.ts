import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createApplePass } from '@/lib/wallet/apple'

export async function GET(req: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return NextResponse.redirect(new URL('/auth/login', req.url))

  try {
    const pass = await createApplePass(user.id)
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
