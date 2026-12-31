import { NextResponse, after } from 'next/server'
import { requireStaff } from '@/lib/require-staff'
import { createAdminClient } from '@/lib/supabase/admin'
import { syncGoogleWalletPoints } from '@/lib/wallet/google'
import { sendPush } from '@/lib/push'

export async function POST(req: Request) {
  try {
    const denied = await requireStaff()
    if (denied) return denied

    const supabase = createAdminClient()

    const { userId, rewardId } = await req.json()

    if (!userId || !rewardId) {
      return NextResponse.json({ error: 'Missing userId or rewardId' }, { status: 400 })
    }

    const { data: reward, error: rewardError } = await supabase
      .from('rewards')
      .select('id, title, description, points_required, category, is_active')
      .eq('id', rewardId)
      .eq('is_active', true)
      .single()

    if (rewardError || !reward) {
      return NextResponse.json({ error: 'Reward not found' }, { status: 404 })
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, points_balance')
      .eq('id', userId)
      .single()

    if (profileError || !profile) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
    }

    const currentPoints = Number(profile.points_balance || 0)
    const cost = Number(reward.points_required || 0)

    if (currentPoints < cost) {
      return NextResponse.json(
        { error: 'Customer does not have enough points' },
        { status: 400 }
      )
    }

    // Save the reward record first, so a failure here never costs the customer points.
    const { data: userReward, error: userRewardError } = await supabase
      .from('user_rewards')
      .insert({
        user_id: userId,
        title: reward.title,
        description: reward.description,
        status: 'redeemed',
        reward_type: reward.category,
        redeemed_at: new Date().toISOString(),
        reward_source: 'staff_points_redemption',
        points_cost: cost,
      })
      .select('id')
      .single()

    if (userRewardError || !userReward) {
      return NextResponse.json(
        { error: userRewardError?.message || 'Failed to save reward' },
        { status: 500 }
      )
    }

    // The update_points_on_transaction trigger subtracts the points.
    // Do not update profiles.points_balance here, or the customer is charged twice.
    const { error: transactionError } = await supabase.from('transactions').insert({
      user_id: userId,
      description: `Redeemed: ${reward.title}`,
      points_earned: -cost,
      amount: 0,
    })

    if (transactionError) {
      const { error: undoError } = await supabase
        .from('user_rewards')
        .delete()
        .eq('id', userReward.id)

      if (undoError) {
        console.error('Could not remove unpaid reward record:', userReward.id, undoError)
      }

      return NextResponse.json({ error: transactionError.message }, { status: 500 })
    }

    const { data: updatedProfile } = await supabase
      .from('profiles')
      .select('points_balance')
      .eq('id', userId)
      .single()

    const newBalance = Number(updatedProfile?.points_balance ?? currentPoints - cost)

    after(() =>
      Promise.all([
        syncGoogleWalletPoints(userId),
        sendPush(userId, {
          title: `Enjoy your ${reward.title}!`,
          body: `You used ${cost} points. Your balance is ${newBalance}.`,
        }),
      ])
    )

    return NextResponse.json({
      success: true,
      newPointsBalance: newBalance,
      pointsDeducted: cost,
      rewardTitle: reward.title,
    })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Server error' },
      { status: 500 }
    )
  }
}