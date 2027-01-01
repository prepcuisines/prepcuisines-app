import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createClient } from '@supabase/supabase-js'
import { sendEmailViaNeo } from '@/lib/send-email'
import {
  REASONS,
  REQUEST_PHOTO_BUCKET,
  WAITING,
  approveMessage,
  deadlineText,
  finalDeclineMessage,
  firstNameOf,
  graceDeclineMessage,
  graceDeadlineMs,
  updateEmail,
} from '@/lib/order-requests'

export const dynamic = 'force-dynamic'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

async function isAdmin() {
  const store = await cookies()
  const session = store.get('pc_admin_session')?.value
  return !!session && !!process.env.ADMIN_SESSION_SECRET && session === process.env.ADMIN_SESSION_SECRET
}

const failed = (message: string, status = 400) => NextResponse.json({ error: message }, { status })

// GET            -> list (waiting first) + waiting count
// GET ?id=<uuid> -> one request in full
export async function GET(req: NextRequest) {
  if (!(await isAdmin())) return failed('Unauthorised', 401)

  const id = req.nextUrl.searchParams.get('id')
  if (!id) {
    const { data, error } = await supabase
      .from('order_requests')
      .select(
        'id, request_number, reason, status, dispute_count, created_at, updated_at, customer_window_orders(order_number, ship_full_name, total_amount)'
      )
      .order('created_at', { ascending: false })
      .limit(300)
    if (error) return failed('Could not load requests', 500)

    const rows = (data || []).map((r: any) => {
      const o = Array.isArray(r.customer_window_orders) ? r.customer_window_orders[0] : r.customer_window_orders
      const { customer_window_orders, ...rest } = r
      return {
        ...rest,
        reason_label: REASONS[r.reason as keyof typeof REASONS] || r.reason,
        order_number: o?.order_number ?? null,
        customer_name: o?.ship_full_name ?? null,
        total_amount: o?.total_amount ?? null,
      }
    })
    rows.sort((a, b) => {
      const aw = WAITING.includes(a.status) ? 0 : 1
      const bw = WAITING.includes(b.status) ? 0 : 1
      return aw - bw || +new Date(b.created_at) - +new Date(a.created_at)
    })
    return NextResponse.json({ requests: rows, waiting: rows.filter((r) => WAITING.includes(r.status)).length })
  }

  const { data: request } = await supabase.from('order_requests').select('*').eq('id', id).maybeSingle()
  if (!request) return failed('Request not found', 404)

  const [{ data: order }, { data: messages }, { data: profile }] = await Promise.all([
    supabase
      .from('customer_window_orders')
      .select(
        'id, order_number, items, total_amount, refunded_amount, delivery_day, status, fulfilled, cancelled, stripe_payment_intent_id, ship_full_name, ship_email, created_at, menu_windows(week_start_date, cutoff_datetime)'
      )
      .eq('id', request.order_id)
      .maybeSingle(),
    supabase.from('order_request_messages').select('id, sender, kind, body, created_at, edited_at').eq('request_id', id).order('created_at'),
    supabase.from('customer_profiles').select('email, full_name').eq('id', request.customer_id).maybeSingle(),
  ])

  const photos: string[] = []
  for (const path of request.photos || []) {
    const { data } = await supabase.storage.from(REQUEST_PHOTO_BUCKET).createSignedUrl(path, 3600)
    if (data?.signedUrl) photos.push(data.signedUrl)
  }

  const deadline = order ? graceDeadlineMs(order as any) : null
  return NextResponse.json({
    request: { ...request, photos: undefined },
    reason_label: REASONS[request.reason as keyof typeof REASONS] || request.reason,
    photos,
    order,
    customer: { name: order?.ship_full_name || profile?.full_name || null, email: order?.ship_email || profile?.email || null },
    grace_deadline: deadline ? new Date(deadline).toISOString() : null,
    grace_deadline_text: deadline ? deadlineText(deadline) : null,
    stripe_url: order?.stripe_payment_intent_id
      ? `https://dashboard.stripe.com/payments/${order.stripe_payment_intent_id}`
      : null,
    messages: messages || [],
  })
}

