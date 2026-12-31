import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { OrderStatusCard } from '@/components/pickup/order-status'
import type { PickupOrder } from '@/lib/pickup/rules'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Your order - Rommana Café' }

export default async function OrderStatusPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: order } = await supabase
    .from('pickup_orders')
    .select('*')
    .eq('id', id)
    .eq('user_id', user?.id)
    .maybeSingle()
  if (!order) notFound()

  return <OrderStatusCard firstOrder={order as PickupOrder} />
}
