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

// Everything before go-live was test data from setting up the site — real
// customer activity only starts from this point on.
const LAUNCH_CUTOFF = '2026-08-04T00:00:00Z'

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Not authorized' }, { status: 401 })
  }

  const now = new Date()
  const startOfWeek = new Date(now)
  startOfWeek.setDate(now.getDate() - 7)
  const startOfWeekIso =
    startOfWeek.toISOString() > LAUNCH_CUTOFF ? startOfWeek.toISOString() : LAUNCH_CUTOFF

  // Everyone on the customer list: people with an account, plus people who have
  // only given their email (website popup, Shopify list). Someone who is both
  // counts once. Same rule as the Customers tab.
  const [accountRows, leadRows] = await Promise.all([
    fetchAllRows<{ email: string | null }>((from, to) =>
      supabase
        .from('customer_profiles')
        .select('id, email')
        .gte('created_at', LAUNCH_CUTOFF)
        .order('id')
        .range(from, to)
    ),
    fetchAllRows<{ email: string | null }>((from, to) =>
      supabase.from('marketing_leads').select('id, email').order('id').range(from, to)
    ),
  ])
  const normEmail = (e: string | null) => (e || '').trim().toLowerCase()
  const accountEmails = new Set(accountRows.map((r) => normEmail(r.email)))
  const totalCustomers =
    accountRows.length + leadRows.filter((l) => !accountEmails.has(normEmail(l.email))).length

  // "Active" requires an actual plan or at least one real order — a
  // database flag alone (e.g. an incomplete signup) doesn't count, same
  // rule as the Customers tab uses.
  const { data: activeCandidates } = await supabase
    .from('customer_profiles')
    .select('id, standing_plan_size')
    .eq('subscription_status', 'active')
    .gte('created_at', LAUNCH_CUTOFF)

  const linkedOrders = await fetchAllRows<{ customer_id: string | null }>((from, to) =>
    supabase
      .from('customer_window_orders')
      .select('id, customer_id')
      .not('customer_id', 'is', null)
      .order('id')
      .range(from, to)
  )
  const customerIdsWithOrders = new Set(linkedOrders.map((o) => o.customer_id))
  const activeProfileSubscriptions = (activeCandidates || []).filter(
    (c) => !!c.standing_plan_size || customerIdsWithOrders.has(c.id)
  ).length

  // Recurring manual/PAYG-style orders (no customer_profiles row at all, e.g.
  // no card on file) are a real ongoing subscription too - only count ones
  // not already linked to a profile, to avoid double-counting.
  const { count: activeManualOrders } = await supabase
    .from('recurring_manual_orders')
    .select('id', { count: 'exact', head: true })
    .eq('active', true)
    .is('matched_customer_id', null)

  const activeSubscriptions = activeProfileSubscriptions + (activeManualOrders || 0)

  const { count: newSignupsThisWeek } = await supabase
    .from('customer_profiles')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', startOfWeekIso)

  // ── Shopify-style range block: ?from=YYYY-MM-DD&to=YYYY-MM-DD ──────
  const url = new URL(req.url)
  const fromParam = url.searchParams.get('from')
  const toParam = url.searchParams.get('to')
  const rangeStart = new Date(`${fromParam || new Date().toISOString().slice(0, 10)}T00:00:00`)
  const rangeEnd = new Date(`${toParam || fromParam || new Date().toISOString().slice(0, 10)}T23:59:59.999`)
  const rangeStartIso =
    rangeStart.toISOString() > LAUNCH_CUTOFF ? rangeStart.toISOString() : LAUNCH_CUTOFF

  const rangeOrders = await fetchAllRows<any>((from, to) =>
    supabase
      .from('customer_window_orders')
      .select('total_amount, items, cancelled, status, created_at')
      .gte('created_at', rangeStartIso)
      .lte('created_at', rangeEnd.toISOString())
      .order('id')
      .range(from, to)
  )

  const realRangeOrders = rangeOrders.filter(
    (o) => !o.cancelled && o.status !== 'redo' && o.status !== 'skipped' && o.status !== 'imported'
  )
  const rangeSales = realRangeOrders.reduce((s, o) => s + (o.total_amount || 0), 0)
  const rangeMeals = realRangeOrders.reduce(
    (s, o) =>
      s +
      (o.items || []).reduce(
        (t: number, i: any) => t + (i.name !== 'Delivery' ? i.qty || 0 : 0),
        0
      ),
    0
  )
  // Free promo/creator orders (£0) stay in the order count but don't pull the average basket down.
  const paidRangeOrders = realRangeOrders.filter((o) => Number(o.total_amount || 0) > 0)
  const { count: rangeNewCustomers } = await supabase
    .from('customer_profiles')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', rangeStartIso)
    .lte('created_at', rangeEnd.toISOString())

  const range = {
    from: fromParam || new Date().toISOString().slice(0, 10),
    to: toParam || fromParam || new Date().toISOString().slice(0, 10),
    sales: rangeSales,
    orders: realRangeOrders.length,
    meals: rangeMeals,
    avgBasket: paidRangeOrders.length ? rangeSales / paidRangeOrders.length : 0,
    newCustomers: rangeNewCustomers || 0,
  }

  const { data: recentOrders } = await supabase
    .from('customer_window_orders')
    .select('total_amount, created_at')
    .gte('created_at', startOfWeekIso)

  const revenueThisWeek = (recentOrders || []).reduce(
    (sum, o) => sum + (o.total_amount || 0),
    0
  )

  // Average LTV — total revenue per identified customer who has actually
  // ordered. PAYG/guest orders (no customer_id) aren't attributable to a
  // specific customer, so they're excluded from this average.
  const allOrdersForLtv = await fetchAllRows<{ customer_id: string | null; total_amount: number | null }>((from, to) =>
    supabase
      .from('customer_window_orders')
      .select('customer_id, total_amount')
      .not('status', 'in', NOT_A_SALE)
      .not('cancelled', 'is', true)
      .gte('created_at', LAUNCH_CUTOFF)
      .not('customer_id', 'is', null)
      .order('id')
      .range(from, to)
  )

  const spendByCustomer = new Map<string, number>()
  for (const o of allOrdersForLtv) {
    if (!o.customer_id) continue
    spendByCustomer.set(
      o.customer_id,
      (spendByCustomer.get(o.customer_id) || 0) + (o.total_amount || 0)
    )
  }
  const spendValues = Array.from(spendByCustomer.values())
  const averageLtv =
    spendValues.length > 0
      ? spendValues.reduce((sum, v) => sum + v, 0) / spendValues.length
      : 0

  // Today's snapshot — genuinely "today" in UK terms (midnight to now).
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const { data: todaysOrders } = await supabase
    .from('customer_window_orders')
    .select('items')
    .gte('created_at', startOfToday.toISOString())

  const todaysOrderCount = (todaysOrders || []).length
  const todaysMeals = (todaysOrders || []).reduce(
    (sum, o) =>
      sum +
      (o.items || []).reduce(
        (s: number, i: any) => s + (i.name !== 'Delivery' ? i.qty || 0 : 0),
        0
      ),
    0
  )
  const todaysAvgBasket = todaysOrderCount > 0 ? todaysMeals / todaysOrderCount : 0

  // Average meals per order across everything since launch — a proxy for
  // whether bundles/upsells are working.
  const { data: allItemsOrders } = await supabase
    .from('customer_window_orders')
    .select('items')
    .gte('created_at', LAUNCH_CUTOFF)

  const totalMealsAllTime = (allItemsOrders || []).reduce(
    (sum, o) =>
      sum +
      (o.items || []).reduce(
        (s: number, i: any) => s + (i.name !== 'Delivery' ? i.qty || 0 : 0),
        0
      ),
    0
  )
  const avgMealsPerOrder =
    (allItemsOrders || []).length > 0 ? totalMealsAllTime / (allItemsOrders || []).length : 0

  return NextResponse.json({
    range,
    totalCustomers: totalCustomers || 0,
    activeSubscriptions: activeSubscriptions || 0,
    newSignupsThisWeek: newSignupsThisWeek || 0,
    revenueThisWeek,
    ordersThisWeek: (recentOrders || []).length,
    averageLtv,
    ltvCustomerCount: spendValues.length,
    todaysOrderCount,
    todaysMeals,
    todaysAvgBasket,
    avgMealsPerOrder,
  })
}
