import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

const COLUMNS = 'id, name, area, contact_name, phone, email, status, notes, email_sent_on, follow_up_on, created_at'
const STATUSES = ['new', 'emailed', 'talking', 'customer', 'no']
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

function isAuthorized(req: NextRequest) {
  const session = req.cookies.get('pc_admin_session')?.value
  return !!session && session === process.env.ADMIN_SESSION_SECRET
}
const denied = () => NextResponse.json({ error: 'Not authorized' }, { status: 401 })
const failed = (message: string, status = 500) => NextResponse.json({ error: message }, { status })

function readFields(body: any): { fields: Record<string, string | null>; error?: string } {
  const fields: Record<string, string | null> = {}
  if (body.name !== undefined) {
    const name = String(body.name).trim().slice(0, 200)
    if (!name) return { fields, error: 'Type the gym name first' }
    fields.name = name
  }
  for (const key of ['contact_name', 'phone', 'email'] as const) {
    if (body[key] !== undefined) fields[key] = String(body[key] || '').trim().slice(0, 200) || null
  }
  if (body.area !== undefined) {
    const area = String(body.area || '').trim().slice(0, 80)
    if (!area) return { fields, error: 'Choose an area' }
    fields.area = area
  }
  if (body.notes !== undefined) fields.notes = String(body.notes || '').trim().slice(0, 4000) || null
  for (const key of ['email_sent_on', 'follow_up_on'] as const) {
    if (body[key] === undefined) continue
    if (body[key] === null || body[key] === '') fields[key] = null
    else if (isDate(body[key])) fields[key] = body[key]
    else return { fields, error: 'Pick a valid date' }
  }
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) return { fields, error: 'Unknown status' }
    fields.status = body.status
  }
  return { fields }
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return denied()
  const { data, error } = await supabase.from('gym_leads').select(COLUMNS).order('created_at').order('id')
  if (error) return failed(error.message)
  return NextResponse.json({ gyms: data })
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) return denied()
  const body = await req.json().catch(() => null)
  if (!body?.name) return failed('Type the gym name first', 400)
  const { fields, error: bad } = readFields(body)
  if (bad) return failed(bad, 400)
  const { data, error } = await supabase.from('gym_leads').insert(fields).select(COLUMNS).single()
  if (error) return failed(error.message)
  return NextResponse.json({ gym: data })
}

export async function PATCH(req: NextRequest) {
  if (!isAuthorized(req)) return denied()
  const body = await req.json().catch(() => null)
  if (!body?.id) return failed('Bad request', 400)
  const { fields, error: bad } = readFields(body)
  if (bad) return failed(bad, 400)
  if (!Object.keys(fields).length) return failed('Nothing to change', 400)
  const { data, error } = await supabase.from('gym_leads').update(fields).eq('id', body.id).select(COLUMNS).single()
  if (error) return failed(error.message)
  return NextResponse.json({ gym: data })
}

export async function DELETE(req: NextRequest) {
  if (!isAuthorized(req)) return denied()
  const id = req.nextUrl.searchParams.get('id')
  if (!id) return failed('Bad request', 400)
  const { error } = await supabase.from('gym_leads').delete().eq('id', id)
  if (error) return failed(error.message)
  return NextResponse.json({ success: true })
}
