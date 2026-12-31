import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { syncGoogleWalletPoints } from '@/lib/wallet/google'

// Called after a customer redeems from their own phone.
export async function POST() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await syncGoogleWalletPoints(user.id)
  return NextResponse.json({ success: true })
}
