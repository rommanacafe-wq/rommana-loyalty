import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireStaff } from '@/lib/require-staff'

export async function POST(req: Request) {
  try {
    const denied = await requireStaff()
    if (denied) return denied

    const supabase = await createClient()
    const body = await req.json()

    // Every word must match something, so "Layla H" finds Layla Haddad.
    // Commas, brackets, quotes and wildcards have special meaning in the filter below.
    const words = String(body.search || body.firstName || '')
      .replace(/[,()%*"\\]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)

    if (words.length === 0) {
      return NextResponse.json({ error: 'Missing search term' }, { status: 400 })
    }

    let query = supabase
      .from('profiles')
      .select('id, first_name, last_name, email, points_balance, loyalty_code')
      .limit(20)

    for (const word of words) {
      query = query.or(
        `first_name.ilike.%${word}%,last_name.ilike.%${word}%,email.ilike.%${word}%,loyalty_code.ilike.%${word}%`
      )
    }

    const { data, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(
      (data || []).map((row) => ({
        id: row.id,
        name:
          `${row.first_name || ''} ${row.last_name || ''}`.trim() ||
          row.email ||
          'Unnamed Member',
        points: row.points_balance || 0,
        loyaltyCode: row.loyalty_code || '',
      }))
    )
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Server error' },
      { status: 500 }
    )
  }
}