// PATCH { id, action, message?, refund_amount?, notify? }
// actions: decline_grace | decline | approve | reply | close | edit
// edit { message_id, message } rewrites one of our own messages, on open or
// closed requests. The first wording is kept in original_body for disputes.
// Refunds are never made here. "approve" only records the decision and tells
// the customer; the refund itself is done by hand in Stripe.
export async function PATCH(req: NextRequest) {
  if (!(await isAdmin())) return failed('Unauthorised', 401)

  const body = await req.json().catch(() => null)
  const id = typeof body?.id === 'string' ? body.id : ''
  const action = body?.action as string
  const custom = String(body?.message || '').trim().slice(0, 4000)
  const notify = body?.notify !== false
  if (!id || !['decline_grace', 'decline', 'approve', 'reply', 'close', 'edit'].includes(action)) return failed('Bad request')

  const { data: request } = await supabase.from('order_requests').select('*').eq('id', id).maybeSingle()
  if (!request) return failed('Request not found', 404)

  const { data: order } = await supabase
    .from('customer_window_orders')
    .select('id, order_number, total_amount, ship_full_name, ship_email, created_at, menu_windows(cutoff_datetime)')
    .eq('id', request.order_id)
    .maybeSingle()
  const { data: profile } = await supabase.from('customer_profiles').select('email, full_name').eq('id', request.customer_id).maybeSingle()

  const firstName = firstNameOf(order?.ship_full_name || profile?.full_name)
  const orderNumber = order?.order_number ?? null
  const email = order?.ship_email || profile?.email || null
  const now = new Date().toISOString()

  if (action === 'edit') {
    const messageId = typeof body?.message_id === 'string' ? body.message_id : ''
    if (!messageId || !custom) return failed('Write a message first')
    const { data: msg } = await supabase
      .from('order_request_messages')
      .select('id, sender, body, original_body')
      .eq('id', messageId)
      .eq('request_id', id)
      .maybeSingle()
    if (!msg || msg.sender !== 'admin') return failed('You can only edit your own messages', 403)
    if (msg.body === custom) return NextResponse.json({ ok: true })
    const { error: editError } = await supabase
      .from('order_request_messages')
      .update({ body: custom, edited_at: now, original_body: msg.original_body ?? msg.body })
      .eq('id', messageId)
      .eq('sender', 'admin')
    if (editError) return failed('Could not save that. Please try again.', 500)
    await supabase.from('order_requests').update({ updated_at: now }).eq('id', id)
    if (notify && email) {
      const mail = updateEmail(firstName, request.request_number, id)
      await sendEmailViaNeo(email, mail.subject, mail.html).catch(() => {})
    }
    return NextResponse.json({ ok: true })
  }

  let text = custom
  let kind: 'message' | 'decision' = 'decision'
  const patch: Record<string, unknown> = { updated_at: now }

  if (action === 'decline_grace') {
    const deadline = order ? deadlineText(graceDeadlineMs(order as any)) : 'the cutoff'
    text = custom || graceDeclineMessage(firstName, orderNumber, deadline)
    patch.status = 'declined'
    patch.decided_at = now
  } else if (action === 'decline') {
    // After a dispute the answer is final, so it uses the closing wording.
    if (!custom) text = request.dispute_count > 0 ? finalDeclineMessage(firstName, orderNumber) : ''
    if (!text) return failed('Write the reason for declining first')
    patch.status = request.dispute_count > 0 ? 'closed' : 'declined'
    patch.decided_at = now
  } else if (action === 'approve') {
    const amount = Number(body?.refund_amount)
    if (!Number.isFinite(amount) || amount <= 0) return failed('Enter the refund amount')
    if (order?.total_amount != null && amount > Number(order.total_amount) + 0.001) {
      return failed(`The refund can't be more than the order total (£${Number(order.total_amount).toFixed(2)})`)
    }
    text = custom || approveMessage(firstName, orderNumber, amount)
    patch.status = 'approved'
    patch.refund_amount = Math.round(amount * 100) / 100
    patch.decided_at = now
  } else if (action === 'reply') {
    if (!custom) return failed('Write a message first')
    if (!WAITING.includes(request.status)) return failed('This request is already decided')
    kind = 'message'
  } else if (action === 'close') {
    text = custom
    patch.status = 'closed'
    patch.decided_at = now
  }

  if (text) {
    await supabase.from('order_request_messages').insert({ request_id: id, sender: 'admin', kind, body: text })
  }
  const { error } = await supabase.from('order_requests').update(patch).eq('id', id)
  if (error) return failed('Could not save that. Please try again.', 500)

  if (notify && email && text) {
    const mail = updateEmail(firstName, request.request_number, id)
    await sendEmailViaNeo(email, mail.subject, mail.html).catch(() => {})
  }

  return NextResponse.json({ ok: true })
}
