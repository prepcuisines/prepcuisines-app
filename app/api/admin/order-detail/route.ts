import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { sendOrderFulfilledEmailToCustomer } from '@/lib/send-email'
import { addressIssue, healOrderAddresses } from '@/lib/order-address'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

function isAuthorized(req: NextRequest) {
  const session = req.cookies.get('pc_admin_session')?.value
  return !!session && session === process.env.ADMIN_SESSION_SECRET
}

// When an order's delivery day changes, any DPD booking made for the old day
// is stale (wrong service, past its 24-hour validity, cached old label). Clear
// it so the order is treated as brand new and DPD makes a fresh shipment.
const CLEAR_DPD = {
  dpd_shipment_id: null,
  dpd_consignment_number: null,
  dpd_label_html: null,
  label_printed_at: null,
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Not authorized' }, { status: 401 })
  }

  const id = req.nextUrl.searchParams.get('id')
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  }

  const { data: order, error } = await supabase
    .from('customer_window_orders')
    .select(
      'id, order_number, customer_id, status, items, total_amount, delivery_day, created_at, delivery_instructions, fulfilled, cancelled, ship_full_name, ship_phone, ship_house_number, ship_street, ship_postcode, ship_email, dpd_shipment_id, dpd_consignment_number, menu_window_id, stripe_session_id, menu_windows(week_start_date)'
    )
    .eq('id', id)
    .maybeSingle()

  if (error || !order) {
    return NextResponse.json({ error: error?.message || 'Order not found' }, { status: 404 })
  }

  await healOrderAddresses(supabase, [order as any], stripe)

  // Whether we can actually charge this order further — only identified
  // customers with a saved card on file can be charged off-session; PAYG
  // guests never have a stored payment method, so it's genuinely not
  // possible for them, not just hidden.
  let canCharge = false
  let customerName = order.ship_full_name || 'Guest'
  let customerEmail = order.ship_email || null

  if (order.customer_id) {
    const { data: profile } = await supabase
      .from('customer_profiles')
      .select('full_name, email, stripe_customer_id, stripe_payment_method_id')
      .eq('id', order.customer_id)
      .maybeSingle()

    if (profile) {
      customerName = profile.full_name || customerName
      customerEmail = profile.email || customerEmail
      canCharge = !!(profile.stripe_customer_id && profile.stripe_payment_method_id)
    }
  }

  // That week's actual menu, so the admin can pick items rather than
  // free-typing them — names must match exactly for cook-sheet tallying.
  let windowMenuItems: { name: string; price: number; category: string | null; image_url?: string | null; discount_exempt?: boolean }[] = []
  if (order.menu_window_id) {
    const { data: windowItems } = await supabase
      .from('menu_window_items')
      .select('menu_items(name, price, category, image_url, discount_exempt)')
      .eq('menu_window_id', order.menu_window_id)
    windowMenuItems = (windowItems || [])
      .map((wi: any) => wi.menu_items)
      .filter(Boolean)
      .sort((a: any, b: any) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name))
  }

  return NextResponse.json({ order, customerName, customerEmail, canCharge, windowMenuItems, addressIssue: addressIssue(order as any) })
}

export async function DELETE(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Not authorized' }, { status: 401 })
  }

  const id = req.nextUrl.searchParams.get('id')
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  }

  const { error } = await supabase.from('customer_window_orders').delete().eq('id', id)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}

