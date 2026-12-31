'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Trash2 } from 'lucide-react'
import { ItemPicker } from '@/components/pickup/item-picker'
import { isNativeApp, openInAppBrowser } from '@/lib/native-app'
import type { CartLine, MenuItem, MenuSection } from '@/lib/pickup/menu'
import {
  CAFE_PAY_LIMIT_CENTS,
  CAFE_PHONE,
  MAX_ITEMS,
  PREP_MINUTES,
  dollars,
  pickupTime,
} from '@/lib/pickup/rules'

const CART_KEY = 'rommana-pickup-cart'

type Quote = {
  items: { name: string; details: string; quantity: number }[]
  subtotal: number
  tax: number
  total: number
  times: string[]
}

function savedCart(menu: MenuSection[]): CartLine[] {
  try {
    const lines: CartLine[] = JSON.parse(sessionStorage.getItem(CART_KEY) ?? '[]')
    const versions = new Set(
      menu.flatMap((section) =>
        section.items.flatMap((item) => item.versions.filter((v) => !v.soldOut).map((v) => v.id))
      )
    )
    return lines.filter((line) => versions.has(line.versionId))
  } catch {
    return []
  }
}

export function OrderForm({ menu, firstTimes }: { menu: MenuSection[]; firstTimes: string[] }) {
  const router = useRouter()
  const [cart, setCart] = useState<CartLine[]>([])
  const [picking, setPicking] = useState<MenuItem | null>(null)
  const [checkingOut, setCheckingOut] = useState(false)
  const [quote, setQuote] = useState<Quote | null>(null)
  const [pickupAt, setPickupAt] = useState('')
  const [payMethod, setPayMethod] = useState<'app' | 'cafe'>('app')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [placing, setPlacing] = useState(false)
  const orderId = useRef('')

  useEffect(() => setCart(savedCart(menu)), [menu])

  function changeCart(next: CartLine[]) {
    setCart(next)
    try {
      sessionStorage.setItem(CART_KEY, JSON.stringify(next))
    } catch {
      // The cart just won't survive a refresh.
    }
  }

  const loadQuote = useCallback(async (lines: CartLine[]) => {
    setQuote(null)
    // A changed order needs a new ID, or it would be taken for the last one.
    orderId.current = crypto.randomUUID()
    try {
      const res = await fetch('/api/orders/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cart: lines }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setQuote(data)
      setPickupAt((time) => (data.times.includes(time) ? time : (data.times[0] ?? '')))
      if (data.subtotal >= CAFE_PAY_LIMIT_CENTS) setPayMethod('app')
      return true
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Please try again.')
      return false
    }
  }, [])

  const items = menu.flatMap((section) => section.items)
  const linePrice = (line: CartLine) => {
    const item = items.find((entry) => entry.id === line.itemId)!
    const options = item.choices.flatMap((choice) => choice.options)
    return (
      item.versions.find((version) => version.id === line.versionId)!.price +
      options
        .filter((option) => line.optionIds.includes(option.id))
        .reduce((sum, option) => sum + option.price, 0)
    )
  }
  const count = cart.reduce((sum, line) => sum + line.quantity, 0)
  const subtotal = cart.reduce((sum, line) => sum + linePrice(line) * line.quantity, 0)

  function startCheckout() {
    setError('')
    setCheckingOut(true)
    window.scrollTo({ top: 0, behavior: 'instant' })
    loadQuote(cart)
  }

  function removeLine(index: number) {
    const next = cart.filter((_, position) => position !== index)
    changeCart(next)
    setError('')
    if (next.length) loadQuote(next)
    else setCheckingOut(false)
  }

  async function placeOrder() {
    if (!quote || placing) return
    setPlacing(true)
    setError('')
    try {
      const inApp = isNativeApp()
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: orderId.current,
          cart,
          pickupAt,
          payMethod,
          note,
          expectedTotal: quote.total,
          inApp,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        // Prices or times may have changed, so show them fresh with the message.
        await loadQuote(cart)
        setError(data.error)
        setPlacing(false)
        return
      }

      changeCart([])
      if (data.paymentUrl && !inApp) {
        window.location.href = data.paymentUrl
        return
      }
      router.push(`/order/${data.id}`)
      if (data.paymentUrl) await openInAppBrowser(data.paymentUrl)
    } catch {
      // The order may have gone through, so keep the same ID: trying again can't make a second one.
      setError('We lost the connection. Press the button again to check your order.')
      setPlacing(false)
    }
  }

  const allergyNote = (
    <p className="text-sm text-[#4d3f38]">
      Have an allergy? Please call us at{' '}
      <a href={`tel:${CAFE_PHONE}`} className="font-medium text-[#620b0b] underline">
        {CAFE_PHONE}
      </a>{' '}
      before you order.
    </p>
  )

  if (checkingOut) {
    const cafeAllowed = !!quote && quote.subtotal < CAFE_PAY_LIMIT_CENTS
    return (
      <div className="mt-6 space-y-6">
        <button
          type="button"
          onClick={() => {
            setCheckingOut(false)
            setError('')
          }}
          className="inline-flex min-h-11 items-center gap-2 font-medium text-[#620b0b]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to the menu
        </button>

        {error && (
          <p role="alert" className="rounded-2xl border border-[#620b0b]/30 bg-[#620b0b]/5 p-4">
            {error}
          </p>
        )}

        <section className="rommana-card rounded-3xl p-5">
          <h2 className="text-lg font-semibold">Your order</h2>
          {!quote && !error && <p className="mt-3 text-[#4d3f38]">Working out the total…</p>}
          <ul className="mt-3 divide-y divide-[#620b0b]/10">
            {cart.map((line, index) => {
              const shown = quote?.items[index]
              const item = items.find((entry) => entry.id === line.itemId)!
              return (
                <li key={index} className="flex items-start gap-3 py-3">
                  <span className="w-6 font-medium">{line.quantity}×</span>
                  <div className="flex-1">
                    <p className="font-medium">{item.name}</p>
                    {shown?.details && <p className="text-sm text-[#4d3f38]">{shown.details}</p>}
                  </div>
                  <span>{dollars(linePrice(line) * line.quantity)}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    disabled={placing}
                    onClick={() => removeLine(index)}
                    className="-my-2 -mr-2 flex h-11 w-11 items-center justify-center text-[#620b0b]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              )
            })}
          </ul>
          {quote && (
            <dl className="mt-2 space-y-1 border-t border-[#620b0b]/10 pt-3">
              <div className="flex justify-between text-[#4d3f38]">
                <dt>Before tax</dt>
                <dd>{dollars(quote.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-[#4d3f38]">
                <dt>Tax</dt>
                <dd>{dollars(quote.tax)}</dd>
              </div>
              <div className="flex justify-between text-lg font-semibold">
                <dt>Total</dt>
                <dd>{dollars(quote.total)}</dd>
              </div>
            </dl>
          )}
        </section>

        {quote && quote.times.length === 0 && (
          <p className="rommana-card rounded-2xl p-5">
            There are no more pickup times today. Your order is saved while this page is open.
          </p>
        )}

        {quote && quote.times.length > 0 && (
          <>
            <section className="rommana-card rounded-3xl p-5">
              <label htmlFor="pickup-time" className="text-lg font-semibold">
                When will you arrive?
              </label>
              <select
                id="pickup-time"
                value={pickupAt}
                onChange={(event) => setPickupAt(event.target.value)}
                className="mt-3 h-12 w-full rounded-xl border border-[#620b0b]/20 bg-white px-3 text-base"
              >
                {quote.times.map((time, index) => (
                  <option key={time} value={time}>
                    {pickupTime(time)}
                    {index === 0 ? ' (soonest)' : ''}
                  </option>
                ))}
              </select>

              <label htmlFor="order-note" className="mt-5 block font-medium">
                Note for the café <span className="font-normal text-[#4d3f38]">(optional)</span>
              </label>
              <input
                id="order-note"
                value={note}
                maxLength={140}
                onChange={(event) => setNote(event.target.value)}
                placeholder="For example, less ice"
                className="mt-2 h-12 w-full rounded-xl border border-[#620b0b]/20 bg-white px-3 text-base"
              />
              <div className="mt-3">{allergyNote}</div>
            </section>

            <fieldset className="rommana-card rounded-3xl p-5">
              <legend className="sr-only">How would you like to pay?</legend>
              <p className="text-lg font-semibold">How would you like to pay?</p>
              <div className="mt-3 space-y-2">
                {(
                  [
                    ['app', 'Pay now', 'By card, on Square’s secure page'],
                    [
                      'cafe',
                      'Pay at the café',
                      cafeAllowed
                        ? 'Cash or card when you pick up'
                        : `For orders under ${dollars(CAFE_PAY_LIMIT_CENTS)} before tax`,
                    ],
                  ] as const
                ).map(([value, title, detail]) => {
                  const disabled = value === 'cafe' && !cafeAllowed
                  return (
                    <label
                      key={value}
                      className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${
                        payMethod === value ? 'border-[#620b0b] bg-[#620b0b]/5' : 'border-[#620b0b]/15'
                      } ${disabled ? 'opacity-50' : 'cursor-pointer'}`}
                    >
                      <input
                        type="radio"
                        name="pay"
                        checked={payMethod === value}
                        disabled={disabled}
                        onChange={() => setPayMethod(value)}
                        className="h-4 w-4 accent-[#620b0b]"
                      />
                      <span>
                        <span className="block font-medium">{title}</span>
                        <span className="block text-sm text-[#4d3f38]">{detail}</span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>

            <button
              type="button"
              onClick={placeOrder}
              disabled={placing}
              className="min-h-14 w-full rounded-2xl bg-[#620b0b] px-6 text-lg font-medium text-white disabled:opacity-60"
            >
              {placing
                ? 'One moment…'
                : payMethod === 'app'
                  ? `Continue to pay ${dollars(quote.total)}`
                  : `Place order, pay ${dollars(quote.total)} at pickup`}
            </button>
            <p className="text-center text-sm text-[#4d3f38]">
              You earn points when you pick up, whichever way you pay.
            </p>
          </>
        )}
      </div>
    )
  }

  return (
    <div className={`mt-4 space-y-8 ${count ? 'pb-28' : ''}`}>
      <div className="space-y-2">
        <p className="text-[#4d3f38]">
          {firstTimes.length
            ? `Soonest pickup today is ${pickupTime(firstTimes[0])} We need about ${PREP_MINUTES} minutes.`
            : 'There are no more pickup times today. Ordering starts again tomorrow.'}
        </p>
        {allergyNote}
      </div>

      {menu.map((section) => (
        <section key={section.name}>
          <h2 className="font-serif text-xl font-semibold">{section.name}</h2>
          <ul className="mt-3 divide-y divide-[#620b0b]/10 overflow-hidden rounded-2xl border border-[#620b0b]/10 bg-[#fffdf9]">
            {section.items.map((item) => {
              const available = item.versions.filter((version) => !version.soldOut)
              const lowest = Math.min(...(available.length ? available : item.versions).map((v) => v.price))
              const varies = item.versions.some((version) => version.price !== lowest)
              const disabled = !available.length || !firstTimes.length
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setPicking(item)}
                    className="flex min-h-14 w-full items-center justify-between gap-4 px-4 py-3 text-left transition enabled:hover:bg-[#f8f5f0] disabled:opacity-55"
                  >
                    <span>
                      <span className="block font-medium">{item.name}</span>
                      {item.about && <span className="block text-sm text-[#4d3f38]">{item.about}</span>}
                    </span>
                    <span className="shrink-0 text-[#620b0b]">
                      {available.length ? `${varies ? 'from ' : ''}${dollars(lowest)}` : 'Sold out'}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      {count > 0 && firstTimes.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#620b0b]/10 bg-[#fffdf9] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto max-w-2xl">
            {error && <p className="mb-2 text-sm text-[#620b0b]">{error}</p>}
            <button
              type="button"
              onClick={startCheckout}
              className="flex min-h-14 w-full items-center justify-between rounded-2xl bg-[#620b0b] px-6 text-lg font-medium text-white"
            >
              <span>
                Review order ({count} {count === 1 ? 'item' : 'items'})
              </span>
              <span>{dollars(subtotal)}</span>
            </button>
          </div>
        </div>
      )}

      {picking && (
        <ItemPicker
          item={picking}
          onClose={() => setPicking(null)}
          onAdd={(line) => {
            setPicking(null)
            if (count + line.quantity > MAX_ITEMS) {
              setError(`Orders in the app can have up to ${MAX_ITEMS} items.`)
              return
            }
            setError('')
            changeCart([...cart, line])
          }}
        />
      )}
    </div>
  )
}
