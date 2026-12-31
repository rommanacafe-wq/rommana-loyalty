export const PREP_MINUTES = 15
export const SLOT_MINUTES = 10
// The most a customer can order, before tax, and still pay at the café.
export const CAFE_PAY_LIMIT_CENTS = 1000
export const MAX_ITEMS = 20
export const CAFE_PHONE = '226-444-6625'

export type OrderStatus =
  | 'awaiting_payment'
  | 'placed'
  | 'ready'
  | 'picked_up'
  | 'missed'
  | 'cancelled'

export type PickupOrder = {
  id: string
  user_id: string
  customer_name: string
  customer_phone: string | null
  items: { name: string; details: string; quantity: number }[]
  note: string | null
  subtotal_cents: number
  tax_cents: number
  total_cents: number
  pay_method: 'app' | 'cafe'
  status: OrderStatus
  pickup_at: string
  paid_at: string | null
  square_order_id: string | null
  payment_link_id: string | null
  payment_url: string | null
  created_at: string
}

export const orderNumber = (id: string) => id.slice(0, 4).toUpperCase()

export const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`

const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})
export const pickupTime = (iso: string) => clock.format(new Date(iso))
