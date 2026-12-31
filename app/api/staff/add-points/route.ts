import { NextResponse } from 'next/server'
import { recordPurchase } from '@/lib/record-purchase'
import { requireStaff } from '@/lib/require-staff'

export async function POST(req: Request) {
  try {
    const denied = await requireStaff()
    if (denied) return denied

    const { userId, amountSpent } = await req.json()

    if (!userId || amountSpent === undefined || amountSpent === null) {
      return NextResponse.json({ error: 'Missing data' }, { status: 400 })
    }

    const amount = Number(amountSpent)
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 })
    }

    const result = await recordPurchase(userId, amount, 'In-store purchase')
    if (!result) return NextResponse.json({ error: 'Customer not found' }, { status: 404 })

    return NextResponse.json({ success: true, ...result })
  } catch (error) {
    console.error('ADD POINTS API ERROR:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Server error' },
      { status: 500 }
    )
  }
}
