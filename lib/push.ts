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

// Notifies every phone the customer turned notifications on for.
// Never throws, so a notification problem can't break earning or redeeming.
export async function sendPush(userId: string, message: { title: string; body: string }) {
  const config = pushConfig()
  if (!config) return

  try {
    const admin = createAdminClient()
    const { data: devices, error } = await admin
      .from('push_tokens')
      .select('token')
      .eq('user_id', userId)

    if (error) throw new Error(error.message)
    if (!devices?.length) return

    const accessToken = await getGoogleAccessToken(config, SCOPE)

    await Promise.all(
      devices.map(async ({ token }) => {
        const res = await fetch(
          `https://fcm.googleapis.com/v1/projects/${config.projectId}/messages:send`,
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

        if (res.status === 404) {
          // The app was uninstalled from this phone.
          await admin.from('push_tokens').delete().eq('token', token)
        } else if (!res.ok) {
          console.error('Push failed:', res.status, await res.text())
        }
      })
    )
  } catch (error) {
    console.error('Push failed:', error)
  }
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
