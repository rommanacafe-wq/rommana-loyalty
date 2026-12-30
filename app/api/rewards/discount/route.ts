import { randomInt } from 'crypto'
import { NextResponse, after } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { syncGoogleWalletPoints } from '@/lib/wallet/google'
import { MIN_DISCOUNT_POINTS, discountDollars } from '@/lib/discount'

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function createCode() {
  let code = ''
  for (let i = 0; i < 6; i++) code += CODE_CHARS[randomInt(CODE_CHARS.length)]
  return `DISC-${code}`
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { points } = await req.json()

    if (!Number.isInteger(points) || points < MIN_DISCOUNT_POINTS) {
      return NextResponse.json(
        { error: `Please choose at least ${MIN_DISCOUNT_POINTS} points.` },
        { status: 400 }
      )
    }

    const admin = createAdminClient()

    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .select('points_balance')
      .eq('id', user.id)
      .single()

    if (profileError || !profile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
    }

    if (Number(profile.points_balance || 0) < points) {
      return NextResponse.json({ error: 'You do not have enough points.' }, { status: 400 })
    }

    const amount = discountDollars(points)
    const code = createCode()
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 30)

    // The deduct_points_on_redemption trigger subtracts the points.
    // Do not update profiles.points_balance here.
    const { error: redemptionError } = await admin.from('redemptions').insert({
      user_id: user.id,
      reward_id: null,
      reward_name: `$${amount} off`,
      reward_description: `Discount for ${points} points`,
      points_spent: points,
      redemption_code: code,
      status: 'pending',
      expires_at: expiresAt.toISOString(),
    })

    if (redemptionError) {
      console.error('Discount redemption error:', redemptionError)
      return NextResponse.json(
        { error: 'Unable to create your discount. Please try again.' },
        { status: 500 }
      )
    }

    after(() => syncGoogleWalletPoints(user.id))

    return NextResponse.json({ success: true, code, amount })
  } catch (error) {
    console.error('DISCOUNT API ERROR:', error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
