'use client'

import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  disablePush,
  enablePush,
  getPushStatus,
  isNativeApp,
  registerPush,
  type PushStatus,
} from '@/lib/native-app'

// Only appears inside the phone app. With onlyWhenOff, it disappears once notifications are on.
export function PushSettings({ onlyWhenOff = false }: { onlyWhenOff?: boolean }) {
  const [status, setStatus] = useState<PushStatus | null>(null)
  const [news, setNews] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isNativeApp()) return
    getPushStatus()
      .then(async (current) => {
        setStatus(current)
        if (current === 'on') setNews(await registerPush())
      })
      .catch((err) => console.error('Push setup failed:', err))
  }, [])

  if (!status || (onlyWhenOff && status !== 'off')) return null

  async function toggle() {
    setBusy(true)
    setError('')
    try {
      if (status === 'on') {
        await disablePush()
        setStatus('off')
        setNews(false)
      } else {
        setStatus(await enablePush(news))
      }
    } catch (err) {
      console.error('Push toggle failed:', err)
      setError('Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function changeNews(wanted: boolean) {
    setNews(wanted)
    setError('')
    if (status !== 'on') return

    setBusy(true)
    try {
      setNews(await registerPush(wanted))
    } catch (err) {
      console.error('News opt-in failed:', err)
      setNews(!wanted)
      setError('Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rommana-card rounded-3xl p-6">
      <div className="flex items-start gap-3">
        <Bell className="mt-0.5 h-5 w-5 shrink-0 text-[#620b0b]" />
        <div>
          <p className="font-medium text-[#2f241f]">Notifications</p>
          <p className="mt-1 text-sm text-[#4d3f38]">
            {status === 'blocked'
              ? "Notifications are blocked. To turn them on, open your phone's settings and allow them for Rommana Rewards."
              : status === 'on'
                ? "You'll hear when you earn points or unlock a reward."
                : 'Get told when you earn points or unlock a reward.'}
          </p>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-[#620b0b]">
          {error}
        </p>
      )}
      {status !== 'blocked' && (
        <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-sm text-[#2f241f]">
          <input
            type="checkbox"
            checked={news}
            disabled={busy}
            onChange={(e) => changeNews(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-[#620b0b]"
          />
          Also send me café news and offers
        </label>
      )}
      {status !== 'blocked' && (
        <Button
          type="button"
          onClick={toggle}
          disabled={busy}
          variant={status === 'on' ? 'outline' : 'default'}
          className={`mt-4 min-h-11 w-full rounded-2xl ${status === 'on' ? '' : 'bg-[#620b0b] text-white hover:opacity-95'}`}
        >
          {busy ? 'One moment...' : status === 'on' ? 'Turn off notifications' : 'Turn on notifications'}
        </Button>
      )}
    </div>
  )
}
