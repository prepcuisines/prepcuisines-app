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

// ?date=YYYY-MM-DD → one delivery day. ?date=total → everything since launch.
// No date → the next delivery day. Always returns the list of days to pick from.
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return NextResponse.json({ error: 'Not authorized' }, { status: 401 })

  try {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date())
    const [windowsRes, itemsRes] = await Promise.all([
      supabase.from('menu_windows').select('id, week_start_date').order('week_start_date', { ascending: true }),
      supabase.from('menu_items').select('name, category'),
    ])
    if (windowsRes.error) throw windowsRes.error
    if (itemsRes.error) throw itemsRes.error

    const windows = (windowsRes.data || []).filter((w) => w.week_start_date >= LAUNCH_CUTOFF.slice(0, 10))
    const days = [...new Set(windows.map((w) => w.week_start_date as string))]
    const asked = req.nextUrl.searchParams.get('date')
    const date =
      asked === 'total' || (asked && days.includes(asked))
        ? asked
        : days.find((d) => d >= today) || days[days.length - 1] || 'total'

    const windowIds = windows.filter((w) => w.week_start_date === date).map((w) => w.id)
    const orders = await fetchAllRows<{ items: { name?: string; qty?: number }[] | null }>((from, to) => {
      let q = supabase
        .from('customer_window_orders')
        .select('id, items')
        .not('status', 'in', NOT_COOKED)
        .not('cancelled', 'is', true)
        .gte('created_at', LAUNCH_CUTOFF)
      if (date !== 'total') q = q.in('menu_window_id', windowIds)
      return q.order('id').range(from, to)
    })

    const sides = new Set(
      (itemsRes.data || []).filter((m) => m.category === 'breakfast' || m.category === 'dessert').map((m) => norm(m.name))
    )
    let meals = 0
    let extras = 0
    for (const o of orders)
      for (const i of o.items || []) {
        const name = norm(i.name)
        if (name === 'delivery') continue
        if (sides.has(name)) extras += i.qty || 0
        else meals += i.qty || 0
      }

    return NextResponse.json({ date, today, days, meals, extras, orders: orders.length })
  } catch (e) {
    console.error('meal-counter failed', e)
    return NextResponse.json({ error: 'Could not count meals' }, { status: 500 })
  }
}
