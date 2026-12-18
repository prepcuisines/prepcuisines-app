import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { sendWelcomeOfferEmail } from '@/lib/send-email'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Saves the email from the welcome scratch popup as a marketing lead and
// sends the one welcome email. The popup is only shown to logged-out
// visitors, but anyone can call this, so it re-checks that the address
// does not already belong to a customer who has ordered or subscribed
// (those people are not eligible for the first-box 40%).
export async function POST(req: NextRequest) {
  let body: any = {}
  try {
    body = await req.json()
  } catch {}

  // Hidden honeypot field: real visitors never fill it in.
  if (body.company) return NextResponse.json({ status: 'ok' })

  const email = String(body.email || '').trim().toLowerCase()
  if (!email || email.length > 200 || !EMAIL_RE.test(email)) {
    return NextResponse.json({ status: 'invalid' }, { status: 400 })
  }

  // Existing account: not eligible if it has ordered, was ever cancelled
  // (past customers get a different offer), or is a fully set-up
  // subscriber. An account that never finished signing up and has no
  // orders still counts as a new customer.
  const { data: profile } = await supabase
    .from('customer_profiles')
    .select('id, subscription_status, orders_completed, standing_plan_size')
    .eq('email', email)
    .maybeSingle()
  if (profile) {
    let hasOrder = (profile.orders_completed || 0) > 0
    if (!hasOrder) {
      const { data: o } = await supabase
        .from('customer_window_orders')
        .select('id')
        .eq('customer_id', profile.id)
        .limit(1)
      hasOrder = !!o && o.length > 0
    }
    if (
      hasOrder ||
      profile.subscription_status === 'cancelled' ||
      (profile.subscription_status === 'active' && !!profile.standing_plan_size)
    ) {
      return NextResponse.json({ status: 'existing_customer' })
    }
  }

  // Guest order placed with this email (no account).
  const { data: guestOrder } = await supabase
    .from('customer_window_orders')
    .select('id')
    .eq('ship_email', email)
    .limit(1)
  if (guestOrder && guestOrder.length > 0) {
    return NextResponse.json({ status: 'existing_customer' })
  }

  // Someone who unsubscribed or bounced is never re-added or emailed.
  const { data: suppressed } = await supabase
    .from('email_suppressions')
    .select('email')
    .eq('email', email)
    .maybeSingle()
  if (suppressed) return NextResponse.json({ status: 'ok' })

  // Already a lead: do nothing more, so the form can't be used to send
  // repeat emails to the same address.
  const { data: existingLead } = await supabase
    .from('marketing_leads')
    .select('id')
    .eq('email', email)
    .maybeSingle()
  if (existingLead) return NextResponse.json({ status: 'ok' })

  // An account with no orders keeps its own record; otherwise save a lead.
  if (!profile) {
    const { error } = await supabase
      .from('marketing_leads')
      .upsert({ email, source: 'welcome_popup' }, { onConflict: 'email', ignoreDuplicates: true })
    if (error) {
      console.error('welcome-offer lead insert failed:', error.message)
      return NextResponse.json({ status: 'error' }, { status: 500 })
    }
  }

  try {
    await sendWelcomeOfferEmail(email)
  } catch (err) {
    console.error('welcome-offer email failed:', err)
  }

  return NextResponse.json({ status: 'ok' })
}
