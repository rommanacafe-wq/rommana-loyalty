import { NextResponse } from 'next/server'
import { cancelUnpaid, moveOrder, paymentExpired, refreshPayment } from '@/lib/pickup/orders'
import type { PickupOrder } from '@/lib/pickup/rules'
import { createClient } from '@/lib/supabase/server'

type Context = { params: Promise<{ id: string }> }

// Row Level Security means customers can only read their own orders.
async function findOwnOrder({ params }: Context) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data } = await supabase
    .from('pickup_orders')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle()
  return data as PickupOrder | null
}

const notFound = () => NextResponse.json({ error: 'Order not found.' }, { status: 404 })

export async function GET(_req: Request, context: Context) {
  const order = await findOwnOrder(context)
  if (!order) return notFound()

  try {
    const now = paymentExpired(order) ? await cancelUnpaid(order) : await refreshPayment(order)
    return NextResponse.json(now)
  } catch (error) {
    // Square is unreachable. Show what we know and check again on the next refresh.
    console.error('ORDER STATUS ERROR:', error)
    return NextResponse.json(order)
  }
}

// Cancels an order that hasn't been paid for.
export async function DELETE(_req: Request, context: Context) {
  const order = await findOwnOrder(context)
  if (!order) return notFound()

  try {
    if (order.status === 'awaiting_payment') {
      return NextResponse.json(await cancelUnpaid(order))
    }
    if (order.status === 'placed' && order.pay_method === 'cafe') {
      const cancelled = await moveOrder(order.id, ['placed'], { status: 'cancelled' })
      if (cancelled) return NextResponse.json(cancelled)
    }
    return NextResponse.json(
      { error: 'This order can no longer be cancelled here. Please call the café.' },
      { status: 409 }
    )
  } catch (error) {
    console.error('CANCEL ORDER ERROR:', error)
    return NextResponse.json({ error: 'We could not cancel it. Please try again.' }, { status: 500 })
  }
}
