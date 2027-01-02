import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { fetchAllRows } from '@/lib/fetch-all'

export const dynamic = 'force-dynamic'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

function isAuthorized(req: NextRequest) {
  const session = req.cookies.get('pc_admin_session')?.value
  return !!session && session === process.env.ADMIN_SESSION_SECRET
}

// Orders placed before this were test data from setting up the site.
const LAUNCH_CUTOFF = '2026-08-04T00:00:00Z'
// Never went out. Free boxes and replacements do count: they still get cooked.
const NOT_COOKED = '(skipped,on_hold,reserved)'

const norm = (s: string | null | undefined) => (s || '').trim().toLowerCase()

// ?date=YYYY-MM-DD → one delivery day. ?date=YYYY → every delivery that year.
// ?date=total → everything since launch.
// No date → this year (2027 now, rolls over by itself). Always returns the list of days to pick from.
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return NextResponse.json({ error: 'Not authorized' }, { status: 401 })

  try {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date())
    const windowsRes = await supabase
      .from('menu_windows')
      .select('id, week_start_date')
      .order('week_start_date', { ascending: true })
    if (windowsRes.error) throw windowsRes.error

    const windows = (windowsRes.data || []).filter((w) => w.week_start_date >= LAUNCH_CUTOFF.slice(0, 10))
    const days = [...new Set(windows.map((w) => w.week_start_date as string))]
    const years = [...new Set(days.map((d) => d.slice(0, 4)))]
    const asked = req.nextUrl.searchParams.get('date')
    const date =
      asked === 'total' || (asked && (days.includes(asked) || years.includes(asked)))
        ? asked
        : years.includes(today.slice(0, 4))
          ? today.slice(0, 4)
          : 'total'

    // A year or the total covers many days, so those are picked out after loading.
    const isDay = days.includes(date)
    const windowIds = windows.filter((w) => w.week_start_date.startsWith(date)).map((w) => w.id)
    const rows = await fetchAllRows<{ menu_window_id: string | null; items: { name?: string; qty?: number }[] | null }>((from, to) => {
      let q = supabase
        .from('customer_window_orders')
        .select('id, menu_window_id, items')
        .not('status', 'in', NOT_COOKED)
        .not('cancelled', 'is', true)
        .gte('created_at', LAUNCH_CUTOFF)
      if (isDay) q = q.in('menu_window_id', windowIds)
      return q.order('id').range(from, to)
    })

    const inChoice = new Set(windowIds)
    const orders = date === 'total' ? rows : rows.filter((o) => !!o.menu_window_id && inChoice.has(o.menu_window_id))

    // Meals, breakfasts and desserts all count; only the delivery line is left out.
    let total = 0
    for (const o of orders)
      for (const i of o.items || []) if (norm(i.name) !== 'delivery') total += i.qty || 0

    return NextResponse.json({ date, today, days, years, total })
  } catch (e) {
    console.error('meal-counter failed', e)
    return NextResponse.json({ error: 'Could not count meals' }, { status: 500 })
  }
}
