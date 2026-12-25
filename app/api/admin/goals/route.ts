import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { fetchAllRows } from '@/lib/fetch-all'

export const dynamic = 'force-dynamic'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

const COLUMNS = 'id, title, notes, kind, due_on, done_at, sort, target'
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

function isAuthorized(req: NextRequest) {
  const session = req.cookies.get('pc_admin_session')?.value
  return !!session && session === process.env.ADMIN_SESSION_SECRET
}
const denied = () => NextResponse.json({ error: 'Not authorized' }, { status: 401 })
const failed = (message: string, status = 500) => NextResponse.json({ error: message }, { status })

// Meals in an order, leaving out the delivery line.
function mealsIn(items: unknown): number {
  if (!Array.isArray(items)) return 0
  return items.reduce((sum, i: any) => {
    if (/^delivery/i.test(String(i?.name || ''))) return sum
    return sum + (Number(i?.qty) || 0)
  }, 0)
}

// Monday (YYYY-MM-DD) of the week a date falls in.
function mondayOf(day: string) {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

// The checklist, plus meals per week (Mon–Sun, by delivery window) for the last 12 weeks.
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return denied()
  try {
    const since = new Date(Date.now() - 13 * 7 * 86400000).toISOString().slice(0, 10)
    const [{ data: tasks, error }, { data: windows, error: wErr }] = await Promise.all([
      supabase.from('goal_tasks').select(COLUMNS).order('sort').order('created_at'),
      supabase.from('menu_windows').select('id, week_start_date').gte('week_start_date', since),
    ])
    if (error) throw error
    if (wErr) throw wErr
    const weekOf = new Map((windows || []).map((w) => [w.id, mondayOf(w.week_start_date)]))
    const ids = Array.from(weekOf.keys())
    const orders = ids.length
      ? await fetchAllRows((from, to) =>
          supabase
            .from('customer_window_orders')
            .select('id, menu_window_id, items, cancelled')
            .in('menu_window_id', ids)
            .order('id')
            .range(from, to)
        )
      : []
    const weeks: Record<string, number> = {}
    for (const o of orders as any[]) {
      if (o.cancelled) continue
      const wk = weekOf.get(o.menu_window_id)
      if (wk) weeks[wk] = (weeks[wk] || 0) + mealsIn(o.items)
    }
    return NextResponse.json({ tasks, weeks })
  } catch (err: any) {
    return failed(err.message)
  }
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) return denied()
  const body = await req.json().catch(() => null)
  const title = String(body?.title || '').trim().slice(0, 300)
  if (!title) return failed('Type the task first', 400)
  const kind = body?.kind === 'weekly' ? 'weekly' : 'once'
  const due_on = isDate(body?.due_on) ? body.due_on : null
  const target = kind === 'weekly' ? Math.max(1, Math.min(9999, Math.round(Number(body?.target) || 1))) : null
  const { data, error } = await supabase
    .from('goal_tasks')
    .insert({ title, kind, due_on, target, sort: 1000 })
    .select(COLUMNS)
    .single()
  if (error) return failed(error.message)
  return NextResponse.json({ task: data })
}

export async function PATCH(req: NextRequest) {
  if (!isAuthorized(req)) return denied()
  const body = await req.json().catch(() => null)
  if (!body?.id || typeof body.done !== 'boolean') return failed('Bad request', 400)
  const { data, error } = await supabase
    .from('goal_tasks')
    .update({ done_at: body.done ? new Date().toISOString() : null })
    .eq('id', body.id)
    .select(COLUMNS)
    .single()
  if (error) return failed(error.message)
  return NextResponse.json({ task: data })
}

export async function DELETE(req: NextRequest) {
  if (!isAuthorized(req)) return denied()
  const id = req.nextUrl.searchParams.get('id')
  if (!id) return failed('Bad request', 400)
  const { error } = await supabase.from('goal_tasks').delete().eq('id', id)
  if (error) return failed(error.message)
  return NextResponse.json({ ok: true })
}
