import { NextResponse, after } from 'next/server'
import { getOrderingUser } from '@/lib/pickup/access'
import { OrderProblem, createPaymentPage, moveOrder, priceCart, tellStaff } from '@/lib/pickup/orders'
import { CAFE_PAY_LIMIT_CENTS, dollars, type PickupOrder } from '@/lib/pickup/rules'
import { loadPickupTimes } from '@/lib/pickup/times'
import { createAdminClient } from '@/lib/supabase/admin'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(req: Request) {
  try {
    const access = await getOrderingUser()
    if ('error' in access) return NextResponse.json({ error: access.error }, { status: access.status })

    // The page makes the ID, so pressing the button twice can't place two orders.
    const { id, cart, pickupAt, payMethod, note, expectedTotal, inApp } = await req.json()
    if (!UUID.test(id) || !['app', 'cafe'].includes(payMethod)) {
      return NextResponse.json({ error: 'Please refresh the page and try again.' }, { status: 400 })
    }

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('first_name, last_name, phone')
      .eq('id', access.user.id)
      .maybeSingle()
    if (!profile) throw new OrderProblem('Your member profile is missing. Please ask us at the café.')

    // A few minutes of grace, for time spent on the checkout screen.
    const [priced, times] = await Promise.all([priceCart(cart), loadPickupTimes(8)])
    if (!times.includes(pickupAt)) {
      throw new OrderProblem('That pickup time has passed. Please choose another.')
    }
    if (priced.total !== expectedTotal) {
      throw new OrderProblem('A price changed while you were ordering. Please check the new total.')
    }
    if (payMethod === 'cafe' && priced.subtotal > CAFE_PAY_LIMIT_CENTS) {
      throw new OrderProblem(
        `Orders over ${dollars(CAFE_PAY_LIMIT_CENTS)} before tax need to be paid in the app.`
      )
    }

    const { data, error } = await admin
      .from('pickup_orders')
      .insert({
        id,
        user_id: access.user.id,
        customer_name:
          `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim() || 'Rommana member',
        customer_phone: profile.phone,
        items: priced.items,
        note: String(note ?? '').trim().slice(0, 140) || null,
        subtotal_cents: priced.subtotal,
        tax_cents: priced.tax,
        total_cents: priced.total,
        pay_method: payMethod,
        status: payMethod === 'app' ? 'awaiting_payment' : 'placed',
        pickup_at: pickupAt,
      })
      .select('*')
      .single()

    if (error?.code === '23505') {
      const { data: existing } = await admin
        .from('pickup_orders')
        .select('id, payment_url')
        .eq('id', id)
        .eq('user_id', access.user.id)
        .maybeSingle()
      if (existing) return NextResponse.json({ id, paymentUrl: existing.payment_url })
      throw new OrderProblem(
        'You already have an order to pay for at the café. Pick it up or cancel it first, or pay for this one in the app.'
      )
    }
    if (error) throw new Error(error.message)

    const order = data as PickupOrder
    if (payMethod === 'cafe') {
      after(() => tellStaff(order))
      return NextResponse.json({ id })
    }

    try {
      return NextResponse.json({
        id,
        paymentUrl: await createPaymentPage(order, priced.squareOrder, !!inApp),
      })
    } catch (paymentError) {
      await moveOrder(id, ['awaiting_payment'], { status: 'cancelled' })
      throw paymentError
    }
  } catch (error) {
    if (error instanceof OrderProblem) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error('PLACE ORDER ERROR:', error)
    return NextResponse.json(
      { error: 'We could not place your order. You have not been charged. Please try again.' },
      { status: 500 }
    )
  }
}
