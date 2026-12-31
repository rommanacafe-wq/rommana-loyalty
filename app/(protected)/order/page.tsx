import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { OrderForm } from '@/components/pickup/order-form'
import { canSeeOrdering, getPickupMode } from '@/lib/pickup/access'
import { loadMenu } from '@/lib/pickup/menu'
import { CAFE_PHONE, orderNumber, pickupTime } from '@/lib/pickup/rules'
import { loadPickupTimes } from '@/lib/pickup/times'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Order for pickup - Rommana Café' }

export default async function OrderPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const [mode, { data: staffUser }, { data: openOrders }] = await Promise.all([
    getPickupMode(),
    supabase.from('staff_users').select('user_id').eq('user_id', user.id).maybeSingle(),
    supabase
      .from('pickup_orders')
      .select('id, status, pickup_at')
      .eq('user_id', user.id)
      .in('status', ['placed', 'ready'])
      .order('pickup_at', { ascending: true }),
  ])
  if (!canSeeOrdering(mode, !!staffUser)) redirect('/dashboard')

  const loaded =
    mode === 'paused'
      ? null
      : await Promise.all([loadMenu(), loadPickupTimes()]).catch((error) => {
          console.error('Menu failed to load:', error)
          return null
        })

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 text-[#2f241f] sm:px-6">
      <h1 className="font-serif text-3xl font-semibold">Order for pickup</h1>
      <p className="mt-1 text-[#4d3f38]">569 Lancaster St W, Kitchener</p>

      {openOrders?.map((order) => (
        <Link
          key={order.id}
          href={`/order/${order.id}`}
          className="mt-4 block rounded-2xl bg-[#620b0b] px-4 py-3 font-medium text-white"
        >
          Order {orderNumber(order.id)}:{' '}
          {order.status === 'ready' ? 'ready for you now' : `pickup at ${pickupTime(order.pickup_at)}`}
        </Link>
      ))}

      {loaded ? (
        <OrderForm menu={loaded[0]} firstTimes={loaded[1]} />
      ) : (
        <p className="rommana-card mt-6 rounded-2xl p-5">
          {mode === 'paused'
            ? 'We have paused pickup orders for now. Please try again later, or call us at '
            : 'The menu is not loading right now. Please try again in a few minutes, or call us at '}
          <a href={`tel:${CAFE_PHONE}`} className="font-medium text-[#620b0b] underline">
            {CAFE_PHONE}
          </a>
          .
        </p>
      )}
    </div>
  )
}
