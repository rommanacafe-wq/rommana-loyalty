'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Bell, BellOff } from 'lucide-react'
import type { PickupMode } from '@/lib/pickup/access'
import { dollars, orderNumber, pickupTime, type PickupOrder } from '@/lib/pickup/rules'

const MODES: { value: PickupMode; label: string; detail: string }[] = [
  { value: 'open', label: 'Open', detail: 'Customers can order.' },
  { value: 'paused', label: 'Paused', detail: 'No new orders. Use this when busy or closed.' },
  { value: 'staff_only', label: 'Staff only', detail: 'Hidden from customers, for testing.' },
]

const CLOSED_LABELS: Partial<Record<PickupOrder['status'], string>> = {
  picked_up: 'Picked up',
  missed: 'Not picked up',
  cancelled: 'Cancelled',
}

function chime(audio: AudioContext) {
  ;[880, 1175, 880, 1175].forEach((pitch, index) => {
    const start = audio.currentTime + index * 0.22
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    tone.frequency.value = pitch
    volume.gain.setValueAtTime(0.4, start)
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.2)
    tone.connect(volume).connect(audio.destination)
    tone.start(start)
    tone.stop(start + 0.2)
  })
}

export function StaffOrders() {
  const [open, setOpen] = useState<PickupOrder[] | null>(null)
  const [closed, setClosed] = useState<PickupOrder[]>([])
  const [mode, setMode] = useState<PickupMode | null>(null)
  const [message, setMessage] = useState('')
  const [offline, setOffline] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [soundOn, setSoundOn] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const seen = useRef<Set<string> | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/staff/orders', { cache: 'no-store' })
      if (!res.ok) throw new Error()
      const data = await res.json()
      const orders = data.open as PickupOrder[]

      if (seen.current && orders.some((order) => !seen.current!.has(order.id)) && audio.current) {
        chime(audio.current)
      }
      seen.current = new Set([...(seen.current ?? []), ...orders.map((order) => order.id)])

      setOpen(orders)
      setClosed(data.closed)
      setMode(data.mode)
      setOffline(false)
    } catch {
      setOffline(true)
    }
  }, [])

  useEffect(() => {
    load()
    const timer = setInterval(load, 10_000)
    return () => clearInterval(timer)
  }, [load])

  // Keep the counter tablet awake while the sound is on.
  useEffect(() => {
    if (!soundOn || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    const keepAwake = async () => {
      if (document.visibilityState !== 'visible') return
      lock = await navigator.wakeLock.request('screen').catch(() => undefined)
    }
    keepAwake()
    document.addEventListener('visibilitychange', keepAwake)
    return () => {
      document.removeEventListener('visibilitychange', keepAwake)
      lock?.release()
    }
  }, [soundOn])

  function toggleSound() {
    if (soundOn) {
      audio.current?.close()
      audio.current = null
    } else {
      // Browsers only allow sound after a tap.
      audio.current = new AudioContext()
      chime(audio.current)
    }
    setSoundOn(!soundOn)
  }

  async function update(order: PickupOrder, action: string) {
    const number = orderNumber(order.id)
    if (
      action === 'cancelled' &&
      !window.confirm(
        order.paid_at
          ? `Cancel order ${number}? They have paid, so also refund ${dollars(order.total_cents)} in Square.`
          : `Cancel order ${number}? We will tell the customer.`
      )
    ) {
      return
    }
    if (action === 'missed' && !window.confirm(`Close order ${number} as not picked up?`)) return

    setBusyId(order.id)
    setMessage('')
    try {
      const res = await fetch('/api/staff/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: order.id, action }),
      })
      const data = await res.json()
      if (!res.ok) setMessage(data.error)
      else if (action === 'picked_up') {
        setMessage(
          `Order ${number} is done. ${order.customer_name} earned ${data.pointsAdded} points.${
            data.finishedPattern ? ' They also have a surprise box to open in the app!' : ''
          }`
        )
      } else if (action === 'cancelled' && order.paid_at) {
        setMessage(`Order ${number} is cancelled. Now refund ${dollars(order.total_cents)} in Square.`)
      }
      await load()
    } catch {
      setMessage('No connection. Try again.')
    } finally {
      setBusyId('')
    }
  }

  async function changeMode(next: PickupMode) {
    if (next === 'open' && !window.confirm('Open pickup ordering to every customer?')) return
    setMessage('')
    try {
      const res = await fetch('/api/staff/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: next }),
      })
      const data = await res.json()
      if (res.ok) setMode(data.mode)
      else setMessage(data.error)
    } catch {
      setMessage('No connection. Try again.')
    }
  }

  return (
    <div className="min-h-screen bg-[#f8f5f0] px-4 py-6 text-[#2f241f] sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold">Pickup orders</h1>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={toggleSound}
              className={`inline-flex min-h-11 items-center gap-2 rounded-2xl border px-4 font-medium ${
                soundOn ? 'border-[#620b0b]/20 bg-white text-[#620b0b]' : 'border-[#620b0b] bg-[#620b0b] text-white'
              }`}
            >
              {soundOn ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
              {soundOn ? 'Sound is on' : 'Turn on sound'}
            </button>
            <Link
              href="/staff"
              className="inline-flex min-h-11 items-center rounded-2xl border border-[#620b0b]/20 bg-white px-4 font-medium text-[#620b0b]"
            >
              Scanner
            </Link>
          </div>
        </header>

        {offline && (
          <p role="alert" className="rounded-2xl bg-[#620b0b] p-4 font-medium text-white">
            Not connected. New orders will not show until this is back. Check the internet.
          </p>
        )}
        {message && (
          <p role="status" className="rounded-2xl border border-[#620b0b]/20 bg-white p-4 font-medium">
            {message}
          </p>
        )}

        {!open && !offline && <p>Loading orders…</p>}
        {open?.length === 0 && (
          <p className="rounded-3xl border border-[#620b0b]/10 bg-white p-8 text-center text-lg text-[#4d3f38]">
            No orders right now.
          </p>
        )}

        <div className="grid items-start gap-4 md:grid-cols-2">
          {open?.map((order) => {
            const busy = busyId === order.id
            const late = Date.now() - new Date(order.pickup_at).getTime() > 15 * 60_000
            return (
              <article
                key={order.id}
                aria-label={`Order ${orderNumber(order.id)}`}
                className={`rounded-3xl border bg-white p-5 ${
                  order.status === 'ready' ? 'border-[#2f6b3c]' : 'border-[#620b0b]/15'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-3xl font-bold text-[#620b0b]">{pickupTime(order.pickup_at)}</p>
                    <p className="mt-1 text-lg font-semibold">
                      {order.customer_name} · {orderNumber(order.id)}
                    </p>
                    {order.customer_phone && (
                      <a href={`tel:${order.customer_phone}`} className="text-[#4d3f38] underline">
                        {order.customer_phone}
                      </a>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-center text-sm font-semibold ${
                      order.paid_at ? 'bg-[#2f6b3c] text-white' : 'bg-[#c8a96b] text-[#2f241f]'
                    }`}
                  >
                    {order.paid_at ? 'Paid' : `Owes ${dollars(order.total_cents)}`}
                  </span>
                </div>

                <ul className="mt-4 space-y-2 border-t border-[#620b0b]/10 pt-4">
                  {order.items.map((item, index) => (
                    <li key={index} className="flex gap-3 text-lg">
                      <span className="font-bold">{item.quantity}×</span>
                      <span>
                        <span className="font-semibold">{item.name}</span>
                        {item.details && <span className="block text-base">{item.details}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
                {order.note && (
                  <p className="mt-3 rounded-xl bg-[#c8a96b]/25 p-3 font-medium">Note: {order.note}</p>
                )}

                <div className="mt-5 grid gap-2">
                  {order.status === 'placed' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => update(order, 'ready')}
                      className="min-h-12 rounded-2xl bg-[#620b0b] px-4 text-lg font-medium text-white disabled:opacity-50"
                    >
                      Ready
                    </button>
                  )}
                  {order.status === 'ready' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => update(order, 'picked_up')}
                      className="min-h-12 rounded-2xl bg-[#2f6b3c] px-4 text-lg font-medium text-white disabled:opacity-50"
                    >
                      {order.paid_at ? 'Picked up' : 'Paid at the register and picked up'}
                    </button>
                  )}
                  <div className="flex justify-between text-[#620b0b]">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => update(order, 'cancelled')}
                      className="min-h-11 px-2 underline"
                    >
                      Can&apos;t make it
                    </button>
                    {late && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => update(order, 'missed')}
                        className="min-h-11 px-2 underline"
                      >
                        Didn&apos;t come
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>

        <p className="rounded-2xl bg-white p-4 text-[#4d3f38]">
          Points are added when you finish an order here, so don&apos;t scan their card too. If they owe
          money, ring it up on the register first.
        </p>

        {closed.length > 0 && (
          <details className="rounded-2xl border border-[#620b0b]/10 bg-white p-4">
            <summary className="cursor-pointer font-medium">Finished today ({closed.length})</summary>
            <ul className="mt-3 divide-y divide-[#620b0b]/10">
              {closed.map((order) => (
                <li key={order.id} className="flex flex-wrap justify-between gap-x-4 py-2">
                  <span>
                    {pickupTime(order.pickup_at)} · {order.customer_name} · {orderNumber(order.id)}
                  </span>
                  <span>
                    {CLOSED_LABELS[order.status]}, {dollars(order.total_cents)}
                    {order.paid_at ? ' paid in app' : ''}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}

        {open && (
          <fieldset className="rounded-2xl border border-[#620b0b]/10 bg-white p-4">
            <legend className="sr-only">Who can order</legend>
            <p className="font-medium">Pickup ordering</p>
            {mode ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {MODES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={mode === option.value}
                    onClick={() => mode !== option.value && changeMode(option.value)}
                    className={`rounded-xl border p-3 text-left ${
                      mode === option.value ? 'border-[#620b0b] bg-[#620b0b] text-white' : 'border-[#620b0b]/20'
                    }`}
                  >
                    <span className="block font-medium">{option.label}</span>
                    <span className="block text-sm">{option.detail}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[#4d3f38]">Square is not connected yet.</p>
            )}
          </fieldset>
        )}
      </div>
    </div>
  )
}
