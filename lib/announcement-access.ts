import { createClient } from '@/lib/supabase/server'

// Announcements have their own list of people. Being staff is not enough.
export async function canSendAnnouncements(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
) {
  const { data } = await supabase
    .from('announcement_admins')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle()

  return !!data
}
