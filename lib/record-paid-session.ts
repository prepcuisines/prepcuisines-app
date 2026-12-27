import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { sendOrderConfirmationEmailToCustomer, sendAdminAlertEmail } from '@/lib/send-email'
import { klaviyoTrackEvent } from '@/lib/klaviyo'
import { sendMetaConversionEvent } from '@/lib/metaConversionsApi'
import { postcodeFromStripeSession } from '@/lib/order-address'
import { closeOtherCheckouts } from '@/lib/checkout-guard'

// Turns a paid Stripe checkout into an order. Called from two places:
//   1. the Stripe webhook (app/api/webhooks/stripe), which runs even if the
//      customer closes the page straight after paying, and
//   2. the order-confirmed page (app/api/verify-session).
// Either can arrive first, both can run at once, and Stripe may repeat the
// webhook, so everything here must be safe to run more than once. The unique
// index on stripe_session_id guarantees one payment makes at most one order.

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export const PAID_SESSION_EXPAND = ['payment_intent.latest_charge']

export type RecordResult =
  | 'recorded' // this call saved the order
  | 'already' // the order was saved by an earlier (or simultaneous) call
  | 'conflict' // paid, but the customer already has another order for that delivery
  | 'failed' // paid, but saving the order broke (admin has been emailed)
  | 'ignored' // unpaid, or not a website order

export function isSessionPaid(session: Stripe.Checkout.Session): boolean {
  // Only a genuinely PAID session may create an order. A session can reach
  // status 'complete' without money moving (card-saving/setup sessions, or
  // a payment that never settled), and treating that as paid mints orders
  // nobody has been charged for.
  return (
    session.payment_status === 'paid' ||
    (session.mode !== 'payment' && session.status === 'complete')
  )
}

async function orderExistsForSession(sessionId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('customer_window_orders')
    .select('id')
    .eq('stripe_session_id', sessionId)
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return !!data
}

async function itemsFromStripe(sessionId: string) {
  const lineItems = await stripe.checkout.sessions.listLineItems(sessionId, { limit: 100 })
  return lineItems.data.map((li) => ({
    name: li.description || 'Item',
    price: (li.amount_subtotal || 0) / 100 / (li.quantity || 1),
    qty: li.quantity || 1,
  }))
}

// Prefer the specific window the customer selected (e.g. via the late-order
// page, where the cutoff has deliberately already passed). Only fall back to
// the next open window for that day when none was passed through.
async function findWindowId(session: Stripe.Checkout.Session): Promise<string | null> {
  if (session.metadata?.windowId) return session.metadata.windowId
  const deliveryDay = session.metadata?.deliveryDay
  if (!deliveryDay) return null
  const { data } = await supabase
    .from('menu_windows')
    .select('id')
    .eq('delivery_day', deliveryDay)
    .gt('cutoff_datetime', new Date().toISOString())
    .order('cutoff_datetime', { ascending: true })
    .limit(1)
    .maybeSingle()
  return data?.id || null
}

// Emails and tracking come after the order is safely saved. A problem here is
// logged, never treated as a lost order.
async function notify(label: string, job: () => Promise<unknown>) {
  try {
    await job()
  } catch (e) {
    console.error(`Order saved, but ${label} failed:`, e)
  }
}

export async function recordPaidSession(
  session: Stripe.Checkout.Session, // retrieved with PAID_SESSION_EXPAND
  opts: { adConsent?: boolean } = {}
): Promise<RecordResult> {
  // No order without money: a real payment, for a real amount, that Stripe says
  // has gone through and that hasn't since been fully refunded.
  if (session.mode !== 'payment' || session.payment_status !== 'paid' || !session.amount_total) return 'ignored'
  const intent = typeof session.payment_intent === 'string' ? null : session.payment_intent
  const charge = typeof intent?.latest_charge === 'string' ? null : intent?.latest_charge
  if (charge?.refunded) return 'ignored'

  const isSubscribe = session.metadata?.payMode === 'subscribe' && !!session.metadata?.userId
  const isPayg = session.metadata?.payMode === 'full'
  if (!isSubscribe && !isPayg) return 'ignored'

  // The visitor's cookie choice, captured when they started checkout, because
  // the webhook has no browser to ask.
  const adConsent = opts.adConsent === true || session.metadata?.adConsent === 'true'

  try {
    // Checked before anything is touched, so reopening an old confirmation
    // page can't reset the customer's plan or card either.
    if (await orderExistsForSession(session.id)) return 'already'
    return isSubscribe
      ? await recordSubscribeOrder(session, adConsent)
      : await recordPaygOrder(session, adConsent)
  } catch (err: any) {
    // A customer charged with no order anywhere must never be silent.
    console.error('Could not save a paid order:', err)
    await sendAdminAlertEmail(
      'URGENT: customer charged but their order was not saved',
      `Session ${session.id}, ${isSubscribe ? `user ${session.metadata?.userId}` : 'Pay As You Go'}, email ${session.customer_details?.email || 'unknown'}, amount £${((session.amount_total || 0) / 100).toFixed(2)}.\n\nThe payment succeeded, but creating the order record failed:\n${err?.message || err}\n\nStripe will retry automatically. If the order still isn't in the admin in an hour, create it manually from what they paid for.`
    ).catch(() => {})
    return 'failed'
  }
}

