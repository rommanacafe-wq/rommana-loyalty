import { redirect } from 'next/navigation'
import { canSendAnnouncements } from '@/lib/announcement-access'
import { createClient } from '@/lib/supabase/server'
import { AnnouncementForm } from './announcement-form'

export default async function AnnouncementsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  if (!(await canSendAnnouncements(supabase, user.id))) redirect('/dashboard')

  return <AnnouncementForm />
}
