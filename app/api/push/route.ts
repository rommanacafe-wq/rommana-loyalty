import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

async function readRequest(req: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const body = await req.json().catch(() => ({}))
  const token = typeof body.token === 'string' && body.token.length <= 4096 ? body.token : ''
  // Left out when a phone only refreshes its token, so the customer's choice is kept.
  const news = typeof body.news === 'boolean' ? body.news : undefined
  const previous = typeof body.previous === 'string' ? body.previous : ''
  return { user, token, news, previous, platform: body.platform === 'ios' ? 'ios' : 'android' }
}

export async function POST(req: Request) {
  const { user, token, platform, news, previous } = await readRequest(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!token) return NextResponse.json({ error: 'Missing token' }, { status: 400 })

  const admin = createAdminClient()
  const { data: existing, error: readError } = await admin
    .from('push_tokens')
    .select('token, user_id, news_opt_in')
    .in('token', previous ? [token, previous] : [token])
    .eq('user_id', user.id)

  if (readError) {
    console.error('PUSH REGISTER ERROR:', readError)
    return NextResponse.json({ error: 'Could not turn on notifications' }, { status: 500 })
  }

  // A phone belongs to whoever logged in on it last, and starts without their opt-in.
  // When the phone's token changes, its old choice carries over.
  const newsOptIn = news ?? existing.some((row) => row.news_opt_in)

  const { error } = await admin.from('push_tokens').upsert({
    token,
    user_id: user.id,
    platform,
    news_opt_in: newsOptIn,
    updated_at: new Date().toISOString(),
  })

  if (error) {
    console.error('PUSH REGISTER ERROR:', error)
    return NextResponse.json({ error: 'Could not turn on notifications' }, { status: 500 })
  }
  if (previous && previous !== token) {
    await admin.from('push_tokens').delete().eq('token', previous).eq('user_id', user.id)
  }

  return NextResponse.json({ success: true, news: newsOptIn })
}

export async function DELETE(req: Request) {
  const { user, token } = await readRequest(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!token) return NextResponse.json({ error: 'Missing token' }, { status: 400 })

  const { error } = await createAdminClient()
    .from('push_tokens')
    .delete()
    .eq('token', token)
    .eq('user_id', user.id)

  if (error) {
    console.error('PUSH REMOVE ERROR:', error)
    return NextResponse.json({ error: 'Could not turn off notifications' }, { status: 500 })
  }
  return NextResponse.json({ success: true })
}
