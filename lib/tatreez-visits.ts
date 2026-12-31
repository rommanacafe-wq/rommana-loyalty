import { createHash } from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  GIFT_TYPE,
  MIN_PURCHASE,
  STARTS_AT,
  VISITS_PER_PATTERN,
  countVisits,
  getGift,
} from '@/lib/tatreez'

// The purchases that count as a café visit.
const VISIT_KINDS = ['In-store purchase', 'Pickup order'] as const
export type VisitKind = (typeof VISIT_KINDS)[number]

type Client = Pick<ReturnType<typeof createAdminClient>, 'from'>

async function loadPurchases(supabase: Client, userId: string) {
  const { data, error } = await supabase
    .from('transactions')
    .select('created_at')
    .eq('user_id', userId)
    .in('description', VISIT_KINDS)
    .gte('amount', MIN_PURCHASE)
    .gte('created_at', STARTS_AT)

  if (error) throw new Error(`Tatreez visits failed: ${error.message}`)
  return (data ?? []) as { created_at: string }[]
}

export async function loadTatreez(supabase: Client, userId: string) {
  const [purchases, { count, error }] = await Promise.all([
    loadPurchases(supabase, userId),
    supabase
      .from('user_rewards')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('reward_type', GIFT_TYPE),
  ])

  if (error) throw new Error('Tatreez gifts failed')
  return { visits: countVisits(purchases), boxesOpened: count ?? 0 }
}

// True if the purchase staff just added finished a pattern.
// Never throws, so a problem here can't stop staff adding points.
export async function justFinishedPattern(userId: string, amount: number) {
  if (amount < MIN_PURCHASE) return false
  try {
    const purchases = await loadPurchases(createAdminClient(), userId)
    const visits = countVisits(purchases)
    // A second purchase on the same day adds no visit, so it finishes nothing.
    const newest = purchases.reduce((a, b) => (a.created_at > b.created_at ? a : b))
    const visitsBefore = countVisits(purchases.filter((purchase) => purchase !== newest))
    return visits > visitsBefore && visits % VISITS_PER_PATTERN === 0
  } catch (error) {
    console.error('Tatreez check failed:', error)
    return false
  }
}

// The same customer and box always give the same ID, so a box can't be opened twice.
function boxId(userId: string, box: number) {
  const hex = createHash('sha256').update(`tatreez:${userId}:${box}`).digest('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

// Opens the customer's next box. Returns null if they haven't earned one.
export async function openBox(userId: string) {
  const admin = createAdminClient()
  const { visits, boxesOpened } = await loadTatreez(admin, userId)
  const box = boxesOpened + 1
  if (box > Math.floor(visits / VISITS_PER_PATTERN)) return null

  const gift = getGift(box)
  const id = boxId(userId, box)
  const { error } = await admin.from('user_rewards').insert({
    id,
    user_id: userId,
    title: gift.title,
    description: 'From your tatreez surprise box.',
    reward_type: GIFT_TYPE,
    reward_source: 'tatreez_card',
    points_cost: 0,
    // Points are added straight away, so there is nothing left to use at the counter.
    status: gift.points ? 'redeemed' : 'available',
    redeemed_at: gift.points ? new Date().toISOString() : null,
  })

  // 23505 means two taps arrived together. The other one is giving the gift.
  if (error?.code === '23505') return gift
  if (error) throw new Error(`Surprise box failed: ${error.message}`)

  if (gift.points) {
    // The update_points_on_transaction trigger adds the points to the profile.
    const { error: pointsError } = await admin.from('transactions').insert({
      user_id: userId,
      description: 'Tatreez surprise box',
      amount: 0,
      points_earned: gift.points,
    })

    if (pointsError) {
      // Close the box again, so they can try once more.
      await admin.from('user_rewards').delete().eq('id', id)
      throw new Error(`Surprise box points failed: ${pointsError.message}`)
    }
  }

  return gift
}
