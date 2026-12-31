import { describeLine, loadMenu, type CartLine } from '@/lib/pickup/menu'
import { MAX_ITEMS, orderNumber, pickupTime, type PickupOrder } from '@/lib/pickup/rules'
import { SQUARE_LOCATION, SquareError, square, type Money } from '@/lib/pickup/square'
import { sendPush } from '@/lib/push'
import { createAdminClient } from '@/lib/supabase/admin'

const SITE_URL = 'https://rewards.rommana.ca'
// How long a customer has to pay before the order is dropped.
const PAY_WITHIN_MS = 20 * 60_000

// Something the customer can fix. The message is shown to them.
export class OrderProblem extends Error {}

type SquareOrder = {
  id: string
  tenders?: unknown[]
  net_amount_due_money?: Money
  total_money: Money
  total_tax_money: Money
}

function readCart(value: unknown): CartLine[] {
  const lines = Array.isArray(value) ? value : []
  const cart = lines.map((line) => ({
    itemId: String(line?.itemId),
    versionId: String(line?.versionId),
    optionIds: Array.isArray(line?.optionIds) ? line.optionIds.map(String) : [],
    quantity: Number(line?.quantity),
  }))
  if (!cart.length) throw new OrderProblem('Your order is empty.')
  if (cart.some((line) => !Number.isInteger(line.quantity) || line.quantity < 1)) {
    throw new OrderProblem('Please check the quantities in your order.')
  }
  if (cart.reduce((sum, line) => sum + line.quantity, 0) > MAX_ITEMS) {
    throw new OrderProblem(`Orders in the app can have up to ${MAX_ITEMS} items.`)
  }
  return cart
}

// Checks the cart against the menu and asks Square for the exact price and tax.
export async function priceCart(value: unknown) {
  const cart = readCart(value)
  const menu = await loadMenu()

  const items = cart.map((line) => {
    const described = describeLine(menu, line)
    if ('error' in described) throw new OrderProblem(described.error!)
    return { name: described.name, details: described.details, quantity: line.quantity }
  })

  const squareOrder = {
    location_id: SQUARE_LOCATION,
    // The same tax the register charges.
    pricing_options: { auto_apply_taxes: true, auto_apply_discounts: false },
    line_items: cart.map((line) => ({
      quantity: String(line.quantity),
      catalog_object_id: line.versionId,
      modifiers: line.optionIds.map((id) => ({ catalog_object_id: id })),
    })),
  }

  const { order } = await square<{ order: SquareOrder }>('POST', '/orders/calculate', {
    order: squareOrder,
  })
  const tax = order.total_tax_money.amount
  const total = order.total_money.amount
  return { items, squareOrder, subtotal: total - tax, tax, total }
}

// Creates a Square checkout page for an order that is already saved.
export async function createPaymentPage(
  order: PickupOrder,
  squareOrder: Awaited<ReturnType<typeof priceCart>>['squareOrder'],
  inApp: boolean
) {
  const { payment_link } = await square<{
    payment_link: { id: string; url: string; order_id: string }
  }>('POST', '/online-checkout/payment-links', {
    idempotency_key: order.id,
    description: `Rommana Café pickup ${orderNumber(order.id)}`,
    order: {
      ...squareOrder,
      reference_id: order.id,
      ticket_name: `${order.customer_name} ${orderNumber(order.id)}`.slice(0, 30),
      fulfillments: [
        {
          type: 'PICKUP',
          state: 'PROPOSED',
          pickup_details: {
            schedule_type: 'SCHEDULED',
            pickup_at: order.pickup_at,
            note: order.note ?? undefined,
            recipient: { display_name: order.customer_name },
          },
        },
      ],
    },
    checkout_options: {
      // In the app the checkout opens in a browser tab, which isn't signed in.
      redirect_url: inApp ? `${SITE_URL}/payment-done` : `${SITE_URL}/order/${order.id}`,
    },
  })

  const { error } = await createAdminClient()
    .from('pickup_orders')
    .update({
      square_order_id: payment_link.order_id,
      payment_link_id: payment_link.id,
      payment_url: payment_link.url,
    })
    .eq('id', order.id)
  if (error) {
    await square('DELETE', `/online-checkout/payment-links/${payment_link.id}`)
    throw new Error(error.message)
  }
  return payment_link.url
}

export async function tellStaff(order: PickupOrder) {
  const { data: staff } = await createAdminClient().from('staff_users').select('user_id')
  await Promise.all(
    (staff ?? []).map(({ user_id }) =>
      sendPush(user_id, {
        title: `New pickup order for ${pickupTime(order.pickup_at)}`,
        body: `${order.customer_name}: ${order.items
          .map((item) => `${item.quantity} ${item.name}`)
          .join(', ')}`.slice(0, 200),
      })
    )
  )
}

// Changes the status only if it is still what we expect, so two taps can't both win.
export async function moveOrder(
  id: string,
  from: PickupOrder['status'][],
  changes: Partial<PickupOrder>
): Promise<PickupOrder | null> {
  const { data, error } = await createAdminClient()
    .from('pickup_orders')
    .update(changes)
    .eq('id', id)
    .in('status', from)
    .select('*')
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

async function isPaid(order: PickupOrder) {
  if (!order.square_order_id) return false
  const { order: found } = await square<{ order: SquareOrder }>(
    'GET',
    `/orders/${order.square_order_id}`
  )
  return !!found.tenders?.length && found.net_amount_due_money?.amount === 0
}

// Asks Square whether an unpaid order has been paid. Returns the order as it is now.
export async function refreshPayment(order: PickupOrder): Promise<PickupOrder> {
  if (order.pay_method !== 'app' || order.paid_at) return order
  // A cancelled order is checked too, in case the payment went through at the last second.
  if (order.status !== 'awaiting_payment' && order.status !== 'cancelled') return order
  if (!(await isPaid(order))) return order

  const paid = await moveOrder(order.id, ['awaiting_payment', 'cancelled'], {
    status: 'placed',
    paid_at: new Date().toISOString(),
  })
  if (!paid) return order
  await tellStaff(paid)
  return paid
}

// Closes the checkout page, then cancels. If the payment got in first, the order goes ahead.
export async function cancelUnpaid(order: PickupOrder): Promise<PickupOrder> {
  if (order.payment_link_id) {
    try {
      await square('DELETE', `/online-checkout/payment-links/${order.payment_link_id}`)
    } catch (error) {
      if (!(error instanceof SquareError && error.status === 404)) throw error
    }
  }
  const now = await refreshPayment(order)
  if (now.status !== 'awaiting_payment') return now
  return (await moveOrder(order.id, ['awaiting_payment'], { status: 'cancelled' })) ?? now
}

export const paymentExpired = (order: PickupOrder) =>
  order.status === 'awaiting_payment' &&
  Date.now() - new Date(order.created_at).getTime() > PAY_WITHIN_MS
