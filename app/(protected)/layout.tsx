import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { canSendAnnouncements } from '@/lib/announcement-access'
import { canSeeOrdering, getPickupMode } from '@/lib/pickup/access'
import { NavHeader } from '@/components/nav-header'

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('first_name, last_name')
    .eq('id', user.id)
    .single()

  const { data: staffUser } = await supabase
    .from('staff_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()

  const canAnnounce = await canSendAnnouncements(supabase, user.id)

  const canOrder = canSeeOrdering(await getPickupMode(), !!staffUser)

  const userName = profile
    ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || user.email
    : user.email

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <NavHeader
        userName={userName}
        isStaff={!!staffUser}
        canAnnounce={canAnnounce}
        canOrder={canOrder}
      />
      <main className="flex-1">{children}</main>
    </div>
  )
}