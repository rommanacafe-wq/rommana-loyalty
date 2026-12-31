import { NextResponse, after } from 'next/server'
import { getPickupMode } from '@/lib/pickup/access'
import { cancelUnpaid, moveOrder, paymentExpired, refreshPayment } from '@/lib/pickup/orders'
import { pickupTime, type OrderStatus, type PickupOrder } from '@/lib/pickup/rules'
import { sendPush } from '@/lib/push'
import { recordPurchase } from '@/lib/record-purchase'
import { requireStaff } from '@/lib/require-staff'
import { createAdminClient } from '@/lib/supabase/admin'

const DAY = 86_400_000

export async function GET() {
  try {
    const denied = await requireStaff()
    if (denied) return denied

    const admin = createAdminClient()

    // Find out which unpaid orders have been paid since the last check.
    const { data: unpaid } = await admin
      .from('pickup_orders')
      .select('*')
      .eq('status', 'awaiting_payment')
      .gte('created_at', new Date(Date.now() - 7 * DAY).toISOString())
      .limit(20)
    await Promise.all(
      ((unpaid ?? []) as PickupOrder[]).map((order) =>
        (paymentExpired(order) ? cancelUnpaid(order) : refreshPayment(order)).catch((error) =>
          console.error('Payment check failed:', error)
        )
      )
    )

    const [open, closed, mode] = await Promise.all([
      admin.from('pickup_orders').select('*').in('status', ['placed', 'ready']).order('pickup_at'),
      admin
        .from('pickup_orders')
        .select('*')
        .in('status', ['picked_up', 'missed', 'cancelled'])
        .gte('pickup_at', new Date(Date.now() - DAY / 2).toISOString())
        .order('pickup_at', { ascending: false })
        .limit(30),
      getPickupMode(),
    ])
    if (open.error || closed.error) throw new Error((open.error ?? closed.error)!.message)

    // An abandoned checkout was never an order.
    const finished = (closed.data as PickupOrder[]).filter(
      (order) => order.status !== 'cancelled' || order.pay_method === 'cafe' || order.paid_at
    )
    return NextResponse.json({ open: open.data, closed: finished, mode })
  } catch (error) {
    console.error('STAFF ORDERS ERROR:', error)
    return NextResponse.json({ error: 'Could not load orders.' }, { status: 500 })
  }
}

const ACTIONS: Record<string, { from: OrderStatus[]; to: OrderStatus }> = {
  ready: { from: ['placed'], to: 'ready' },
  picked_up: { from: ['placed', 'ready'], to: 'picked_up' },
  missed: { from: ['placed', 'ready'], to: 'missed' },
  cancelled: { from: ['placed', 'ready'], to: 'cancelled' },
}

export async function POST(req: Request) {
  try {
    const denied = await requireStaff()
    if (denied) return denied

    const { id, action } = await req.json()
    const change = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : null
    if (!id || !change) return NextResponse.json({ error: 'Missing data' }, { status: 400 })

    const order = await moveOrder(id, change.from, { status: change.to })
    if (!order) {
      return NextResponse.json({ error: 'Someone already updated this order.' }, { status: 409 })
    }

    if (action === 'picked_up') {
      try {
        const result = await recordPurchase(order.user_id, order.subtotal_cents / 100, 'Pickup order')
        return NextResponse.json({
          pointsAdded: result?.pointsAdded ?? 0,
          finishedPattern: result?.finishedPattern ?? false,
        })
      } catch (error) {
        // Put it back, so staff can press the button again and the customer keeps their points.
        await moveOrder(id, ['picked_up'], { status: 'ready' })
        throw error
      }
    }

    if (action === 'ready') {
      after(() =>
        sendPush(order.user_id, {
          title: 'Your order is ready',
          body: `We'll keep it at the counter for you. Pickup time: ${pickupTime(order.pickup_at)}`,
        })
      )
    }
    if (action === 'cancelled') {
      after(() =>
        sendPush(order.user_id, {
          title: 'We had to cancel your order',
          body: order.paid_at
            ? 'We are sorry. We will refund your payment. Please call us with any questions.'
            : 'We are sorry. You have not been charged. Please call us with any questions.',
        })
      )
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('STAFF ORDER UPDATE ERROR:', error)
    return NextResponse.json({ error: 'Could not update the order. Try again.' }, { status: 500 })
  }
}

// Opens ordering to customers, pauses it, or limits it to staff.
export async function PATCH(req: Request) {
  try {
    const denied = await requireStaff()
    if (denied) return denied

    const { mode } = await req.json()
    if (!['staff_only', 'open', 'paused'].includes(mode)) {
      return NextResponse.json({ error: 'Missing data' }, { status: 400 })
    }
    const { error } = await createAdminClient()
      .from('pickup_settings')
      .update({ mode })
      .eq('id', true)
    if (error) throw new Error(error.message)
    return NextResponse.json({ mode })
  } catch (error) {
    console.error('STAFF ORDER MODE ERROR:', error)
    return NextResponse.json({ error: 'Could not change this. Try again.' }, { status: 500 })
  }
}