export async function PATCH(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Not authorized' }, { status: 401 })
  }

  const body = await req.json()
  const { id, action, payload } = body

  if (!id || !action) {
    return NextResponse.json({ error: 'Missing id or action' }, { status: 400 })
  }

  if (action === 'set_cash_order') {
    const update: Record<string, unknown> = { cash_order: !!payload.value }
    // Turning cash off also clears "collected" — an order that's no longer
    // a cash order can't be sitting there marked as cash collected.
    if (!payload.value) update.cash_collected = false
    const { error } = await supabase.from('customer_window_orders').update(update).eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  if (action === 'set_cash_collected') {
    const { error } = await supabase
      .from('customer_window_orders')
      .update({ cash_collected: !!payload.value })
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  // Fix an order's delivery address by hand (e.g. after the red "!" flag).
  // Optionally carries the fix over to the customer's account and their
  // weekly repeat order so next week's order isn't flagged all over again.
  if (action === 'set_address') {
    const house = String(payload?.house_number || '').trim()
    const street = String(payload?.street || '').trim()
    const postcode = String(payload?.postcode || '').trim().toUpperCase().replace(/\s+/g, ' ')
    if (!/^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/.test(postcode)) {
      return NextResponse.json({ error: "That postcode doesn't look right" }, { status: 400 })
    }
    if (!house && !street) {
      return NextResponse.json({ error: 'Add a house number or a street' }, { status: 400 })
    }
    const { data: before } = await supabase
      .from('customer_window_orders')
      .select('customer_id, ship_full_name, ship_postcode')
      .eq('id', id)
      .maybeSingle()
    const { error } = await supabase
      .from('customer_window_orders')
      .update({
        ship_house_number: house || null,
        ship_street: street || null,
        ship_postcode: postcode,
        // A changed address makes any DPD booking for the old one stale.
        ...CLEAR_DPD,
      })
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    if (payload?.future && before) {
      if (before.customer_id) {
        await supabase
          .from('customer_profiles')
          .update({ house_number: house || null, street: street || null, postcode })
          .eq('id', before.customer_id)
      }
      let q = supabase
        .from('recurring_manual_orders')
        .update({ ship_house_number: house || null, ship_street: street || null, postcode })
        .eq('active', true)
      q = before.customer_id
        ? q.eq('matched_customer_id', before.customer_id)
        : q.ilike('customer_name', before.ship_full_name || '').ilike('postcode', before.ship_postcode || postcode)
      if (before.customer_id || before.ship_full_name) await q
    }
    return NextResponse.json({ success: true })
  }

  if (action === 'set_fulfilled') {
    const { error } = await supabase
      .from('customer_window_orders')
      .update({ fulfilled: !!payload.value })
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // Only fires when marking AS fulfilled, not when un-marking it — and
    // only if we can actually find an email to send it to.
    if (payload.value) {
      const { data: order } = await supabase
        .from('customer_window_orders')
        .select('customer_id, ship_full_name, ship_email')
        .eq('id', id)
        .maybeSingle()

      let email = order?.ship_email || null
      let name = order?.ship_full_name || 'there'

      if (order?.customer_id) {
        const { data: profile } = await supabase
          .from('customer_profiles')
          .select('email, full_name')
          .eq('id', order.customer_id)
          .maybeSingle()
        if (profile?.email) {
          email = profile.email
          name = profile.full_name || name
        }
      }

      if (email) {
        await sendOrderFulfilledEmailToCustomer(email, name.split(' ')[0])
      }
    }

    return NextResponse.json({ success: true })
  }

  if (action === 'set_cancelled') {
    const { error } = await supabase
      .from('customer_window_orders')
      .update({ cancelled: !!payload.value })
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  if (action === 'set_delivery_day') {
    const { error } = await supabase
      .from('customer_window_orders')
      .update({ delivery_day: payload.deliveryDay, ...CLEAR_DPD })
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  // Move an order to a different delivery date: switches the menu window
  // and the day label together, so cook sheets, labels and the customer's
  // own order history all follow it to the new date.
  if (action === 'move_window') {
    const { data: target } = await supabase
      .from('menu_windows')
      .select('id, delivery_day')
      .eq('id', payload.windowId)
      .maybeSingle()
    if (!target) {
      return NextResponse.json({ error: 'That delivery date no longer exists' }, { status: 400 })
    }

    const { data: currentOrder } = await supabase
      .from('customer_window_orders')
      .select('customer_id')
      .eq('id', id)
      .maybeSingle()

    if (currentOrder) {
      const { data: existing } = await supabase
        .from('customer_window_orders')
        .select('id, status')
        .eq('customer_id', currentOrder.customer_id)
        .eq('menu_window_id', target.id)
        .neq('cancelled', true)
        .maybeSingle()

      if (existing) {
        return NextResponse.json(
          {
            error: `This customer already has an order for ${target.delivery_day} (status: ${existing.status}) - can't move into a day they're already ordering. Cancel or merge that one first if this move is intentional.`,
          },
          { status: 409 }
        )
      }
    }

    const { error } = await supabase
      .from('customer_window_orders')
      .update({ menu_window_id: target.id, delivery_day: target.delivery_day, ...CLEAR_DPD })
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true, movedTo: target.delivery_day })
  }

  if (action === 'update_email') {
    const newEmail = (payload.email || '').trim().toLowerCase()
    if (!newEmail) {
      return NextResponse.json({ error: 'Missing email' }, { status: 400 })
    }

    const { data: order } = await supabase
      .from('customer_window_orders')
      .select('customer_id')
      .eq('id', id)
      .maybeSingle()

    const { error } = await supabase
      .from('customer_window_orders')
      .update({ ship_email: newEmail })
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // Keep the customer's own profile AND their actual login credentials
    // in sync too, if this order belongs to a real account — otherwise a
    // typo fixed here would still be wrong on their account, every future
    // order, and they'd be unable to log in with the corrected address.
    if (order?.customer_id) {
      await supabase
        .from('customer_profiles')
        .update({ email: newEmail })
        .eq('id', order.customer_id)
      await supabase.auth.admin.updateUserById(order.customer_id, { email: newEmail })
    }

    return NextResponse.json({ success: true })
  }

  if (action === 'update_items') {
    // Editing items here NEVER charges or refunds anything automatically -
    // only saves the record. Any price difference is reported back so the
    // admin can see it and act deliberately (via "charge additional" or a
    // refund), never as a side effect of just fixing up an order's items.
    const { items, totalAmount } = payload

    const { data: currentOrder } = await supabase
      .from('customer_window_orders')
      .select('total_amount')
      .eq('id', id)
      .maybeSingle()

    if (!currentOrder) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    const oldTotal = Math.round((currentOrder.total_amount || 0) * 100) / 100
    const newTotal = Math.round(totalAmount * 100) / 100
    const delta = Math.round((newTotal - oldTotal) * 100) / 100

    const { error } = await supabase
      .from('customer_window_orders')
      .update({ items, total_amount: newTotal, edited_at: new Date().toISOString() })
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({
      success: true,
      delta,
      note:
        delta > 0
          ? `Total went up by £${delta.toFixed(2)} - not charged. Use "charge additional" if you want to collect it.`
          : delta < 0
            ? `Total went down by £${(-delta).toFixed(2)} - not refunded. Use the refund tool if you want to return it.`
            : undefined,
    })
  }

  // One deliberate action to settle a price difference after editing items -
  // takes a single signed amount and does exactly ONE Stripe operation:
  // charges more if positive, refunds if negative. Never both. This is what
  // replaces doing a manual full refund followed by a fresh full charge,
  // which is confusing for the customer (multiple payment notifications for
  // what's really just one net adjustment) and needlessly moves more money
  // than necessary.
  if (action === 'settle_difference') {
    const { amount } = payload // signed, in pounds: positive = charge more, negative = refund
    if (amount === undefined || amount === null || amount === 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 })
    }

    const { data: order } = await supabase
      .from('customer_window_orders')
      .select('customer_id, stripe_payment_intent_id, refunded_amount')
      .eq('id', id)
      .maybeSingle()

    if (!order?.customer_id) {
      return NextResponse.json({ error: 'This order has no identified customer' }, { status: 400 })
    }

    if (amount > 0) {
      const { data: profile } = await supabase
        .from('customer_profiles')
        .select('stripe_customer_id, stripe_payment_method_id')
        .eq('id', order.customer_id)
        .maybeSingle()

      if (!profile?.stripe_customer_id || !profile?.stripe_payment_method_id) {
        return NextResponse.json({ error: 'No saved card on file for this customer' }, { status: 400 })
      }

      try {
        const paymentIntent = await stripe.paymentIntents.create({
          amount: Math.round(amount * 100),
          currency: 'gbp',
          customer: profile.stripe_customer_id,
          payment_method: profile.stripe_payment_method_id,
          off_session: true,
          confirm: true,
          description: `prepcuisines admin order edit — additional ${amount.toFixed(2)} GBP`,
          metadata: { order_id: id, kind: 'admin_settle_difference_charge' },
        })
        return NextResponse.json({ success: true, direction: 'charged', amount, paymentIntentId: paymentIntent.id })
      } catch (err: any) {
        return NextResponse.json({ error: err.message || 'Charge failed — card may have been declined' }, { status: 402 })
      }
    } else {
      const refundAmount = -amount
      if (!order.stripe_payment_intent_id) {
        return NextResponse.json(
          { error: 'This order has no payment on record to refund against' },
          { status: 400 }
        )
      }
      try {
        const refund = await stripe.refunds.create({
          payment_intent: order.stripe_payment_intent_id,
          amount: Math.round(refundAmount * 100),
          metadata: { order_id: id, kind: 'admin_settle_difference_refund' },
        })
        await supabase
          .from('customer_window_orders')
          .update({ refunded_amount: (order.refunded_amount || 0) + refundAmount })
          .eq('id', id)
        return NextResponse.json({ success: true, direction: 'refunded', amount: refundAmount, refundId: refund.id })
      } catch (err: any) {
        return NextResponse.json({ error: err.message || 'Refund failed' }, { status: 400 })
      }
    }
  }

  if (action === 'charge_additional') {
    const { amount } = payload // in pounds
    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 })
    }

    const { data: order } = await supabase
      .from('customer_window_orders')
      .select('customer_id, delivery_day')
      .eq('id', id)
      .maybeSingle()

    if (!order?.customer_id) {
      return NextResponse.json(
        { error: 'This order has no identified customer to charge' },
        { status: 400 }
      )
    }

    const { data: profile } = await supabase
      .from('customer_profiles')
      .select('stripe_customer_id, stripe_payment_method_id')
      .eq('id', order.customer_id)
      .maybeSingle()

    if (!profile?.stripe_customer_id || !profile?.stripe_payment_method_id) {
      return NextResponse.json(
        { error: 'No saved card on file for this customer' },
        { status: 400 }
      )
    }

    try {
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(amount * 100),
        currency: 'gbp',
        customer: profile.stripe_customer_id,
        payment_method: profile.stripe_payment_method_id,
        off_session: true,
        confirm: true,
        metadata: { orderId: id, context: 'admin_additional_charge' },
      })
      return NextResponse.json({ success: true, paymentIntentId: paymentIntent.id })
    } catch (paymentErr: any) {
      await supabase.from('payment_failures').insert({
        customer_id: order.customer_id,
        context: 'admin_additional_charge',
        amount,
        error_message: paymentErr.message || 'Card declined',
        delivery_day: order.delivery_day || null,
      })
      return NextResponse.json(
        { error: paymentErr.message || 'Charge failed — card may have been declined' },
        { status: 402 }
      )
    }
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}
