import { getGoogleAccessToken } from '@/lib/google-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { pem } from '@/lib/wallet/config'

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'

function pushConfig() {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim()
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim()
  const privateKey = pem(process.env.FIREBASE_PRIVATE_KEY)

  return projectId && clientEmail && privateKey ? { projectId, clientEmail, privateKey } : null
}

export const isPushConfigured = () => !!pushConfig()

type Message = { title: string; body: string }

// Returns how many phones Firebase accepted the message for.
async function sendToTokens(tokens: string[], message: Message) {
  const config = pushConfig()
  if (!config || !tokens.length) return 0

  const accessToken = await getGoogleAccessToken(config, SCOPE)
  const admin = createAdminClient()

  async function sendOne(token: string) {
    try {
      const res = await fetch(
        `https://fcm.googleapis.com/v1/projects/${config!.projectId}/messages:send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token,
              notification: message,
              android: { priority: 'HIGH' },
              apns: { payload: { aps: { sound: 'default' } } },
            },
          }),
        }
      )

      if (res.ok) return true

      if (res.status === 404) {
        // The app was uninstalled from this phone.
        await admin.from('push_tokens').delete().eq('token', token)
      } else {
        console.error('Push failed:', res.status, await res.text())
      }
    } catch (error) {
      console.error('Push failed:', error)
    }
    return false
  }

  let reached = 0
  for (let i = 0; i < tokens.length; i += 50) {
    const results = await Promise.all(tokens.slice(i, i + 50).map(sendOne))
    reached += results.filter(Boolean).length
  }
  return reached
}

async function tokensFor(userId: string) {
  const { data, error } = await createAdminClient()
    .from('push_tokens')
    .select('token')
    .eq('user_id', userId)

  if (error) throw new Error(error.message)
  return data.map((row) => row.token as string)
}

// Notifies every phone the customer turned notifications on for.
// Never throws, so a notification problem can't break earning or redeeming.
export async function sendPush(userId: string, message: Message) {
  if (!pushConfig()) return 0

  try {
    return await sendToTokens(await tokensFor(userId), message)
  } catch (error) {
    console.error('Push failed:', error)
    return 0
  }
}

// Sends to every phone that opted in to news and offers.
export async function sendAnnouncement(message: Message) {
  const admin = createAdminClient()
  const tokens: string[] = []

  // Supabase returns at most 1,000 rows at a time.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from('push_tokens')
      .select('token')
      .eq('news_opt_in', true)
      .order('token')
      .range(from, from + 999)

    if (error) throw new Error(error.message)
    tokens.push(...data.map((row) => row.token as string))
    if (data.length < 1000) break
  }

  return sendToTokens(tokens, message)
}

export async function pushPointsEarned(userId: string, added: number, balance: number) {
  if (!pushConfig() || added <= 0) return

  const { data: unlocked } = await createAdminClient()
    .from('rewards')
    .select('title')
    .eq('is_active', true)
    .gt('points_required', balance - added)
    .lte('points_required', balance)
    .order('points_required', { ascending: false })
    .limit(1)
    .maybeSingle()

  const points = `${added} point${added === 1 ? '' : 's'}`

  await sendPush(
    userId,
    unlocked
      ? { title: `You unlocked: ${unlocked.title}`, body: `You earned ${points}. Your balance is ${balance}.` }
      : { title: `You earned ${points}`, body: `Your balance is ${balance}. See you again soon!` }
  )
}
