import { Capacitor } from '@capacitor/core'

const TOKEN_KEY = 'rommana-push-token'

export const isNativeApp = () => Capacitor.isNativePlatform()

// Returns the module, not the plugin: awaiting a Capacitor plugin directly fails.
const loadMessaging = () => import('@capacitor-firebase/messaging')

function savedToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export type PushStatus = 'on' | 'off' | 'blocked'

export async function getPushStatus(): Promise<PushStatus> {
  const { receive } = await (await loadMessaging()).FirebaseMessaging.checkPermissions()
  if (receive === 'denied') return 'blocked'
  return receive === 'granted' && savedToken() ? 'on' : 'off'
}

// Sends this phone's current token to the server. Tokens change now and then.
// Pass news to change the opt-in. Returns whether this phone gets news and offers.
export async function registerPush(news?: boolean): Promise<boolean> {
  const { FirebaseMessaging } = await loadMessaging()
  const previous = savedToken()
  const { token } = await FirebaseMessaging.getToken()

  const res = await fetch('/api/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, news, previous, platform: Capacitor.getPlatform() }),
  })
  if (!res.ok) throw new Error('Could not register this phone')
  localStorage.setItem(TOKEN_KEY, token)
  return (await res.json()).news
}

export async function enablePush(news: boolean): Promise<PushStatus> {
  const { receive } = await (await loadMessaging()).FirebaseMessaging.requestPermissions()
  if (receive !== 'granted') return 'blocked'
  await registerPush(news)
  return 'on'
}

export async function disablePush() {
  const token = savedToken()
  if (!token) return

  const res = await fetch('/api/push', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  })
  if (!res.ok) throw new Error('Could not turn off notifications')
  localStorage.removeItem(TOKEN_KEY)
}

export async function openWalletInApp(wallet: 'apple' | 'google') {
  const res = await fetch('/api/wallet/link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ wallet }),
  })
  if (!res.ok) throw new Error('Could not create the card')

  const { url } = await res.json()
  await openInAppBrowser(url)
}

export async function openInAppBrowser(url: string) {
  const { Browser } = await import('@capacitor/browser')
  await Browser.open({ url })
}

export async function closeInAppBrowser() {
  if (!isNativeApp()) return
  const { Browser } = await import('@capacitor/browser')
  // Android can't close it from here, so customers there close it themselves.
  await Browser.close().catch(() => {})
}
