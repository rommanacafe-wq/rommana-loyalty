import { createHash } from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  MIN_PURCHASE,
  STARTS_AT,
  TREAT,
  TREAT_TYPE,
  VISITS_PER_PATTERN,
  countVisits,
} from '@/lib/tatreez'

type Client = ReturnType<typeof createAdminClient>

export async function loadVisits(supabase: Pick<Client, 'from'>, userId: string) {
  const { data, error } = await supabase
    .from('transactions')
    .select('created_at')
    .eq('user_id', userId)
    .eq('description', 'In-store purchase')
    .gte('amount', MIN_PURCHASE)
    .gte('created_at', STARTS_AT)

  if (error) throw new Error(`Tatreez visits failed: ${error.message}`)
  return countVisits(data ?? [])
}

// The same customer and pattern always give the same ID, so a treat can't be given twice.
function treatId(userId: string, pattern: number) {
  const hex = createHash('sha256').update(`tatreez:${userId}:${pattern}`).digest('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

// Call after a purchase is saved. Returns the treat's name if a pattern was just finished.
// Never throws, so a problem here can't stop staff adding points.
export async function giveTreatIfFinished(userId: string) {
  try {
    const admin = createAdminClient()
    const visits = await loadVisits(admin, userId)
    // Checked on every purchase, so a treat that failed to save is given next time.
    const finished = Math.floor(visits / VISITS_PER_PATTERN)
    if (finished === 0) return null

    const { error } = await admin.from('user_rewards').insert({
      id: treatId(userId, finished),
      user_id: userId,
      title: TREAT,
      description: 'Your treat for finishing a tatreez pattern.',
      status: 'available',
      reward_type: TREAT_TYPE,
      reward_source: 'tatreez_card',
      points_cost: 0,
    })

    // 23505 means it was already given.
    if (error) {
      if (error.code !== '23505') console.error('Tatreez treat failed:', error)
      return null
    }
    return TREAT
  } catch (error) {
    console.error('Tatreez treat failed:', error)
    return null
  }
}
