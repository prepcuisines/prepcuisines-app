import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import Stripe from 'stripe'
import { createClient as createServerClient } from '@/utils/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { PANCAKE_ITEM_ID, PANCAKE_NEW_CUSTOMER_PRICE } from '@/lib/new-customer-offer'
import { LOCAL_DELIVERY_FEE, NATIONWIDE_DELIVERY_FEE } from '@/lib/delivery-fee'
import { sendAdminAlertEmail } from '@/lib/send-email'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

// Customers can edit an order they placed, up until the cutoff of the
// order's delivery window. The price difference is settled automatically:
// increases are charged to the saved card, reductions are refunded to the
// original payment (resolved via the order's Stripe checkout session).
// Everything is enforced HERE, server-side — the UI hiding a button is not
// the security model.
export async function POST(req: Request) {
  const cookieStore = await cookies()
  const authClient = createServerClient(cookieStore)
  const {
    data: { user },
  } = await authClient.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const body = await req.json().catch(() => null)
  const orderId: string | undefined = body?.orderId
  // Delivery is a fee line, not a menu item - ignore it if a client sends it
  // (it's re-added below from the postcode).
  const requested: { name: string; qty: number }[] = (Array.isArray(body?.items) ? body.items : []).filter(
    (it: any) => it?.name !== 'Delivery'
  )
  if (!orderId || requested.length === 0) {
    return NextResponse.json({ error: 'Missing orderId or items' }, { status: 400 })
  }
  for (const it of requested) {
    if (!it?.name || !Number.isInteger(it.qty) || it.qty < 1 || it.qty > 40) {
      return NextResponse.json({ error: 'Invalid item quantities' }, { status: 400 })
    }
  }

  const supabase = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: order } = await supabase
    .from('customer_window_orders')
    .select(
      'id, customer_id, order_number, ship_full_name, ship_email, status, created_at, items, total_amount, ship_postcode, stripe_session_id, stripe_payment_intent_id, fulfilled, cancelled, edited_at, menu_window_id, menu_windows(cutoff_datetime)'
    )
    .eq('id', orderId)
    .maybeSingle()

  if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  if (order.customer_id !== user.id) {
    return NextResponse.json({ error: 'Not your order' }, { status: 403 })
  }
  if (order.cancelled) return NextResponse.json({ error: 'Order is cancelled' }, { status: 400 })
  if (order.fulfilled) {
    return NextResponse.json({ error: 'Order has already been delivered' }, { status: 400 })
  }
  const win: any = Array.isArray(order.menu_windows)
    ? (order.menu_windows as any[])[0]
    : order.menu_windows
  const cutoff = win?.cutoff_datetime ? new Date(win.cutoff_datetime) : null
  // Auto-filled orders are born after cutoff, so they get a short edit window
  // of 30 minutes after the real cutoff (same as cancelling). Based on the
  // window's actual cutoff_datetime, so it's right in both BST and GMT.
  // Everything else can only be edited before the cutoff.
  const inGrace =
    order.status === 'auto_filled' &&
    !!cutoff &&
    Date.now() < cutoff.getTime() + 30 * 60 * 1000
  if (!inGrace && (!cutoff || cutoff.getTime() <= Date.now())) {
    return NextResponse.json(
      { error: 'The cutoff for this delivery has passed — this order can no longer be changed.' },
      { status: 400 }
    )
  }

  // Menu items available in this order's window, matched by name (the order
  // snapshot stores names, not ids).
  const { data: windowItems } = await supabase
    .from('menu_window_items')
    .select('menu_items(id, name, price, category, discount_exempt)')
    .eq('menu_window_id', order.menu_window_id)
  const menuByName = new Map<string, { id: string; name: string; price: number; discountExempt: boolean; category: string }>()
  for (const wi of windowItems || []) {
    const mi: any = (wi as any).menu_items
    if (mi?.name) menuByName.set(mi.name, { id: mi.id, name: mi.name, price: mi.price, discountExempt: !!mi.discount_exempt, category: mi.category })
  }

  for (const it of requested) {
    if (!menuByName.has(it.name)) {
      return NextResponse.json(
        { error: `"${it.name}" isn't on this week's menu` },
        { status: 400 }
      )
    }
  }

  // Meals are only sold in even numbers (matches the 4/6/8... plan sizes).
  // Only main meals count - breakfast and dessert extras don't.
  let mainMeals = 0
  for (const it of requested) {
    if (menuByName.get(it.name)?.category === 'meal') mainMeals += it.qty
  }
  if (mainMeals < 4) {
    return NextResponse.json(
      { error: 'You can\u2019t order fewer than 4 meals \u2014 the minimum is 4. To cancel your order instead, use \u201cCancel this order\u201d.' },
      { status: 400 }
    )
  }
  if (mainMeals % 2 !== 0) {
    return NextResponse.json(
      { error: `You have ${mainMeals} meals. We only offer meals in even numbers (for example 6 or 8), so please add or remove one.` },
      { status: 400 }
    )
  }

  // Infer the discount rate this order was priced at (first-orders discount)
  // by comparing the snapshot's unit prices to current menu prices for the
  // same items. Added items get the same rate, so editing never strips a
  // customer's discount. Clamped to the only two rates that exist.
  const snapshot: { name: string; price: number; qty: number }[] = Array.isArray(order.items)
    ? (order.items as any[])
    : []
  // The free milestone dessert (a £0 line) must stay out of the rate
  // inference or it would drag the rate down and mis-price the whole order.
  const freeLine = snapshot.find((l: any) => l?.reward === 'dessert' && l.qty > 0) as
    | { name: string; price: number; qty: number }
    | undefined
  let paidSum = 0
  let menuSum = 0
  for (const line of snapshot) {
    if ((line as any)?.reward) continue
    const menu = menuByName.get(line.name)
    // Exempt items are always at their own fixed price, so including them
    // here would skew the inferred rate for everything else.
    if (menu && line.qty > 0 && !menu.discountExempt) {
      paidSum += line.price * line.qty
      menuSum += menu.price * line.qty
    }
  }
  // Infer the discount rate this order was priced at (comparing the
  // snapshot's unit prices to current menu prices for the same items) so
  // added items get the same rate, and editing never strips or downgrades
  // a customer's discount. Four tiers exist: 0.5 (50% comeback offer), 0.6 (win-back/stay offer),
  // 0.8 (first-5-orders or bonus discount orders), 1 (full price).
  let rate = menuSum > 0 ? paidSum / menuSum : 1
  rate = rate < 0.55 ? 0.5 : rate < 0.7 ? 0.6 : rate < 0.9 ? 0.8 : 1

  // The customer's quantity for the free dessert includes the free unit.
  // Only the units above that are paid for, and the free unit can't be
  // removed by editing.
  const paidRequested = requested
    .map((it) => ({
      ...it,
      qty: freeLine && it.name === freeLine.name ? Math.max(0, it.qty - freeLine.qty) : it.qty,
    }))
    .filter((it) => it.qty > 0)
  const newItems = paidRequested.map((it) => {
    const menu = menuByName.get(it.name)!
    const itemRate = menu.discountExempt ? 1 : rate
    // A new customer's £1.99 pancakes stay at the price they were placed at.
    const keepsOfferPrice =
      menu.id === PANCAKE_ITEM_ID &&
      snapshot.some((l) => l.name === menu.name && Math.abs(l.price - PANCAKE_NEW_CUSTOMER_PRICE) < 0.005)
    const unit = keepsOfferPrice ? Math.min(menu.price, PANCAKE_NEW_CUSTOMER_PRICE) : menu.price
    return { name: menu.name, price: Math.round(unit * itemRate * 100) / 100, qty: it.qty }
  })
  const newFood = newItems.reduce((s, it) => s + it.price * it.qty, 0)
  const isStoke = (order.ship_postcode || '').trim().toUpperCase().replace(/\s/g, '').startsWith('ST')
  const existingDelivery = (Array.isArray(snapshot) ? snapshot : []).find((l: any) => l?.name === 'Delivery')
  // Keep the fee the customer originally paid so editing an older order doesn't re-price delivery.
  const deliveryFee = existingDelivery && Number.isFinite(Number(existingDelivery.price))
    ? Number(existingDelivery.price)
    : isStoke ? LOCAL_DELIVERY_FEE : NATIONWIDE_DELIVERY_FEE
  const newTotal = Math.round((newFood + deliveryFee) * 100) / 100
  const oldTotal = Math.round((order.total_amount || 0) * 100) / 100
  const deltaPence = Math.round((newTotal - oldTotal) * 100)

  // One edit at a time. Claiming the order before any money moves means a
  // double tap can't charge (or refund) the same change twice. The claim is
  // undone if the change is refused, and lapses by itself after 30 seconds.
  const previousEdit = (order as any).edited_at as string | null
  if (previousEdit && Date.now() - new Date(previousEdit).getTime() < 30 * 1000) {
    return NextResponse.json(
      { error: 'Your last change is still being saved. Please wait a few seconds, refresh and check your order.' },
      { status: 409 }
    )
  }
  const claim = supabase
    .from('customer_window_orders')
    .update({ edited_at: new Date().toISOString() })
    .eq('id', order.id)
  const { data: claimed, error: claimError } = await (previousEdit
    ? claim.eq('edited_at', previousEdit)
    : claim.is('edited_at', null)
  ).select('id')
  if (claimError || !claimed?.length) {
    return NextResponse.json(
      { error: 'This order is already being changed. Please refresh and check it before trying again.' },
      { status: 409 }
    )
  }
  const releaseClaim = () =>
    supabase.from('customer_window_orders').update({ edited_at: previousEdit }).eq('id', order.id)

  let settlement: string = 'no_change'
  if (deltaPence > 0) {
    // Charge the difference to the saved card.
    const { data: profile } = await supabase
      .from('customer_profiles')
      .select('stripe_customer_id, stripe_payment_method_id')
      .eq('id', user.id)
      .maybeSingle()
    if (!profile?.stripe_customer_id || !profile?.stripe_payment_method_id) {
      await releaseClaim()
      return NextResponse.json(
        {
          error:
            'Adding to this order needs a saved card and we don\u2019t have one for you \u2014 you can swap meals or reduce, or place a separate order for the extras.',
        },
        { status: 400 }
      )
    }
    try {
      const extra = await stripe.paymentIntents.create({
        amount: deltaPence,
        currency: 'gbp',
        customer: profile.stripe_customer_id,
        payment_method: profile.stripe_payment_method_id,
        off_session: true,
        confirm: true,
        description: `prepcuisines order edit \u2014 additional ${(deltaPence / 100).toFixed(2)} GBP`,
        metadata: { order_id: order.id, kind: 'order_edit_extra' },
      })
      if (extra.status !== 'succeeded') throw new Error(`Payment status: ${extra.status}`)
      settlement = 'charged'
    } catch {
      await releaseClaim()
      return NextResponse.json(
        { error: 'The extra payment didn\u2019t go through \u2014 your order is unchanged.' },
        { status: 402 }
      )
    }
  } else if (deltaPence < 0) {
    // Refund the difference, exactly once, against the original payment:
    // auto-filled orders carry their payment intent directly, other orders
    // find it through their checkout session. (This used to fall through to
    // the session lookup after an auto-fill refund had already succeeded, which
    // failed and told the customer "refund couldn't be processed" even though
    // the money had gone back - so each retry refunded again.)
    let piId: string | null = (order as any).stripe_payment_intent_id || null
    if (!piId && order.stripe_session_id) {
      try {
        const session = await stripe.checkout.sessions.retrieve(order.stripe_session_id)
        piId =
          typeof session.payment_intent === 'string'
            ? session.payment_intent
            : session.payment_intent?.id || null
      } catch {
        piId = null
      }
    }
    if (!piId) {
      await releaseClaim()
      return NextResponse.json(
        {
          error:
            'This order can\u2019t be reduced automatically \u2014 swap meals like-for-like, or contact us and we\u2019ll sort the refund.',
        },
        { status: 400 }
      )
    }
    try {
      await stripe.refunds.create({
        payment_intent: piId,
        amount: -deltaPence,
        metadata: { order_id: order.id, kind: 'order_edit_refund' },
      })
      settlement = 'refunded'
    } catch {
      // Customers may always change their order inside the grace window. If
      // the automatic refund can't go through, the change still stands and
      // the shop is alerted to refund the difference by hand.
      settlement = 'refund_pending'
      await sendAdminAlertEmail(
        `Order edit saved \u2014 REFUND NEEDED: \u00a3${(-deltaPence / 100).toFixed(2)}`,
        `${order.ship_full_name || order.ship_email || 'Customer'} reduced order #PC-${order.order_number} but the automatic refund didn\u2019t go through.\n\nRefund \u00a3${(-deltaPence / 100).toFixed(2)} in Stripe \u2192 Payments (payment ${piId}). The order has been updated to the new meals and total.`
      ).catch(() => {})
    }
  }

  const { error: updateError } = await supabase
    .from('customer_window_orders')
    .update({
      // Keep the Delivery fee as its own line so items always add up to
      // total_amount after an edit.
      items: [
        ...newItems,
        ...(freeLine ? [{ name: freeLine.name, price: 0, qty: freeLine.qty, reward: 'dessert' }] : []),
        {
          name: 'Delivery',
          price: deliveryFee,
          qty: 1,
          ...((existingDelivery as any)?.reward
            ? { reward: (existingDelivery as any).reward, was: (existingDelivery as any).was }
            : {}),
        },
      ],
      total_amount: newTotal,
      edited_at: new Date().toISOString(),
    })
    .eq('id', order.id)

  if (updateError) {
    // Payment already settled but the write failed — surface loudly so it
    // gets fixed by hand rather than silently mismatching money and items.
    return NextResponse.json(
      {
        error:
          'Payment was adjusted but saving the new items failed \u2014 please contact us so we can put it right.',
      },
      { status: 500 }
    )
  }

  return NextResponse.json({
    success: true,
    settlement,
    delta: deltaPence / 100,
    newTotal,
  })
}