async function recordSubscribeOrder(session: Stripe.Checkout.Session, adConsent: boolean): Promise<RecordResult> {
  const sessionId = session.id
  const userId = session.metadata!.userId
  const deliveryDay = session.metadata!.deliveryDay || null
  const planSize = session.metadata!.planSize ? parseInt(session.metadata!.planSize) : null

  // Save the card used here so our weekly job can charge it later,
  // and mark this as their first completed order in the discount sequence.
  const paymentIntent = session.payment_intent as Stripe.PaymentIntent | null
  let paymentMethodId =
    typeof paymentIntent?.payment_method === 'string'
      ? paymentIntent.payment_method
      : paymentIntent?.payment_method?.id

  // Fallback: this page loads right after Stripe's redirect, and the
  // session's embedded payment_intent snapshot has occasionally not
  // had payment_method attached yet at that exact moment (a real
  // customer was left with no card on file despite being charged).
  // One fresh direct fetch is enough to settle it.
  if (!paymentMethodId && paymentIntent?.id) {
    try {
      const freshIntent = await stripe.paymentIntents.retrieve(paymentIntent.id)
      paymentMethodId =
        typeof freshIntent.payment_method === 'string'
          ? freshIntent.payment_method
          : freshIntent.payment_method?.id
    } catch {
      // Fall through - still handled below if this didn't help.
    }
  }

  // Is this genuinely their first order, or an existing customer coming
  // back through the public ordering flow? Getting this wrong labelled
  // repeat orders as "signup" AND reset their completed-order count,
  // which quietly kept them on the first-orders discount forever.
  const { data: priorOrder } = await supabase
    .from('customer_window_orders')
    .select('id')
    .eq('customer_id', userId)
    .limit(1)
    .maybeSingle()
  const isFirstOrder = !priorOrder

  const profileUpdate: Record<string, unknown> = {
    stripe_payment_method_id: paymentMethodId || null,
    subscription_status: 'active',
    standing_plan_size: planSize,
    standing_delivery_day: deliveryDay,
  }
  if (isFirstOrder) profileUpdate.orders_completed = 1

  const { error: profileUpdateError } = await supabase
    .from('customer_profiles')
    .update(profileUpdate)
    .eq('id', userId)

  if (profileUpdateError) {
    await sendAdminAlertEmail(
      'Signup: could not save customer profile after payment',
      `Payment succeeded (session ${sessionId}, user ${userId}) but saving the profile failed: ${profileUpdateError.message}. Check this customer's account manually — their card and/or delivery details may not have saved.`
    ).catch(() => {})
  } else if (!paymentMethodId) {
    await sendAdminAlertEmail(
      'Signup: no card captured for a new subscriber',
      `${userId} completed checkout (session ${sessionId}) but no payment method could be captured, so this subscriber has no card on file. Their first order went through, but future auto-fill charges will be skipped until they add a card themselves (or you check Stripe for the payment method used and set it manually).`
    ).catch(() => {})
  }

  const { data: shipProfile } = await supabase
    .from('customer_profiles')
    .select('full_name, email, phone, house_number, street, postcode, standing_delivery_instructions')
    .eq('id', userId)
    .single()

  // Once someone completes a Subscribe & Save order, they've had their
  // one shot at the 40% intro rate — record it so any future checkout
  // session never offers it to this email or address again. Without
  // this, welcome40_used_emails/addresses only ever held the original
  // Shopify-migration import, and every new signup on this site could
  // get 40% off indefinitely, no matter how many times they ordered.
  // Best-effort: a failure here shouldn't stop order confirmation.
  if (shipProfile?.email) {
    try {
      await supabase
        .from('welcome40_used_emails')
        .upsert(
          { email: shipProfile.email.trim().toLowerCase(), imported_at: new Date().toISOString() },
          { onConflict: 'email', ignoreDuplicates: true }
        )
      if (shipProfile.house_number && shipProfile.postcode) {
        const normalizedZip = shipProfile.postcode.trim().toUpperCase().replace(/\s/g, '').toLowerCase()
        const normalizedAddress = `${shipProfile.street || ''} ${shipProfile.house_number}`
          .trim()
          .toLowerCase()
          .replace(/\s+/g, ' ')
        await supabase
          .from('welcome40_used_addresses')
          .upsert(
            {
              house_number: shipProfile.house_number.trim(),
              normalized_zip: normalizedZip,
              normalized_address: normalizedAddress,
              zip: shipProfile.postcode,
              address1: shipProfile.street || null,
            },
            { onConflict: 'normalized_address,normalized_zip', ignoreDuplicates: true }
          )
      }
    } catch (e) {
      console.error('Failed to record welcome40 usage', e)
    }
  }

  const items = await itemsFromStripe(sessionId)
  const windowId = await findWindowId(session)
  const amount = (session.amount_total || 0) / 100

  const orderFields = {
    status: isFirstOrder ? 'signup_order' : 'manually_ordered',
    stripe_session_id: sessionId,
    items,
    total_amount: amount,
    delivery_day: deliveryDay,
    ship_full_name: shipProfile?.full_name || null,
    ship_phone: shipProfile?.phone || null,
    ship_house_number: shipProfile?.house_number || null,
    ship_street: shipProfile?.street || null,
    ship_postcode:
      shipProfile?.postcode || postcodeFromStripeSession(session, shipProfile?.house_number) || null,
    delivery_instructions: shipProfile?.standing_delivery_instructions || null,
  }

  // With no matching window we still save the order: better to have it with no
  // window link than to lose it while Stripe took the payment.
  const { data: inserted, error: insertError } = await supabase
    .from('customer_window_orders')
    .insert({ customer_id: userId, menu_window_id: windowId, ...orderFields })
    .select('order_number')
    .single()

  let order: { order_number: number | null } | null = inserted
  if (insertError) {
    if (insertError.code !== '23505') throw insertError
    // Either the other caller saved this same payment a moment ago...
    if (await orderExistsForSession(sessionId)) return 'already'
    // ...or an unpaid "on hold" placeholder is sitting in this delivery slot,
    // which this paid order should take over...
    const { data: claimed, error: claimError } = await supabase
      .from('customer_window_orders')
      .update(orderFields)
      .eq('customer_id', userId)
      .eq('menu_window_id', windowId)
      .eq('status', 'on_hold')
      .is('stripe_session_id', null)
      .select('order_number')
      .maybeSingle()
    if (claimError && claimError.code !== '23505') throw claimError
    // ...or they already have a different order for the same delivery.
    if (!claimed) return (await orderExistsForSession(sessionId)) ? 'already' : 'conflict'
    order = claimed
  }

  // Any other tab they left open for this delivery can no longer be paid.
  const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id
  if (customerId) {
    await notify('closing other checkouts', () =>
      closeOtherCheckouts(stripe, customerId, { windowId, deliveryDay }, sessionId)
    )
  }

  if (shipProfile?.email) {
    const email = shipProfile.email
    await notify('confirmation email', () =>
      sendOrderConfirmationEmailToCustomer(
        email,
        (shipProfile.full_name || 'there').split(' ')[0],
        amount,
        deliveryDay || 'your',
        items,
        'signup_order',
        true,
        true,
        shipProfile.postcode || '',
        order?.order_number ?? null
      )
    )
    await notify('Klaviyo event', () =>
      klaviyoTrackEvent(
        email,
        'Placed Order',
        { items, delivery_day: deliveryDay, order_type: 'signup_order' },
        amount
      )
    )
    await notify('Meta event', () =>
      sendMetaConversionEvent({
        consent: adConsent,
        eventName: 'Subscribe',
        eventId: sessionId,
        email,
        phone: shipProfile.phone,
        value: amount,
        currency: (session.currency || 'gbp').toUpperCase(),
        orderId: sessionId,
      })
    )
  }
  return 'recorded'
}

