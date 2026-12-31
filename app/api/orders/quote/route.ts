import { NextResponse } from 'next/server'
import { getOrderingUser } from '@/lib/pickup/access'
import { OrderProblem, priceCart } from '@/lib/pickup/orders'
import { loadPickupTimes } from '@/lib/pickup/times'

export async function POST(req: Request) {
  try {
    const access = await getOrderingUser()
    if ('error' in access) return NextResponse.json({ error: access.error }, { status: access.status })

    const { cart } = await req.json()
    const [{ items, subtotal, tax, total }, times] = await Promise.all([
      priceCart(cart),
      loadPickupTimes(),
    ])
    return NextResponse.json({ items, subtotal, tax, total, times })
  } catch (error) {
    if (error instanceof OrderProblem) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error('ORDER QUOTE ERROR:', error)
    return NextResponse.json({ error: 'We could not price your order. Please try again.' }, { status: 500 })
  }
}
