import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createClient as createServerClient } from '@/utils/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { sendAdminAlertEmail, sendEmailViaNeo } from '@/lib/send-email'
import {
  REASONS,
  REQUEST_PHOTO_BUCKET,
  WAITING,
  firstNameOf,
  graceDeadlineMs,
  isReason,
  receivedEmail,
} from '@/lib/order-requests'

export const dynamic = 'force-dynamic'

const supabase = createServiceClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

const failed = (message: string, status = 400, extra: object = {}) =>
  NextResponse.json({ error: message, ...extra }, { status })

async function currentUser() {
  const cookieStore = await cookies()
  const auth = createServerClient(cookieStore)
  const {
    data: { user },
  } = await auth.auth.getUser()
  return user
}

const REQUEST_COLUMNS =
  'id, request_number, order_id, customer_id, reason, message, photos, status, dispute_count, refund_amount, decided_at, created_at, updated_at'

// Everything a customer sees about one of their own requests.
async function loadDetail(id: string, userId: string) {
  const { data: request } = await supabase.from('order_requests').select(REQUEST_COLUMNS).eq('id', id).maybeSingle()
  if (!request || request.customer_id !== userId) return null

  const [{ data: order }, { data: messages }] = await Promise.all([
    supabase
      .from('customer_window_orders')
      .select('id, order_number, items, total_amount, delivery_day, created_at, menu_windows(week_start_date, cutoff_datetime)')
      .eq('id', request.order_id)
      .maybeSingle(),
    supabase
      .from('order_request_messages')
      .select('id, sender, kind, body, created_at, edited_at')
      .eq('request_id', id)
      .order('created_at'),
  ])

  const photos: string[] = []
  for (const path of request.photos || []) {
    const { data } = await supabase.storage.from(REQUEST_PHOTO_BUCKET).createSignedUrl(path, 3600)
    if (data?.signedUrl) photos.push(data.signedUrl)
  }
  return { request: { ...request, photos: undefined }, photos, order, messages: messages || [] }
}

export async function GET(req: NextRequest) {
  const user = await currentUser()
  if (!user) return failed('Please sign in', 401)

  const id = req.nextUrl.searchParams.get('id')
  if (id) {
    const detail = await loadDetail(id, user.id)
    if (!detail) return failed('Request not found', 404)
    return NextResponse.json(detail)
  }

  const { data, error } = await supabase
    .from('order_requests')
    .select('id, request_number, order_id, reason, status, dispute_count, created_at, updated_at, customer_window_orders(order_number)')
    .eq('customer_id', user.id)
    .order('created_at', { ascending: false })
  if (error) return failed('Could not load your requests', 500)

  const requests = (data || []).map((r: any) => {
    const o = Array.isArray(r.customer_window_orders) ? r.customer_window_orders[0] : r.customer_window_orders
    const { customer_window_orders, ...rest } = r
    return { ...rest, order_number: o?.order_number ?? null }
  })
  return NextResponse.json({ requests })
}

// Raise a new request about an order.
export async function POST(req: NextRequest) {
  const user = await currentUser()
  if (!user) return failed('Please sign in', 401)

  const body = await req.json().catch(() => null)
  const orderId = typeof body?.orderId === 'string' ? body.orderId : ''
  const reason = body?.reason
  const message = String(body?.message || '').trim().slice(0, 2000)
  if (!orderId) return failed('Missing order')
  if (!isReason(reason)) return failed('Choose what the problem is')
  if (message.length < 3) return failed('Tell us a little about what happened')

  const { data: order } = await supabase
    .from('customer_window_orders')
    .select('id, order_number, customer_id, status, cancelled, created_at, ship_full_name, menu_windows(cutoff_datetime)')
    .eq('id', orderId)
    .maybeSingle()
  if (!order || order.customer_id !== user.id) return failed('Order not found', 404)
  if (order.cancelled) return failed('This order is already cancelled.')
  if (order.status === 'skipped') return failed('This week was skipped, so there is nothing to raise.')

  // Before the grace period ends they can still cancel themselves, for free.
  if (reason === 'cancel' && Date.now() <= graceDeadlineMs(order as any)) {
    return failed('You can still cancel this order for free from Order History, so there is no need to raise a request.')
  }

  const { data: existing } = await supabase
    .from('order_requests')
    .select('id, status')
    .eq('order_id', orderId)
    .in('status', [...WAITING, 'approved', 'declined'])
    .limit(1)
  if (existing && existing.length) {
    return failed('You have already raised a request for this order.', 409, { requestId: existing[0].id })
  }

  const { data: created, error } = await supabase
    .from('order_requests')
    .insert({ order_id: orderId, customer_id: user.id, reason, message })
    .select('id, request_number')
    .single()
  if (error || !created) return failed('Could not send your request. Please try again.', 500)

  await supabase.from('order_request_messages').insert({ request_id: created.id, sender: 'customer', kind: 'message', body: message })

  const firstName = firstNameOf(order.ship_full_name || (user.user_metadata as any)?.full_name)
  const email = user.email
  if (email) {
    const mail = receivedEmail(firstName, created.request_number, created.id)
    await sendEmailViaNeo(email, mail.subject, mail.html).catch(() => {})
  }
  await sendAdminAlertEmail(
    `New order request #${created.request_number}`,
    `${order.ship_full_name || email || 'A customer'} raised a request about order #PC-${order.order_number}.\n\nReason: ${REASONS[reason]}\n\n${message}\n\nOpen admin → Requests to answer it.`
  ).catch(() => {})

  return NextResponse.json({ id: created.id, request_number: created.request_number })
}

// A customer adding a message, or disputing a decline (once).
export async function PATCH(req: NextRequest) {
  const user = await currentUser()
  if (!user) return failed('Please sign in', 401)

  const body = await req.json().catch(() => null)
  const id = typeof body?.id === 'string' ? body.id : ''
  const action = body?.action
  const message = String(body?.message || '').trim().slice(0, 2000)
  if (!id || (action !== 'message' && action !== 'dispute')) return failed('Bad request')

  const { data: request } = await supabase
    .from('order_requests')
    .select('id, request_number, customer_id, order_id, status, dispute_count')
    .eq('id', id)
    .maybeSingle()
  if (!request || request.customer_id !== user.id) return failed('Request not found', 404)

  if (action === 'message') {
    if (!WAITING.includes(request.status)) return failed('This request is closed, so you can no longer add messages.')
    if (message.length < 1) return failed('Type a message first')
    await supabase.from('order_request_messages').insert({ request_id: id, sender: 'customer', kind: 'message', body: message })
    await supabase.from('order_requests').update({ updated_at: new Date().toISOString() }).eq('id', id)
    return NextResponse.json({ ok: true })
  }

  // Dispute: only after a decline, and only once.
  if (request.status !== 'declined' || request.dispute_count >= 1) {
    return failed('This decision can no longer be disputed.')
  }
  const body2 = message || 'I would like you to look at this again.'
  await supabase.from('order_request_messages').insert({ request_id: id, sender: 'customer', kind: 'dispute', body: body2 })
  await supabase
    .from('order_requests')
    .update({ status: 'disputed', dispute_count: request.dispute_count + 1, updated_at: new Date().toISOString() })
    .eq('id', id)

  await sendAdminAlertEmail(
    `Dispute raised on request #${request.request_number}`,
    `The customer disputed your decision on request #${request.request_number}.\n\n${body2}\n\nOpen admin → Requests to answer it.`
  ).catch(() => {})

  return NextResponse.json({ ok: true })
}
