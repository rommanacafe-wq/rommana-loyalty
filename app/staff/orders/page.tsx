import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { StaffOrders } from './staff-orders'

export default async function StaffOrdersPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: staffUser } = await supabase
    .from('staff_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()
  if (!staffUser) redirect('/dashboard')

  return <StaffOrders />
}
