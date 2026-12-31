'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { closeInAppBrowser, isNativeApp, openInAppBrowser } from '@/lib/native-app'
import {
  CAFE_PHONE,
  dollars,
  orderNumber,
  pickupTime,
  type OrderStatus,
  type PickupOrder,
} from '@/lib/pickup/rules'

const LIVE: OrderStatus[] = ['awaiting_payment', 'placed', 'ready']
const DIRECTIONS =
  'https://www.google.com/maps/search/?api=1&query=Rommana+Cafe+569+Lancaster+St+W+Kitchener'

function heading(order: PickupOrder) {
  const due = `Please pay ${dollars(order.total_cents)} at the counter.`
  switch (order.status) {
    case 'awaiting_payment':
      return ['Waiting for your payment', 'We start your order once you have paid.']
    case 'placed':
      return [
        `See you at ${pickupTime(order.pickup_at)}`,
        order.paid_at ? 'You have paid. We are getting your order ready.' : `We have your order. ${due}`,
      ]
    case 'ready':
      return ['Your order is ready', order.paid_at ? 'You have paid. Come and get it!' : due]
    case 'picked_up':
      return ['Thank you!', 'We hope you enjoy it. Your points have been added.']
    case 'missed':
      return ['This order was not picked up', 'Please call us if something went wrong.']
    case 'cancelled':
      return [
        'This order was cancelled',
        order.paid_at ? 'We will refund your payment.' : 'You have not been charged.',
      ]
  }
}

export function OrderStatusCard({ firstOrder }: { firstOrder: PickupOrder }) {
  const [order, setOrder] = useState(firstOrder)
  const [error, setError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const waiting = order.status === 'awaiting_payment'

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${firstOrder.id}`)
      if (res.ok) setOrder(await res.json())
    } catch {
      // Offline. The next check will catch up.
    }
  }, [firstOrder.id])

  useEffect(() => {
    if (!LIVE.includes(order.status)) return
    // Check straight away, because they may have just come back from paying.
    if (waiting) refresh()
    const timer = setInterval(refresh, waiting ? 4_000 : 20_000)
    const onReturn = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onReturn)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onReturn)
    }
  }, [order.status, waiting, refresh])

  useEffect(() => {
    if (order.paid_at) closeInAppBrowser()
  }, [order.paid_at])

  async function cancel() {
    setCancelling(true)
    setError('')
    try {
      const res = await fetch(`/api/orders/${order.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (res.ok) setOrder(data)
      else setError(data.error)
    } catch {
      setError('We could not cancel it. Please try again.')
    } finally {
      setCancelling(false)
    }
  }

  function pay(event: React.MouseEvent) {
    if (!isNativeApp()) return
    event.preventDefault()
    openInAppBrowser(order.payment_url!)
  }

  const [title, detail] = heading(order)
  const canCancel = waiting || (order.status === 'placed' && order.pay_method === 'cafe')

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6 text-[#2f241f] sm:px-6">
      <section className="rommana-premium rounded-3xl p-6" aria-live="polite">
        <p className="text-white/80">Order {orderNumber(order.id)}</p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-white">{title}</h1>
        <p className="mt-2 text-white/90">{detail}</p>
        {waiting && order.payment_url && (
          <a
            href={order.payment_url}
            onClick={pay}
            className="mt-5 inline-flex min-h-12 items-center rounded-2xl bg-white px-6 font-medium text-[#620b0b]"
          >
            Pay {dollars(order.total_cents)}
          </a>
        )}
      </section>

      <section className="rommana-card rounded-3xl p-5">
        <h2 className="text-lg font-semibold">
          {LIVE.includes(order.status) ? `Pickup today at ${pickupTime(order.pickup_at)}` : 'What you ordered'}
        </h2>
        <ul className="mt-3 divide-y divide-[#620b0b]/10">
          {order.items.map((item, index) => (
            <li key={index} className="flex gap-3 py-3">
              <span className="w-6 font-medium">{item.quantity}×</span>
              <div>
                <p className="font-medium">{item.name}</p>
                {item.details && <p className="text-sm text-[#4d3f38]">{item.details}</p>}
              </div>
            </li>
          ))}
        </ul>
        {order.note && <p className="border-t border-[#620b0b]/10 py-3">Your note: {order.note}</p>}
        <p className="flex justify-between border-t border-[#620b0b]/10 pt-3 font-semibold">
          <span>Total with tax</span>
          <span>{dollars(order.total_cents)}</span>
        </p>
      </section>

      {error && (
        <p role="alert" className="rounded-2xl border border-[#620b0b]/30 bg-[#620b0b]/5 p-4">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-x-6 gap-y-1 font-medium text-[#620b0b]">
        <a href={DIRECTIONS} className="inline-flex min-h-11 items-center underline">
          Directions
        </a>
        <a href={`tel:${CAFE_PHONE}`} className="inline-flex min-h-11 items-center underline">
          Call the café
        </a>
        {canCancel && (
          <button type="button" onClick={cancel} disabled={cancelling} className="min-h-11 underline">
            {cancelling ? 'Cancelling…' : 'Cancel order'}
          </button>
        )}
        {!LIVE.includes(order.status) && (
          <Link href="/order" className="inline-flex min-h-11 items-center underline">
            Order again
          </Link>
        )}
      </div>
    </div>
  )
}
