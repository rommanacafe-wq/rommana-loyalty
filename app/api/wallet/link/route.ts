import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { appleWalletConfig } from '@/lib/wallet/config'
import { createGoogleSaveUrl } from '@/lib/wallet/google'
import { createPassToken } from '@/lib/wallet/pass-link'

// Used by the phone app, which opens the returned link outside its own window.
export async function POST(req: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { wallet } = await req.json()
    let url: string | null = null

    if (wallet === 'google') {
      url = await createGoogleSaveUrl(user.id)
    } else if (wallet === 'apple' && appleWalletConfig()) {
      const link = new URL('/api/wallet/apple', req.url)
      link.searchParams.set('token', createPassToken(user.id))
      url = link.toString()
    }

    if (!url) return NextResponse.json({ error: 'Wallet not available' }, { status: 404 })
    return NextResponse.json({ url })
  } catch (error) {
    console.error('WALLET LINK ERROR:', error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
