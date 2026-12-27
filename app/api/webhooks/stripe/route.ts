import Stripe from 'stripe'
import { recordPaidSession, PAID_SESSION_EXPAND } from '@/lib/record-paid-session'
import { finalizeExtrasSession } from '@/lib/extras'
import { sendAdminAlertEmail } from '@/lib/send-email'

export const maxDuration = 60

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

// Stripe calls this the moment a checkout is paid, whether or not the customer
// ever gets back to our confirmation page. Set up in Stripe under Webhooks with
// checkout.session.completed and checkout.session.async_payment_succeeded.
//
// Nothing in the message is trusted except the session id: the session is then
// fetched from Stripe itself, so a made-up call can't create an order. If
// STRIPE_WEBHOOK_SECRET is set, the signature is checked as well.
//
// Any non-200 reply makes Stripe try again later, for up to three days.
export async function POST(request: Request) {
  const rawBody = await request.text()

  let event: { type?: string; data?: { object?: { id?: unknown } } }
  try {
    const secret = process.env.STRIPE_WEBHOOK_SECRET
    event = secret
      ? (stripe.webhooks.constructEvent(rawBody, request.headers.get('stripe-signature') || '', secret) as any)
      : JSON.parse(rawBody)
  } catch {
    return new Response('Invalid request', { status: 400 })
  }

  if (event?.type !== 'checkout.session.completed' && event?.type !== 'checkout.session.async_payment_succeeded') {
    return new Response('ignored', { status: 200 })
  }
  const sessionId = event.data?.object?.id
  if (typeof sessionId !== 'string' || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
    return new Response('Invalid session', { status: 400 })
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: PAID_SESSION_EXPAND })

    if (session.metadata?.type === 'extras') {
      const extras = await finalizeExtrasSession(sessionId)
      return new Response(extras, { status: 200 })
    }

    const result = await recordPaidSession(session)
    if (result === 'failed') return new Response('Order not saved, retry', { status: 500 })
    if (result === 'conflict') {
      await sendAdminAlertEmail(
        'Customer paid, but already has an order for that delivery',
        `Session ${sessionId}, email ${session.customer_details?.email || 'unknown'}, amount £${((session.amount_total || 0) / 100).toFixed(2)}, ${session.metadata?.deliveryDay || 'unknown day'}.\n\nThey already have an order (or a skipped/cancelled one) for the same delivery, so a second one was not created. Check with them, then add the meals or refund the payment.`
      ).catch(() => {})
    }
    return new Response(result, { status: 200 })
  } catch (err) {
    console.error('Stripe webhook error:', err)
    return new Response('Error, retry', { status: 500 })
  }
}
