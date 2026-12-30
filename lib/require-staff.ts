import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Returns an error response if the caller is not signed-in staff, otherwise null.
export async function requireStaff() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: staffUser } = await supabase
    .from('staff_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!staffUser) {
    return NextResponse.json({ error: 'Staff access required' }, { status: 403 })
  }

  return null
}
