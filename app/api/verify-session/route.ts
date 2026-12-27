import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { buildPurchaseConversion } from '@/lib/purchaseConversion'
import { hasAdConsent } from '@/lib/consentServer'
import { isSessionPaid, recordPaidSession, PAID_SESSION_EXPAND } from '@/lib/record-paid-session'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

// Called by the order-confirmed page. Usually the Stripe webhook has already
// saved the order by now; this saves it if not.
export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get('session_id')
  if (!sessionId) {
    return NextResponse.json({ paid: false, error: 'Missing session_id' }, { status: 400 })
  }
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: PAID_SESSION_EXPAND,
    })
    const paid = isSessionPaid(session)

    // Reported to Google Ads by the browser, but only ever from these
    // Stripe-sourced figures. Requires Stripe to say the money actually
    // moved; a free/zero-value or setup-only session never qualifies.
    const conversion = buildPurchaseConversion({
      transactionId: session.id,
      amountMinorUnits: session.amount_total,
      currency: session.currency,
      createdUnix: session.created,
      confirmedPaid: session.mode === 'payment' && session.payment_status === 'paid',
    })

    if (paid) await recordPaidSession(session, { adConsent: hasAdConsent(req) })

    return NextResponse.json({ paid, conversion })
  } catch (err: any) {
    return NextResponse.json({ paid: false, error: err.message }, { status: 500 })
  }
}
