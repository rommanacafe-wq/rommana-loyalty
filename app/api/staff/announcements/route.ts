import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { canSendAnnouncements } from '@/lib/announcement-access'
import { createAdminClient } from '@/lib/supabase/admin'
import { isPushConfigured, sendAnnouncement, sendPush } from '@/lib/push'
import { MAX_BODY, MAX_TITLE } from '@/lib/announcements'

export const maxDuration = 60

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function getSender() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return user && (await canSendAnnouncements(supabase, user.id)) ? user : null
}

const notAllowed = () =>
  NextResponse.json({ error: 'This account can\'t send announcements.' }, { status: 403 })

export async function GET() {
  if (!(await getSender())) return notAllowed()

  const admin = createAdminClient()
  const [phones, recent] = await Promise.all([
    admin
      .from('push_tokens')
      .select('token', { count: 'exact', head: true })
      .eq('news_opt_in', true),
    admin
      .from('announcements')
      .select('id, title, body, phones_reached, created_at')
      .order('created_at', { ascending: false })
      .limit(10),
  ])

  if (phones.error || recent.error) {
    console.error('ANNOUNCEMENTS LOAD ERROR:', phones.error || recent.error)
    return NextResponse.json({ error: 'Could not load announcements' }, { status: 500 })
  }

  return NextResponse.json({
    ready: isPushConfigured(),
    phones: phones.count ?? 0,
    recent: recent.data,
  })
}

export async function POST(req: Request) {
  try {
    const user = await getSender()
    if (!user) return notAllowed()

    if (!isPushConfigured()) {
      return NextResponse.json({ error: 'Notifications are not set up yet.' }, { status: 503 })
    }

    const input = await req.json()
    const title = typeof input.title === 'string' ? input.title.trim() : ''
    const body = typeof input.body === 'string' ? input.body.trim() : ''

    if (!title || !body || title.length > MAX_TITLE || body.length > MAX_BODY) {
      return NextResponse.json(
        { error: `Add a title (up to ${MAX_TITLE} characters) and a message (up to ${MAX_BODY}).` },
        { status: 400 }
      )
    }

    if (input.test === true) {
      const reached = await sendPush(user.id, { title, body })
      return reached
        ? NextResponse.json({ success: true, reached })
        : NextResponse.json(
            { error: 'No phone to test on. Log in to the app with this account and turn on notifications.' },
            { status: 400 }
          )
    }

    if (typeof input.id !== 'string' || !UUID.test(input.id)) {
      return NextResponse.json({ error: 'Missing announcement id' }, { status: 400 })
    }

    const admin = createAdminClient()
    const { error: saveError } = await admin
      .from('announcements')
      .insert({ id: input.id, title, body, sent_by: user.id })

    if (saveError) {
      // 23505: this announcement was already saved, so it was already sent.
      if (saveError.code === '23505') {
        return NextResponse.json({ error: 'This announcement was already sent.' }, { status: 409 })
      }
      throw new Error(saveError.message)
    }

    const reached = await sendAnnouncement({ title, body })
    await admin.from('announcements').update({ phones_reached: reached }).eq('id', input.id)

    return NextResponse.json({ success: true, reached })
  } catch (error) {
    console.error('ANNOUNCEMENT ERROR:', error)
    return NextResponse.json(
      { error: 'Something went wrong. Check "Sent before" before trying again.' },
      { status: 500 }
    )
  }
}
