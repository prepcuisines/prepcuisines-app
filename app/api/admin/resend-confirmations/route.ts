import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { sendOrderConfirmationEmailToCustomer } from '@/lib/send-email'

export const maxDuration = 120

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

function isAuthorized(req: NextRequest) {
  const session = req.cookies.get('pc_admin_session')?.value
  return !!session && session === process.env.ADMIN_SESSION_SECRET
}

// Default start: when Neo suspended the mailbox (27 Dec 2026, 23:42 UTC).
const DEFAULT_SINCE = '2026-12-27T23:42:00Z'
const SKIP_STATUSES = ['cancelled', 'skipped', 'on_hold', 'moved']

async function loadOrders(since: string) {
  const { data, error } = await supabase
    .from('customer_window_orders')
    .select('id, order_number, customer_id, status, items, total_amount, delivery_day, created_at, ship_full_name, ship_email, ship_postcode')
    .gte('created_at', since)
    .order('created_at', { ascending: true })
    .limit(2000)
  if (error) throw new Error(error.message)
  return (data || []).filter((o: any) => !SKIP_STATUSES.includes(o.status))
}

// POST { since?, send?: boolean }. Without send:true it only lists who would get an email.
export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) return NextResponse.json({ error: 'Not authorized' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const since = body.since ? new Date(body.since).toISOString() : DEFAULT_SINCE
  const orders = await loadOrders(since)

  const ids = Array.from(new Set(orders.map((o: any) => o.customer_id).filter(Boolean))) as string[]
  const { data: profiles } = ids.length
    ? await supabase.from('customer_profiles').select('id, email, full_name, postcode').in('id', ids)
    : { data: [] }
  const profileById = new Map((profiles || []).map((p: any) => [p.id, p]))

  // First order per customer, to tell new customers from repeat ones.
  const { data: firsts } = ids.length
    ? await supabase.from('customer_window_orders').select('id, customer_id, created_at').in('customer_id', ids).order('created_at', { ascending: true }).limit(5000)
    : { data: [] }
  const firstOrderOf = new Map<string, string>()
  for (const r of firsts || []) if (!firstOrderOf.has((r as any).customer_id)) firstOrderOf.set((r as any).customer_id, (r as any).id)

  const list = orders.map((o: any) => {
    const p: any = o.customer_id ? profileById.get(o.customer_id) : null
    return {
      order: o,
      email: (p?.email || o.ship_email || '').trim(),
      name: p?.full_name || o.ship_full_name || 'there',
      postcode: p?.postcode || o.ship_postcode || '',
      isFirst: !!o.customer_id && firstOrderOf.get(o.customer_id) === o.id,
    }
  })

  if (!body.send) {
    return NextResponse.json({
      since,
      count: list.length,
      missingEmail: list.filter((l) => !l.email).length,
      orders: list.map((l) => ({ orderNumber: l.order.order_number, name: l.name, email: l.email, status: l.order.status, createdAt: l.order.created_at })),
    })
  }

  let sent = 0
  const failed: { orderNumber: number | null; email: string }[] = []
  for (const l of list) {
    if (!l.email) { failed.push({ orderNumber: l.order.order_number, email: '(no email)' }); continue }
    try {
      await sendOrderConfirmationEmailToCustomer(
        l.email,
        String(l.name).split(' ')[0],
        l.order.total_amount || 0,
        l.order.delivery_day || 'your',
        l.order.items || [],
        l.order.status || '',
        l.order.status !== 'payg_order',
        l.isFirst,
        l.postcode,
        l.order.order_number ?? null
      )
      sent += 1
    } catch {
      failed.push({ orderNumber: l.order.order_number, email: l.email })
    }
    await new Promise((r) => setTimeout(r, 600)) // stay inside Resend's rate limit
  }
  return NextResponse.json({ since, sent, failed })
}
