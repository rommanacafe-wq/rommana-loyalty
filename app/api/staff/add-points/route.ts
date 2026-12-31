import { NextResponse, after } from 'next/server'
import { requireStaff } from '@/lib/require-staff'
import { createAdminClient } from '@/lib/supabase/admin'
import { syncGoogleWalletPoints } from '@/lib/wallet/google'
import { pushPointsEarned, sendPush } from '@/lib/push'
import { giveTreatIfFinished } from '@/lib/tatreez-visits'

export async function POST(req: Request) {
  try {
    const denied = await requireStaff()
    if (denied) return denied

    const supabaseAdmin = createAdminClient()
    const { userId, amountSpent } = await req.json()

    if (!userId || amountSpent === undefined || amountSpent === null) {
      return NextResponse.json({ error: 'Missing data' }, { status: 400 })
    }

    const amount = Number(amountSpent)
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 })
    }

    const pointsToAdd = Math.floor(amount)

    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, points_balance, total_points_earned')
      .eq('id', userId)
      .single()

    if (profileError || !profile) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
    }

    const { error: transactionError } = await supabaseAdmin
      .from('transactions')
      .insert({
        user_id: userId,
        description: 'In-store purchase',
        amount,
        points_earned: pointsToAdd,
      })

    if (transactionError) {
      return NextResponse.json({ error: transactionError.message }, { status: 500 })
    }

    // The update_points_on_transaction trigger has already added the points.
    // Do not update profiles.points_balance here.
    const { data: updatedProfile, error: balanceError } = await supabaseAdmin
      .from('profiles')
      .select('points_balance, total_points_earned')
      .eq('id', userId)
      .single()

    if (balanceError) {
      console.error('Points added, but reading the new balance failed:', balanceError)
    }

    const newBalance =
      updatedProfile?.points_balance ?? Number(profile.points_balance || 0) + pointsToAdd

    const tatreezTreat = await giveTreatIfFinished(userId)

    after(() =>
      Promise.all([
        syncGoogleWalletPoints(userId),
        pushPointsEarned(userId, pointsToAdd, newBalance),
        tatreezTreat &&
          sendPush(userId, {
            title: 'Your last stitch is ready',
            body: `Open the app to finish your tatreez. You earned a ${tatreezTreat.toLowerCase()}!`,
          }),
      ])
    )

    return NextResponse.json({
      success: true,
      pointsAdded: pointsToAdd,
      tatreezTreat,
      newPointsBalance: newBalance,
      newTotalPointsEarned:
        updatedProfile?.total_points_earned ??
        Number(profile.total_points_earned || 0) + pointsToAdd,
    })
  } catch (error) {
    console.error('ADD POINTS API ERROR:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Server error' },
      { status: 500 }
    )
  }
}
