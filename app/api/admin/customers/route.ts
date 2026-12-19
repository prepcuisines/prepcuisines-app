import { logWinback } from '@/lib/winbackLog'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { fetchAllRows } from '@/lib/fetch-all'
import { NOT_A_SALE } from '@/lib/real-orders'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

function isAuthorized(req: NextRequest) {
  const session = req.cookies.get('pc_admin_session')?.value
  return !!session && session === process.env.ADMIN_SESSION_SECRET
}

// Segments are computed here rather than stored, so they're always
// accurate as of the moment the page loads rather than drifting out
// of sync with a background job.
function daysSince(dateStr: string | null): number | null {
  if (!dateStr) return null
  const then = new Date(dateStr).getTime()
  return Math.floor((Date.now() - then) / (1000 * 60 * 60 * 24))
}

// Every account here was created during pre-launch testing, not by a real
// customer — the site only started taking real signups from this point on.
const LAUNCH_CUTOFF = '2026-08-04T00:00:00Z'

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Not authorized' }, { status: 401 })
  }

  const { data: customers, error } = await supabase
    .from('customer_profiles')
    .select(
      'id, full_name, email, phone, house_number, street, postcode, subscription_status, subscription_cancelled_at, cancellation_reason, orders_completed, standing_plan_size, second_plan_size, standing_delivery_day, second_delivery_day, deliveries_per_week, skip_next_order, created_at, marketing_consent, winback_discount_pending, bonus_discount_orders_remaining, winback_last_sent_at, retention_discount_last_claimed_at, permanent_discount_percent'
    )
    .gte('created_at', LAUNCH_CUTOFF)
    .order('created_at', { ascending: false })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Last order date per customer, used for lapsed/win-back segments.
  // Paged, because one request only returns the latest 1,000 orders.
  const orders = await fetchAllRows<{ customer_id: string | null; created_at: string; total_amount: number | null }>(
    (from, to) =>
      supabase
        .from('customer_window_orders')
        .select('customer_id, created_at, total_amount')
        .not('status', 'in', NOT_A_SALE)
        .not('cancelled', 'is', true)
        .not('customer_id', 'is', null)
        .gte('created_at', LAUNCH_CUTOFF)
        .order('created_at', { ascending: false })
        .order('id')
        .range(from, to)
  )

  const lastOrderByCustomer = new Map<string, string>()
  const orderCountByCustomer = new Map<string, number>()
  const totalSpendByCustomer = new Map<string, number>()
  const orderDatesByCustomer = new Map<string, string[]>()

  for (const o of orders) {
    if (!o.customer_id) continue
    if (!lastOrderByCustomer.has(o.customer_id)) {
      lastOrderByCustomer.set(o.customer_id, o.created_at)
    }
    orderCountByCustomer.set(
      o.customer_id,
      (orderCountByCustomer.get(o.customer_id) || 0) + 1
    )
    totalSpendByCustomer.set(
      o.customer_id,
      (totalSpendByCustomer.get(o.customer_id) || 0) + (o.total_amount || 0)
    )
    if (!orderDatesByCustomer.has(o.customer_id)) {
      orderDatesByCustomer.set(o.customer_id, [])
    }
    orderDatesByCustomer.get(o.customer_id)!.push(o.created_at)
  }

  // Average gap between consecutive orders, per customer — null if they've
  // only ordered once (there's no gap to measure yet).
  function avgDaysBetween(dates: string[]): number | null {
    if (dates.length < 2) return null
    const sorted = dates.map((d) => new Date(d).getTime()).sort((a, b) => a - b)
    const gaps: number[] = []
    for (let i = 1; i < sorted.length; i++) {
      gaps.push((sorted[i] - sorted[i - 1]) / (1000 * 60 * 60 * 24))
    }
    return gaps.reduce((sum, g) => sum + g, 0) / gaps.length
  }

  const enriched = (customers || []).map((c) => {
    const lastOrderAt = lastOrderByCustomer.get(c.id) || null
    const daysSinceLastOrder = daysSince(lastOrderAt)
    const orderCount = orderCountByCustomer.get(c.id) || 0
    const totalSpend = totalSpendByCustomer.get(c.id) || 0

    // A subscription flag alone doesn't make someone "active" — they need
    // an actual plan set up or at least one real order. Someone marked
    // active in the database with no plan and no orders is an incomplete
    // signup, not a live subscriber, and shouldn't be counted or shown as
    // Active anywhere in the dashboard.
    const hasPlan = !!c.standing_plan_size
    const effectiveStatus =
      c.subscription_status === 'active' && !hasPlan && orderCount === 0
        ? 'incomplete'
        : c.subscription_status

    let lapsedTier: '30' | '60' | '90+' | null = null
    if (effectiveStatus !== 'active' && daysSinceLastOrder !== null) {
      if (daysSinceLastOrder >= 90) lapsedTier = '90+'
      else if (daysSinceLastOrder >= 60) lapsedTier = '60'
      else if (daysSinceLastOrder >= 30) lapsedTier = '30'
    }

    const isNewThisWeek = daysSince(c.created_at) !== null && daysSince(c.created_at)! <= 7
    const isLoyal = orderCount >= 8 // rough loyalty threshold, adjustable later
    const isWinBackCandidate =
      effectiveStatus !== 'active' && daysSinceLastOrder !== null && daysSinceLastOrder >= 14 && daysSinceLastOrder < 90

    const avgDaysBetweenOrders = avgDaysBetween(orderDatesByCustomer.get(c.id) || [])

    return {
      ...c,
      lastOrderAt,
      daysSinceLastOrder,
      orderCount,
      totalSpend,
      lapsedTier,
      isNewThisWeek,
      isLoyal,
      isWinBackCandidate,
      effectiveStatus,
      avgDaysBetweenOrders,
    }
  })

  return NextResponse.json({ customers: enriched })
}

