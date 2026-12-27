import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { sendAdminAlertEmail } from '@/lib/send-email'
import { GET as saveOrderForSession } from '@/app/api/verify-session/route'

export const maxDuration = 300

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const MINUTE = 60

async function hasOrder(sessionId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('customer_window_orders')
    .select('id')
    .eq('stripe_session_id', sessionId)
    .limit(1)
  if (error) throw error
  return !!data?.length
}

// Safety net, every 15 minutes (see vercel.json). An order is normally saved
// when the customer lands on the order-confirmed page after paying. If they
// close it or lose signal first, they've paid and we have no order. This finds
// those payments and runs exactly the same save the page would have run.
//
// It never charges anyone and never touches an order that already exists. The
// first 10 minutes are left alone so it can't overlap with the page itself, and
// it stops looking after 55 so a payment gets three tries at most.
export async function GET(req: NextRequest) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
  }

  const now = Math.floor(Date.now() / 1000)
  const saved: string[] = []
  const needsAttention: string[] = []

  const events = stripe.events.list({
    type: 'checkout.session.completed',
    created: { gte: now - 55 * MINUTE, lte: now - 10 * MINUTE },
    limit: 100,
  })

  for await (const event of events) {
    const sessionId = (event.data.object as Stripe.Checkout.Session).id
    try {
      if (await hasOrder(sessionId)) continue

      const session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ['payment_intent.latest_charge'],
      })
      const { payMode, userId, windowId } = session.metadata || {}
      const isWebsiteOrder = payMode === 'full' || (payMode === 'subscribe' && !!userId)
      if (!isWebsiteOrder || session.mode !== 'payment' || session.payment_status !== 'paid') continue

      const charge = (session.payment_intent as Stripe.PaymentIntent | null)?.latest_charge as Stripe.Charge | null
      if (charge?.amount_refunded) continue

      // Already has a different order for this delivery: leave it alone and
      // ask a human, rather than guess.
      let slotTaken = false
      if (payMode === 'subscribe' && windowId) {
        const { data: slot, error } = await supabase
          .from('customer_window_orders')
          .select('id')
          .eq('customer_id', userId)
          .eq('menu_window_id', windowId)
          .limit(1)
        if (error) throw error
        slotTaken = !!slot?.length
      }

      if (!slotTaken) {
        await saveOrderForSession(
          new NextRequest(`${req.nextUrl.origin}/api/verify-session?session_id=${sessionId}`)
        )
      }

      const who = `${session.customer_details?.email || 'unknown email'}, £${((session.amount_total || 0) / 100).toFixed(2)}, ${session.metadata?.deliveryDay || 'no'} delivery (Stripe session ${sessionId})`
      if (!slotTaken && (await hasOrder(sessionId))) {
        saved.push(sessionId)
        await sendAdminAlertEmail(
          'Missed order saved automatically',
          `${who}\n\nThey paid but never reached the confirmation page, so the order has now been added for them. Nothing to do.`
        ).catch(() => {})
        continue
      }

      needsAttention.push(sessionId)
      // Only on the first pass after payment, so it's one email and not three.
      if (event.created > now - 25 * MINUTE) {
        await sendAdminAlertEmail(
          slotTaken
            ? 'Customer paid, but already has an order for that delivery'
            : 'URGENT: customer paid but their order could not be saved',
          `${who}\n\n${
            slotTaken
              ? 'No second order was made. Check with them, then add the meals or refund this payment.'
              : 'Please check Stripe and add the order by hand.'
          }`
        ).catch(() => {})
      }
    } catch (err) {
      console.error('save-missed-orders failed for', sessionId, err)
      needsAttention.push(sessionId)
    }
  }

  return NextResponse.json({ saved: saved.length, needsAttention: needsAttention.length })
}
