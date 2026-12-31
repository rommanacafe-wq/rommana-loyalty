import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createGoogleSaveUrl } from '@/lib/wallet/google'

export async function GET(req: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return NextResponse.redirect(new URL('/auth/login', req.url))

  try {
    const url = await createGoogleSaveUrl(user.id)
    if (url) return NextResponse.redirect(url)
  } catch (error) {
    console.error('GOOGLE WALLET ERROR:', error)
  }

  return NextResponse.redirect(new URL('/dashboard?wallet=error', req.url))
}