// Pay As You Go: no account, so the delivery details come from the checkout.
async function recordPaygOrder(session: Stripe.Checkout.Session, adConsent: boolean): Promise<RecordResult> {
  const sessionId = session.id
  const deliveryDay = session.metadata?.deliveryDay || null
  const email = session.customer_details?.email || null
  const fullName = session.metadata?.fullName || null
  const phone = session.metadata?.phone || null
  const postcode = session.metadata?.postcode || null
  const items = await itemsFromStripe(sessionId)
  const windowId = await findWindowId(session)
  const amount = (session.amount_total || 0) / 100

  const { data: inserted, error: insertError } = await supabase
    .from('customer_window_orders')
    .insert({
      customer_id: null,
      menu_window_id: windowId,
      status: 'payg_order',
      items,
      total_amount: amount,
      delivery_day: deliveryDay,
      ship_full_name: fullName,
      ship_phone: phone,
      ship_house_number: session.metadata?.houseNumber || null,
      ship_street: session.metadata?.street || null,
      ship_postcode: postcode,
      ship_email: email,
      stripe_session_id: sessionId,
    })
    .select('order_number')
    .single()

  if (insertError) {
    // A unique violation means the other caller saved this payment first.
    if (insertError.code === '23505') return 'already'
    throw insertError
  }

  if (email) {
    await notify('confirmation email', () =>
      sendOrderConfirmationEmailToCustomer(
        email,
        (fullName || 'there').split(' ')[0],
        amount,
        deliveryDay || 'your',
        items,
        'payg_order',
        false,
        false,
        postcode || '',
        inserted?.order_number ?? null
      )
    )
    await notify('Klaviyo event', () =>
      klaviyoTrackEvent(
        email,
        'Placed Order',
        { items, delivery_day: deliveryDay, order_type: 'payg_order' },
        amount
      )
    )
    await notify('Meta event', () =>
      sendMetaConversionEvent({
        consent: adConsent,
        eventName: 'Purchase',
        eventId: sessionId,
        email,
        phone,
        value: amount,
        currency: (session.currency || 'gbp').toUpperCase(),
        orderId: sessionId,
      })
    )
  }
  return 'recorded'
}
