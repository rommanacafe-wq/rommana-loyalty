import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { expireGoogleWalletCard } from '@/lib/wallet/google'

export async function POST(req: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { confirm } = await req.json()
    if (confirm !== 'DELETE') {
      return NextResponse.json({ error: 'Type DELETE to confirm.' }, { status: 400 })
    }

    const admin = createAdminClient()
    const { data: staffUser, error: staffError } = await admin
      .from('staff_users')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (staffError) throw new Error(staffError.message)
    if (staffUser) {
      return NextResponse.json(
        { error: 'Staff accounts must be removed by the café owner.' },
        { status: 403 }
      )
    }

    // Database rules remove the profile, points, purchases, rewards and phone tokens with it.
    const { error } = await admin.auth.admin.deleteUser(user.id)
    if (error) throw new Error(error.message)

    await expireGoogleWalletCard(user.id)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('ACCOUNT DELETE ERROR:', error)
    return NextResponse.json(
      { error: 'We could not delete your account. Please try again.' },
      { status: 500 }
    )
  }
}
