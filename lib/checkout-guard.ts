import type Stripe from 'stripe'
import type { SupabaseClient } from '@supabase/supabase-js'

// Stops one customer paying twice for the same delivery through Stripe's
// hosted checkout (two tabs, the back button, coming back later).

const sameDelivery = (
  s: Stripe.Checkout.Session,
  windowId: string | null,
  deliveryDay: string | null
) =>
  s.mode === 'payment' &&
  s.metadata?.payMode === 'subscribe' &&
  (windowId && s.metadata?.windowId
    ? s.metadata.windowId === windowId
    : (s.metadata?.deliveryDay || null) === deliveryDay)

/** Closes this customer's other unpaid checkouts for the same delivery, so they can't be paid later. */
export async function closeOtherCheckouts(
  stripe: Stripe,
  customerId: string,
  delivery: { windowId: string | null; deliveryDay: string | null },
  keepSessionId?: string
) {
  const open = await stripe.checkout.sessions.list({ customer: customerId, status: 'open', limit: 100 })
  for (const s of open.data) {
    if (s.id === keepSessionId || !sameDelivery(s, delivery.windowId, delivery.deliveryDay)) continue
    try {
      await stripe.checkout.sessions.expire(s.id)
    } catch {
      // It was paid or expired a moment ago. Paid ones are picked up below.
    }
  }
}

/** Ids of checkouts this customer has already paid for the same delivery in the last day. */
export async function recentPaidCheckouts(
  stripe: Stripe,
  customerId: string,
  delivery: { windowId: string | null; deliveryDay: string | null }
): Promise<string[]> {
  const done = await stripe.checkout.sessions.list({
    customer: customerId,
    status: 'complete',
    created: { gte: Math.floor(Date.now() / 1000) - 48 * 60 * 60 },
    limit: 100,
  })
  return done.data
    .filter((s) => s.payment_status === 'paid' && sameDelivery(s, delivery.windowId, delivery.deliveryDay))
    .map((s) => s.id)
}

/** Why this customer can't start a new payment for this delivery, or null if they can. */
export async function deliverySlotTaken(
  supabase: SupabaseClient,
  userId: string,
  windowId: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from('customer_window_orders')
    .select('status, cancelled')
    .eq('customer_id', userId)
    .eq('menu_window_id', windowId)
  if (error) throw error
  const rows = (data || []) as { status: string; cancelled: boolean | null }[]
  // An unpaid "on hold" placeholder is replaced by the paid order.
  const taken = rows.filter((r) => r.status !== 'on_hold' || r.cancelled)
  if (!taken.length) return null
  if (taken.some((r) => !r.cancelled && r.status !== 'skipped')) {
    return "You've already placed and paid for an order for this delivery, so you haven't been charged again. You can change the meals on it from your account."
  }
  return 'Your order for this delivery was cancelled or skipped, so it can\u2019t be placed again online. Please choose another delivery day or contact us and we\u2019ll sort it.'
}
