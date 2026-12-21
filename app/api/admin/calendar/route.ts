import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { fetchAllRows } from '@/lib/fetch-all'

export const dynamic = 'force-dynamic'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

const COLUMNS = 'id, task_date, title, notes, priority, done_at'
const PRIORITIES = ['must', 'important', 'normal']
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

function isAuthorized(req: NextRequest) {
  const session = req.cookies.get('pc_admin_session')?.value
  return !!session && session === process.env.ADMIN_SESSION_SECRET
}
const denied = () => NextResponse.json({ error: 'Not authorized' }, { status: 401 })
const failed = (message: string, status = 500) => NextResponse.json({ error: message }, { status })

// Every task, plus the delivery days and cutoffs the website already knows about.
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return denied()
  try {
    const [tasks, windows] = await Promise.all([
      fetchAllRows((from, to) =>
        supabase.from('calendar_tasks').select(COLUMNS).order('created_at').order('id').range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabase
          .from('menu_windows')
          .select('id, week_start_date, cutoff_datetime, available, local_only')
          .order('week_start_date')
          .order('id')
          .range(from, to)
      ),
    ])
    return NextResponse.json({ tasks, windows })
  } catch (err: any) {
    return failed(err.message)
  }
}

// Reads the editable fields out of a request. Returns an error message if one is wrong.
function readFields(body: any): { fields: Record<string, string | null>; error?: string } {
  const fields: Record<string, string | null> = {}
  if (body.title !== undefined) {
    const title = String(body.title).trim().slice(0, 300)
    if (!title) return { fields, error: 'Type a task first' }
    fields.title = title
  }
  if (body.notes !== undefined) fields.notes = String(body.notes || '').trim().slice(0, 6000) || null
  if (body.task_date !== undefined) {
    if (!isDate(body.task_date)) return { fields, error: 'Pick a date' }
    fields.task_date = body.task_date
  }
  if (body.priority !== undefined) {
    if (!PRIORITIES.includes(body.priority)) return { fields, error: 'Unknown colour' }
    fields.priority = body.priority
  }
  if (body.done !== undefined) fields.done_at = body.done ? new Date().toISOString() : null
  return { fields }
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) return denied()
  const body = await req.json().catch(() => null)
  if (!body?.title || !body?.task_date) return failed('Type a task first', 400)
  const { fields, error: bad } = readFields(body)
  if (bad) return failed(bad, 400)
  const { data, error } = await supabase.from('calendar_tasks').insert(fields).select(COLUMNS).single()
  if (error) return failed(error.message)
  return NextResponse.json({ task: data })
}

export async function PATCH(req: NextRequest) {
  if (!isAuthorized(req)) return denied()
  const body = await req.json().catch(() => null)
  if (!body?.id) return failed('Bad request', 400)
  const { fields, error: bad } = readFields(body)
  if (bad) return failed(bad, 400)
  if (!Object.keys(fields).length) return failed('Nothing to change', 400)
  const { data, error } = await supabase
    .from('calendar_tasks')
    .update(fields)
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
  const { error } = await supabase.from('calendar_tasks').delete().eq('id', id)
  if (error) return failed(error.message)
  return NextResponse.json({ success: true })
}