// Toggles skip_next_order for a customer - identical to the customer's own
// self-service "Skip Next Order" button on their dashboard, just triggered
// by admin instead. Body: { customerId: string, skip: boolean }
export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Not authorized' }, { status: 401 })
  }

  const body = await req.json()
  const { customerId, skip, discountPercent, permanentPercent } = body || {}

  // Permanent discount: 20 or 40 off every order from now on, or 0 to remove.
  // Uses permanent_discount_percent, the field checkout and the charge paths
  // already read (same as the existing 40% accounts).
  if (customerId && permanentPercent !== undefined) {
    if (![0, 20, 40].includes(permanentPercent)) {
      return NextResponse.json({ error: 'Discount must be 20, 40 or 0' }, { status: 400 })
    }
    const { data: updated, error: permError } = await supabase
      .from('customer_profiles')
      .update({ permanent_discount_percent: permanentPercent })
      .eq('id', customerId)
      .select('id, permanent_discount_percent')
      .single()
    if (permError || !updated) {
      return NextResponse.json({ error: permError?.message || 'Customer not found' }, { status: 404 })
    }
    return NextResponse.json({ success: true, customer: updated })
  }

  // Gives a customer a one-off discount on their next order: 40, 20, or 0 to
  // take it away. Uses the same two fields every charge path already reads
  // (auto-fill, the saved-card charge, the new-card retry and the checkout
  // page's price), so the price they see is the price they're charged:
  //   40% -> winback_discount_pending (cleared when that order is charged)
  //   20% -> bonus_discount_orders_remaining = 1 (counted down when charged)
  // Orders 1-5 are already 20% off, so a 20% bump only changes the price
  // from order 6 onwards - for those customers nothing is stored.
  if (customerId && discountPercent !== undefined) {
    if (![0, 20, 40].includes(discountPercent)) {
      return NextResponse.json({ error: 'Discount must be 20, 40 or 0' }, { status: 400 })
    }
    const { data: cust, error: custError } = await supabase
      .from('customer_profiles')
      .select('id, orders_completed')
      .eq('id', customerId)
      .single()
    if (custError || !cust) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
    }
    if (discountPercent === 20 && (cust.orders_completed || 0) <= 5) {
      // Don't store a bonus that would sit unused and then switch on later.
      await supabase
        .from('customer_profiles')
        .update({ winback_discount_pending: false, bonus_discount_orders_remaining: 0 })
        .eq('id', customerId)
      return NextResponse.json({
        success: true,
        alreadyTwentyPercent: true,
        customer: { id: customerId, winback_discount_pending: false, bonus_discount_orders_remaining: 0 },
      })
    }
    const update =
      discountPercent === 40
        ? { winback_discount_pending: true, winback_discount_percent: 40, bonus_discount_orders_remaining: 0 }
        : discountPercent === 20
          ? { winback_discount_pending: false, winback_discount_percent: 40, bonus_discount_orders_remaining: 1 }
          : { winback_discount_pending: false, winback_discount_percent: 40, bonus_discount_orders_remaining: 0 }
    const { data: updated, error: updError } = await supabase
      .from('customer_profiles')
      .update(update)
      .eq('id', customerId)
      .select('id, winback_discount_pending, bonus_discount_orders_remaining')
      .single()
    if (updError) return NextResponse.json({ error: updError.message }, { status: 500 })
    await logWinback(supabase, {
      customerId,
      event: discountPercent === 40 ? 'flagged' : 'cleared',
      source: 'admin',
      note: `admin set ${discountPercent}%`,
    })
    return NextResponse.json({ success: true, customer: updated })
  }

  if (!customerId || typeof skip !== 'boolean') {
    return NextResponse.json({ error: 'Missing customerId or skip' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('customer_profiles')
    .update({ skip_next_order: skip })
    .eq('id', customerId)
    .select('id, skip_next_order')
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ success: true, customer: data })
}
