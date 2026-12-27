import { discountRate } from '@/lib/discount-rate'
import { logWinback } from '@/lib/winbackLog'
import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { sendPaymentFailedEmailToCustomer, sendOrderConfirmationEmailToCustomer } from '@/lib/send-email'
import { offerAdjustedPrice } from '@/lib/new-customer-offer'
import { LOCAL_DELIVERY_FEE, NATIONWIDE_DELIVERY_FEE } from '@/lib/delivery-fee'
import { applyMilestoneReward, fetchWindowItems, getRewardCredit, type OrderLine } from '@/lib/milestone-rewards'
import { localOnlyBlock } from '@/lib/local-only'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Stripe redirects the browser here (GET) after the hosted setup checkout
// completes. Saves the card, then — if there was a pending order waiting on
// it (there almost always is) — completes that order automatically right
// here, server-side, so the customer never has to go back and click "place
// order" again themselves. Lands them on a plain success page either way.
export async function GET(req: NextRequest) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  const sessionId = req.nextUrl.searchParams.get('session_id')
  const userId = req.nextUrl.searchParams.get('userId')

  if (!sessionId || !userId) {
    return NextResponse.redirect(`${siteUrl}/checkout?cardError=1`)
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['setup_intent'],
    })

    const setupIntent = session.setup_intent as Stripe.SetupIntent
    const paymentMethodId =
      typeof setupIntent?.payment_method === 'string'
        ? setupIntent.payment_method
        : setupIntent?.payment_method?.id

    if (!paymentMethodId) {
      return NextResponse.redirect(`${siteUrl}/checkout?cardError=1`)
    }

    const { data: profile } = await supabase
      .from('customer_profiles')
      .select(
        'full_name, email, phone, house_number, street, postcode, stripe_customer_id, orders_completed, standing_delivery_instructions, winback_discount_pending, winback_discount_percent, promo_discount_until, bonus_discount_orders_remaining, permanent_discount_percent'
      )
      .eq('id', userId)
      .single()

    if (!profile) {
      return NextResponse.redirect(`${siteUrl}/checkout?cardError=1`)
    }

    if (profile.stripe_customer_id) {
      // Make this the default payment method on the Stripe customer too, so
      // it's consistent whichever way a future charge is created.
      await stripe.customers.update(profile.stripe_customer_id, {
        invoice_settings: { default_payment_method: paymentMethodId },
      })
    }

    await supabase
      .from('customer_profiles')
      .update({ stripe_payment_method_id: paymentMethodId })
      .eq('id', userId)

    // Look up the order that was waiting on this card being saved.
    const { data: pending } = await supabase
      .from('pending_card_setup_orders')
      .select('order_data')
      .eq('session_id', sessionId)
      .maybeSingle()

    if (!pending?.order_data) {
      // Card saved but nothing was pending (e.g. they came here from the
      // account page directly, not mid-order) — that's fine, just confirm
      // the card and stop here.
      return NextResponse.redirect(`${siteUrl}/order-complete?cardOnly=1`)
    }

    const {
      mealQty = {},
      breakfastQty = {},
      dessertQty = {},
      deliveryDay,
      windowId,
      planSize,
      makePermanent,
      makePlanSizePermanent,
      deliveryInstructions,
      makeInstructionsPermanent,
      reactivate,
      freeDessert,
    } = pending.order_data

    // Always clear the pending row now that we've read it — never reuse it,
    // whether the order below succeeds or not.
    await supabase.from('pending_card_setup_orders').delete().eq('session_id', sessionId)

    // An explicit windowId (e.g. from the late-order page) means the
    // cutoff having already passed is expected and intended — trust that
    // specific window directly instead of re-deriving and rejecting it.
    let matchedWindowId: string | null = null
    if (windowId) {
      const { data: windowRow } = await supabase
        .from('menu_windows')
        .select('id')
        .eq('id', windowId)
        .maybeSingle()
      matchedWindowId = windowRow?.id || null
      if (!matchedWindowId) {
        return NextResponse.redirect(`${siteUrl}/order-complete?cutoffPassed=1`)
      }
    } else if (deliveryDay) {
      const { data: windowRow } = await supabase
        .from('menu_windows')
        .select('id, cutoff_datetime')
        .eq('delivery_day', deliveryDay)
        .gt('cutoff_datetime', new Date().toISOString())
        .order('cutoff_datetime', { ascending: true })
        .limit(1)
        .single()

      if (!windowRow) {
        return NextResponse.redirect(`${siteUrl}/order-complete?cutoffPassed=1`)
      }
      matchedWindowId = windowRow.id
    }

    if (await localOnlyBlock(supabase, { windowId: matchedWindowId, postcode: profile.postcode })) {
      return NextResponse.redirect(`${siteUrl}/menu`)
    }

    if (matchedWindowId) {
      const { data: existingOrder } = await supabase
        .from('customer_window_orders')
        .select('id')
        .eq('customer_id', userId)
        .eq('menu_window_id', matchedWindowId)
        .maybeSingle()

      if (existingOrder) {
        return NextResponse.redirect(`${siteUrl}/order-complete?cardOnly=1`)
      }
    }

    const allIds = [
      ...Object.keys(mealQty),
      ...Object.keys(breakfastQty),
      ...Object.keys(dessertQty),
    ].filter((id) => {
      const q = mealQty[id] || breakfastQty[id] || dessertQty[id] || 0
      return q > 0
    })

    if (allIds.length === 0) {
      return NextResponse.redirect(`${siteUrl}/order-complete?cardOnly=1`)
    }

    const { data: items } = await supabase
      .from('menu_items')
      .select('id, name, price, discount_exempt')
      .in('id', allIds)

    if (!items) {
      return NextResponse.redirect(`${siteUrl}/checkout?orderFailed=1`)
    }

    const ordersCompleted = profile.orders_completed || 0
    // Same tiers as /api/charge-existing-order: a pending 40% win-back beats
    // everything, then first-5 / bonus 20%, then full price. This path (a
    // declined card replaced mid-order) used to ignore the 40% and the bonus
    // orders, so people were charged more than the price they were shown.
    const hasBonusDiscount = (profile.bonus_discount_orders_remaining || 0) > 0
    const rate = discountRate({
      ordersCompleted,
      winbackPending: !!profile.winback_discount_pending,
      winbackPercent: profile.winback_discount_percent,
      bonusOrders: profile.bonus_discount_orders_remaining || 0,
      promoUntil: profile.promo_discount_until,
      permanentPercent: profile.permanent_discount_percent,
    })

    const foodTotal = items.reduce((sum, item) => {
      const qty = mealQty[item.id] || breakfastQty[item.id] || dessertQty[item.id] || 0
      const itemRate = item.discount_exempt ? 1 : rate
      return sum + offerAdjustedPrice(item, ordersCompleted === 0) * qty * itemRate
    }, 0)

    const normalisedPostcode = (profile.postcode || '').trim().toUpperCase().replace(/\s/g, '')
    const isStokeOnTrent = normalisedPostcode.startsWith('ST')
    const normalDeliveryFee = isStokeOnTrent ? LOCAL_DELIVERY_FEE : NATIONWIDE_DELIVERY_FEE
    // Same loyalty rewards as /api/charge-existing-order.
    const milestone = applyMilestoneReward({
      ordersCompleted,
      normalDeliveryFee,
      windowItems: await fetchWindowItems(supabase, matchedWindowId),
      credit: await getRewardCredit(supabase, userId),
      includeDessert: freeDessert === true,
    })
    const deliveryFee = milestone.deliveryFee

    const totalAmount = Math.round((foodTotal + deliveryFee) * 100)

    const orderItemsSnapshot: OrderLine[] = items.map((item) => {
      const itemRate = item.discount_exempt ? 1 : rate
      return {
        name: item.name,
        price: Math.round(offerAdjustedPrice(item, ordersCompleted === 0) * itemRate * 100) / 100,
        qty: mealQty[item.id] || breakfastQty[item.id] || dessertQty[item.id] || 0,
      }
    })
    orderItemsSnapshot.push(...milestone.extraLines)
    // Stored with an explicit Delivery line so items add up to the total.
    const savedItems = [...orderItemsSnapshot, milestone.deliveryLine]

    let paymentIntent: Stripe.PaymentIntent
    try {
      paymentIntent = await stripe.paymentIntents.create({
        amount: totalAmount,
        currency: 'gbp',
        customer: profile.stripe_customer_id,
        payment_method: paymentMethodId,
        off_session: true,
        confirm: true,
        metadata: { userId, deliveryDay: deliveryDay || '' },
      })
    } catch (paymentErr: any) {
      await supabase.from('payment_failures').insert({
        customer_id: userId,
        menu_window_id: matchedWindowId,
        context: 'manual_order',
        amount: totalAmount / 100,
        error_message: paymentErr.message || 'Card declined',
        delivery_day: deliveryDay || null,
        items: orderItemsSnapshot,
      })
      if (profile.email) {
        await sendPaymentFailedEmailToCustomer(
          profile.email,
          (profile.full_name || 'there').split(' ')[0],
          totalAmount / 100,
          true
        )
      }
      return NextResponse.redirect(`${siteUrl}/checkout?orderFailed=1`)
    }

    if (paymentIntent.status === 'succeeded') {
      const updates: Record<string, any> = { orders_completed: ordersCompleted + 1 }
      // The one-off 40% is used up by this order.
      if (profile.winback_discount_pending && (profile.permanent_discount_percent || 0) < 40) {
        updates.winback_discount_pending = false
        updates.winback_discount_percent = 40
      }
      if (ordersCompleted > 5 && hasBonusDiscount) {
        updates.bonus_discount_orders_remaining = (profile.bonus_discount_orders_remaining || 0) - 1
      }
      if (reactivate) {
        updates.subscription_status = 'active'
      }
      if (makePermanent && deliveryDay) {
        updates.standing_delivery_day = deliveryDay
      }
      if (makePlanSizePermanent && planSize) {
        updates.standing_plan_size = planSize
      }
      const effectiveInstructions =
        deliveryInstructions !== undefined ? deliveryInstructions : profile.standing_delivery_instructions
      if (makeInstructionsPermanent && deliveryInstructions !== undefined) {
        updates.standing_delivery_instructions = deliveryInstructions
      }
      await supabase.from('customer_profiles').update(updates).eq('id', userId)
      if (profile.winback_discount_pending && (profile.permanent_discount_percent || 0) < 40) {
        await logWinback(supabase, { customerId: userId, email: profile.email, event: 'used', source: 'new_card_order' })
      }

      if (matchedWindowId) {
        // The customer has now paid for this order themselves, so any
        // earlier declined attempt for it must never be retried tonight -
        // that charged people twice for the same meals (the update-card
        // link in the declined email lands here, and this path used to
        // leave the old failure open with retry on).
        await supabase
          .from('payment_failures')
          .update({ resolved: true, retry_ok: false })
          .eq('customer_id', userId)
          .eq('menu_window_id', matchedWindowId)
          .eq('resolved', false)

        const orderFields = {
          status: 'manually_ordered',
          items: savedItems,
          total_amount: totalAmount / 100,
          delivery_day: deliveryDay || null,
          stripe_payment_intent_id: paymentIntent.id,
          ship_full_name: profile.full_name || null,
          ship_phone: profile.phone || null,
          ship_house_number: profile.house_number || null,
          ship_street: profile.street || null,
          ship_postcode: profile.postcode || null,
          delivery_instructions: effectiveInstructions || null,
        }

        // Take over an on_hold placeholder from an earlier failed auto-fill
        // if there is one; a plain insert would collide with it.
        const { data: existingSlot } = await supabase
          .from('customer_window_orders')
          .select('id')
          .eq('customer_id', userId)
          .eq('menu_window_id', matchedWindowId)
          .maybeSingle()

        if (existingSlot) {
          await supabase.from('customer_window_orders').update(orderFields).eq('id', existingSlot.id)
        } else {
          await supabase
            .from('customer_window_orders')
            .insert({ customer_id: userId, menu_window_id: matchedWindowId, ...orderFields })
        }
      }

      if (profile.email) {
        await sendOrderConfirmationEmailToCustomer(
          profile.email,
          (profile.full_name || 'there').split(' ')[0],
          totalAmount / 100,
          deliveryDay || 'your',
          orderItemsSnapshot,
          'manually_ordered',
          true,
          ordersCompleted === 0,
          profile.postcode || ''
        )
      }

      return NextResponse.redirect(`${siteUrl}/order-complete?pi=${encodeURIComponent(paymentIntent.id)}`)
    }

    await supabase.from('payment_failures').insert({
      customer_id: userId,
      menu_window_id: matchedWindowId,
      context: 'manual_order',
      amount: totalAmount / 100,
      error_message: `Payment status: ${paymentIntent.status}`,
      delivery_day: deliveryDay || null,
      items: orderItemsSnapshot,
    })

    return NextResponse.redirect(`${siteUrl}/checkout?orderFailed=1`)
  } catch (err: any) {
    console.error('Confirm setup session error:', err)
    return NextResponse.redirect(`${siteUrl}/checkout?cardError=1`)
  }
}
