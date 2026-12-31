import { after } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { syncGoogleWalletPoints } from '@/lib/wallet/google'
import { pushPointsEarned, sendPush } from '@/lib/push'
import { justFinishedPattern, type VisitKind } from '@/lib/tatreez-visits'

// Adds the points for a purchase: 1 point per $1, before tax. Returns null if there is no such
// customer.
export async function recordPurchase(userId: string, amount: number, description: VisitKind) {
  const supabaseAdmin = createAdminClient()
  const pointsToAdd = Math.floor(amount)

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, points_balance, total_points_earned')
    .eq('id', userId)
    .single()

  if (profileError || !profile) return null

  const { error: transactionError } = await supabaseAdmin.from('transactions').insert({
    user_id: userId,
    description,
    amount,
    points_earned: pointsToAdd,
  })

  if (transactionError) throw new Error(transactionError.message)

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

  const finishedPattern = await justFinishedPattern(userId, amount)

  after(() =>
    Promise.all([
      syncGoogleWalletPoints(userId),
      pushPointsEarned(userId, pointsToAdd, newBalance),
      finishedPattern &&
        sendPush(userId, {
          title: 'Your last stitch is ready',
          body: 'Open the app to finish your tatreez and open your surprise box.',
        }),
    ])
  )

  return {
    pointsAdded: pointsToAdd,
    finishedPattern,
    newPointsBalance: newBalance,
    newTotalPointsEarned:
      updatedProfile?.total_points_earned ??
      Number(profile.total_points_earned || 0) + pointsToAdd,
  }
}
