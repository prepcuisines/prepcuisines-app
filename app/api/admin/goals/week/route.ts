import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const isMonday = (v: string) => new Date(`${v}T12:00:00Z`).getUTCDay() === 1

function isAuthorized(req: NextRequest) {
  const session = req.cookies.get('pc_admin_session')?.value
  return !!session && session === process.env.ADMIN_SESSION_SECRET
}
const denied = () => NextResponse.json({ error: 'Not authorized' }, { status: 401 })
const failed = (message: string, status = 500) => NextResponse.json({ error: message }, { status })

// Every weekly log and review (small tables: one row per task per week).
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return denied()
  const [logs, reviews] = await Promise.all([
    supabase.from('goal_week_logs').select('week_start, task_id, done_count, note').order('week_start'),
    supabase.from('goal_week_reviews').select('week_start, wins, improve').order('week_start'),
  ])
  if (logs.error) return failed(logs.error.message)
  if (reviews.error) return failed(reviews.error.message)
  return NextResponse.json({ logs: logs.data, reviews: reviews.data })
}

// Save one task's number/note for a week, or the week's review.
export async function PUT(req: NextRequest) {
  if (!isAuthorized(req)) return denied()
  const body = await req.json().catch(() => null)
  const week = body?.week
  if (!isDate(week) || !isMonday(week)) return failed('Bad week', 400)
  const now = new Date().toISOString()

  if (body.task_id) {
    const done_count = Math.max(0, Math.min(9999, Math.round(Number(body.done_count) || 0)))
    const note = String(body.note || '').trim().slice(0, 2000) || null
    const { error } = await supabase
      .from('goal_week_logs')
      .upsert({ week_start: week, task_id: body.task_id, done_count, note, updated_at: now })
    if (error) return failed(error.message)
    return NextResponse.json({ ok: true })
  }

  const wins = String(body?.wins || '').trim().slice(0, 4000) || null
  const improve = String(body?.improve || '').trim().slice(0, 4000) || null
  const { error } = await supabase.from('goal_week_reviews').upsert({ week_start: week, wins, improve, updated_at: now })
  if (error) return failed(error.message)
  return NextResponse.json({ ok: true })
}
