import { NextResponse, after } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { openBox } from '@/lib/tatreez-visits'
import { syncGoogleWalletPoints } from '@/lib/wallet/google'

export async function POST() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return NextResponse.json({ error: 'Not logged in' }, { status: 401 })

  try {
    const gift = await openBox(user.id)
    if (!gift) return NextResponse.json({ error: 'No box to open yet' }, { status: 400 })
    if (gift.points) after(() => syncGoogleWalletPoints(user.id))
    return NextResponse.json(gift)
  } catch (error) {
    console.error('SURPRISE BOX ERROR:', error)
    return NextResponse.json({ error: 'Could not open the box' }, { status: 500 })
  }
}
