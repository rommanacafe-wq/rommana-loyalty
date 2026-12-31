import { isSquareConfigured } from '@/lib/pickup/square'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export type PickupMode = 'staff_only' | 'open' | 'paused'

// Null until Square is connected and scripts/010 has run, which keeps ordering hidden.
export async function getPickupMode(): Promise<PickupMode | null> {
  if (!isSquareConfigured()) return null
  const { data } = await createAdminClient().from('pickup_settings').select('mode').maybeSingle()
  return data?.mode ?? null
}

export const canSeeOrdering = (mode: PickupMode | null, isStaff: boolean) =>
  !!mode && (mode !== 'staff_only' || isStaff)

// The signed-in customer, if they may order. For API routes.
export async function getOrderingUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.', status: 401 } as const

  const [mode, { data: staffUser }] = await Promise.all([
    getPickupMode(),
    supabase.from('staff_users').select('user_id').eq('user_id', user.id).maybeSingle(),
  ])
  if (!canSeeOrdering(mode, !!staffUser)) {
    return { error: 'Pickup ordering is not open yet.', status: 403 } as const
  }
  if (mode === 'paused') {
    return { error: 'We have paused pickup orders for now. Please try again later.', status: 409 } as const
  }
  return { user }
}
