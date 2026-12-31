import { createAdminClient } from '@/lib/supabase/admin'

export const SITE_URL = 'https://rewards.rommana.ca'

// 569 Lancaster St W, Kitchener. Phones show the wallet card when someone is close by.
// Update this if the café moves. Saved Google cards follow; iPhone cards must be added again.
export const CAFE_LOCATION = { latitude: 43.4795808, longitude: -80.4849979 }

export type WalletMember = {
  id: string
  name: string
  loyaltyCode: string
  points: number
  // Same text as the QR on the dashboard, so the staff scanner reads it unchanged.
  qrValue: string
}

export async function getWalletMember(userId: string): Promise<WalletMember> {
  const { data, error } = await createAdminClient()
    .from('profiles')
    .select('first_name, last_name, loyalty_code, points_balance')
    .eq('id', userId)
    .single()

  if (error || !data) {
    throw new Error(`Wallet: profile not found for ${userId}`)
  }

  const loyaltyCode = data.loyalty_code || `RMNA-${userId.slice(0, 8).toUpperCase()}`

  return {
    id: userId,
    name: `${data.first_name || ''} ${data.last_name || ''}`.trim() || 'Rommana Member',
    loyaltyCode,
    points: data.points_balance || 0,
    qrValue: `userId=${userId}&code=${loyaltyCode}`,
  }
}
