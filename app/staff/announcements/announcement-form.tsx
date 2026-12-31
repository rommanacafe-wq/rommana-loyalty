'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { MAX_BODY, MAX_TITLE } from '@/lib/announcements'

type Sent = {
  id: string
  title: string
  body: string
  phones_reached: number | null
  created_at: string
}
type Info = { ready: boolean; phones: number; recent: Sent[] }

const card = 'rounded-3xl border border-[#620b0b]/10 bg-white p-6 shadow-sm'
const primary =
  'min-h-12 rounded-2xl bg-[#620b0b] px-5 py-3 font-medium text-white disabled:opacity-50'
const secondary =
  'min-h-12 rounded-2xl border border-[#620b0b]/20 px-5 py-3 font-medium text-[#620b0b] disabled:opacity-50'
const field =
  'mt-1 w-full rounded-2xl border border-[#620b0b]/20 bg-white px-4 py-3 outline-none focus:border-[#620b0b]'

const countPhones = (n: number) => `${n} phone${n === 1 ? '' : 's'}`

export function AnnouncementForm() {
  const [info, setInfo] = useState<Info | null>(null)
  const [id, setId] = useState('')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null)

  const load = useCallback(async () => {
    const res = await fetch('/api/staff/announcements')
    const data = await res.json()
    if (!res.ok) throw new Error(data.error)
    setInfo(data)
  }, [])

  useEffect(() => {
    setId(crypto.randomUUID())
    load().catch(() =>
      setNotice({ text: 'Could not load announcements. Refresh to try again.', error: true })
    )
  }, [load])

  async function send(test: boolean) {
    setBusy(true)
    setNotice(null)

    try {
      const res = await fetch('/api/staff/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, title, body, test }),
      })
      const data = await res.json()

      if (!res.ok) {
        setNotice({ text: data.error || 'Something went wrong.', error: true })
      } else if (test) {
        setNotice({ text: 'Test sent to your phone.', error: false })
      } else {
        setNotice({ text: `Sent to ${countPhones(data.reached)}.`, error: false })
        setTitle('')
        setBody('')
        setId(crypto.randomUUID())
      }
      if (!test) await load().catch(() => {})
    } catch {
      setNotice({
        text: 'Lost the connection. Check "Sent before" before trying again.',
        error: true,
      })
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  const complete = !!title.trim() && !!body.trim()
  const canSend = complete && !busy && !!info?.ready

  return (
    <main className="min-h-screen bg-[#f8f5f0] p-6 text-[#2f241f]">
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <a href="/dashboard" className="inline-flex min-h-11 items-center font-medium text-[#620b0b]">
            &larr; Staff dashboard
          </a>
          <h1 className="mt-2 text-3xl font-semibold">Send an announcement</h1>
          <p className="mt-2 text-[#4d3f38]">
            Goes to customers who chose café news and offers in the app
            {info ? `: ${countPhones(info.phones)} right now.` : '.'}
          </p>
        </div>

        {info && !info.ready && (
          <p className="rounded-2xl border border-[#c8a96b] bg-[#fffdf9] p-4">
            Notifications aren&apos;t set up yet, so nothing can be sent.
          </p>
        )}

        <div className={`${card} space-y-5`}>
          <label className="block font-medium">
            Title
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={MAX_TITLE}
              placeholder="New this week"
              className={`${field} font-normal`}
            />
            <span className="mt-1 block text-right text-sm font-normal text-[#4d3f38]">
              {title.length}/{MAX_TITLE}
            </span>
          </label>

          <label className="block font-medium">
            Message
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={MAX_BODY}
              rows={3}
              placeholder="Tell customers what's new and when to come by."
              className={`${field} font-normal`}
            />
            <span className="mt-1 block text-right text-sm font-normal text-[#4d3f38]">
              {body.length}/{MAX_BODY}
            </span>
          </label>

          {notice && (
            <p
              role={notice.error ? 'alert' : 'status'}
              className={`rounded-2xl p-4 font-medium ${
                notice.error ? 'bg-[#620b0b]/10 text-[#620b0b]' : 'bg-[#f3eee8]'
              }`}
            >
              {notice.text}
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" className={secondary} disabled={!canSend} onClick={() => send(true)}>
              Test on my phone
            </button>
            <button
              type="button"
              className={primary}
              disabled={!canSend || !info?.phones}
              onClick={() => setConfirming(true)}
            >
              Send to customers
            </button>
          </div>
        </div>

        <div className={card}>
          <h2 className="text-xl font-semibold">Sent before</h2>
          {info && !info.recent.length && (
            <p className="mt-2 text-[#4d3f38]">Nothing sent yet.</p>
          )}
          <ul className="mt-2 divide-y divide-[#620b0b]/10">
            {info?.recent.map((item) => (
              <li key={item.id} className="py-4">
                <p className="font-medium">{item.title}</p>
                <p className="mt-1 text-[#4d3f38]">{item.body}</p>
                <p className="mt-1 text-sm text-[#4d3f38]">
                  {new Date(item.created_at).toLocaleString('en-CA', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                  {' · '}
                  {item.phones_reached === null
                    ? 'may not have finished sending'
                    : countPhones(item.phones_reached)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <Dialog open={confirming} onOpenChange={(open) => !busy && setConfirming(open)}>
        <DialogContent className="rounded-3xl border border-[#620b0b]/10 bg-[#fffdf9] text-[#2f241f] shadow-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl text-[#2f241f]">
              Send to {countPhones(info?.phones ?? 0)}?
            </DialogTitle>
            <DialogDescription className="text-[#4d3f38]">
              It arrives right away and can&apos;t be taken back.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-2xl bg-[#f3eee8] p-4">
            <p className="font-medium">{title}</p>
            <p className="mt-1">{body}</p>
          </div>
          <button type="button" className={primary} disabled={busy} onClick={() => send(false)}>
            {busy ? 'Sending...' : 'Send now'}
          </button>
          <button
            type="button"
            className={secondary}
            disabled={busy}
            onClick={() => setConfirming(false)}
          >
            Keep editing
          </button>
        </DialogContent>
      </Dialog>
    </main>
  )
}
