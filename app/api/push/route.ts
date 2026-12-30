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
  return { user, token, platform: body.platform === 'ios' ? 'ios' : 'android' }
}

export async function POST(req: Request) {
  const { user, token, platform } = await readRequest(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!token) return NextResponse.json({ error: 'Missing token' }, { status: 400 })

  // A phone belongs to whoever logged in on it last.
  const { error } = await createAdminClient().from('push_tokens').upsert({
    token,
    user_id: user.id,
    platform,
    updated_at: new Date().toISOString(),
  })

  if (error) {
    console.error('PUSH REGISTER ERROR:', error)
    return NextResponse.json({ error: 'Could not turn on notifications' }, { status: 500 })
  }
  return NextResponse.json({ success: true })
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
