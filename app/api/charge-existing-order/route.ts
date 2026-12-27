import { discountRate } from '@/lib/discount-rate'
import { logWinback } from '@/lib/winbackLog'
import { buildPurchaseConversion } from '@/lib/purchaseConversion'
import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { sendPaymentFailedEmailToCustomer, sendOrderConfirmationEmailToCustomer, sendAdminAlertEmail } from '@/lib/send-email'
import { klaviyoTrackEvent } from '@/lib/klaviyo'
import { hasAdConsent } from '@/lib/consentServer'
import { sendMetaConversionEvent } from '@/lib/metaConversionsApi'
import { offerAdjustedPrice } from '@/lib/new-customer-offer'
import { LOCAL_DELIVERY_FEE, NATIONWIDE_DELIVERY_FEE } from '@/lib/delivery-fee'
import { applyMilestoneReward, fetchWindowItems } from '@/lib/milestone-rewards'
import { localOnlyBlock } from '@/lib/local-only'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

// Every declined checkout click logs its own payment_failures row. Without
// this, three clicks left three live rows for the SAME order and the night
// retry charged each of them. Only the newest attempt should stay
// retry-eligible - older open rows for the same order are switched off.
async function supersedeOpenFailures(customerId: string, windowId: string | null) {
  if (!windowId) return
  await supabase
    .from('payment_failures')
    .update({ retry_ok: false })
    .eq('customer_id', customerId)
    .eq('menu_window_id', windowId)
    .eq('resolved', false)
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const {
      userId,
      mealQty = {},
      breakfastQty = {},
      dessertQty = {},
      deliveryDay,
      windowId,
      planSize,
      makePermanent = false,
      makePlanSizePermanent = false,
      deliveryInstructions,
      makeInstructionsPermanent = false,
      reactivate = false,
    } = body

    if (!userId) {
      return NextResponse.json({ error: 'Not logged in' }, { status: 401 })
    }

    const { data: profile, error: profileError } = await supabase
      .from('customer_profiles')
      .select(
        'full_name, email, phone, house_number, street, stripe_customer_id, stripe_payment_method_id, orders_completed, subscription_status, postcode, skip_next_order, standing_delivery_instructions, second_delivery_day, deliveries_per_week, winback_discount_pending, winback_discount_percent, promo_discount_until, bonus_discount_orders_remaining, permanent_discount_percent'
      )
      .eq('id', userId)
      .single()

    if (profileError || !profile) {
      return NextResponse.json({ error: 'Could not find your subscription' }, { status: 404 })
    }

    // A cancelled account is only allowed through here if it explicitly
    // asked to reactivate — and even then, status doesn't actually change
    // yet. It only flips once the charge below genuinely succeeds, so a
    // failed or rejected order (already placed, card declined, etc.) never
    // leaves the account reactivated with nothing to show for it.
    if (profile.subscription_status !== 'active' && !reactivate) {
      return NextResponse.json({ error: 'Your subscription is not active' }, { status: 400 })
    }

    // A customer who is deliberately reactivating by placing an order isn't
    // skipping this week - the flag is cleared when the charge succeeds.
    if (profile.skip_next_order && !reactivate) {
      return NextResponse.json(
        { error: "This week is set to be skipped — turn that off in your account first." },
        { status: 400 }
      )
    }

    if (!profile.stripe_customer_id || !profile.stripe_payment_method_id) {
      return NextResponse.json(
        { error: 'No saved card on file — please contact support.' },
        { status: 400 }
      )
    }

    // Never trust the client on timing — verify server-side that this
    // delivery window's cutoff genuinely hasn't passed yet. Once it has,
    // the order is locked in and can't be changed, no exceptions.
    // Exception: an explicit windowId means this came through a
    // deliberate flow (e.g. the late-order page) where the cutoff having
    // already passed is expected and intended — trust that specific
    // window directly rather than re-deriving and rejecting it.
    let matchedWindowId: string | null = null
    if (windowId) {
      const { data: window } = await supabase
        .from('menu_windows')
        .select('id')
        .eq('id', windowId)
        .maybeSingle()
      matchedWindowId = window?.id || null
      if (!matchedWindowId) {
        return NextResponse.json({ error: 'Could not find that delivery window.' }, { status: 400 })
      }
    } else if (deliveryDay) {
      const { data: window } = await supabase
        .from('menu_windows')
        .select('id, cutoff_datetime')
        .eq('delivery_day', deliveryDay)
        .gt('cutoff_datetime', new Date().toISOString())
        .order('cutoff_datetime', { ascending: true })
        .limit(1)
        .single()

      if (!window) {
        return NextResponse.json(
          { error: 'The cutoff for this delivery has already passed — this order can no longer be changed.' },
          { status: 400 }
        )
      }
      matchedWindowId = window.id
    }

    const localOnly = await localOnlyBlock(supabase, { windowId: matchedWindowId, postcode: profile.postcode })
    if (localOnly) {
      return NextResponse.json({ error: localOnly }, { status: 400 })
    }

    // One order per delivery window, no exceptions — this is what stops a
    // customer from placing (and being charged for) a second order on a
    // window they've already fulfilled.
    if (matchedWindowId) {
      const { data: existingOrder } = await supabase
        .from('customer_window_orders')
        .select('id')
        .eq('customer_id', userId)
        .eq('menu_window_id', matchedWindowId)
        .maybeSingle()

      if (existingOrder) {
        return NextResponse.json(
          {
            error:
              "You've already placed an order for this delivery — it can't be placed twice. You can add, remove or swap meals on it instead.",
            existingOrderId: existingOrder.id,
          },
          { status: 400 }
        )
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
      return NextResponse.json({ error: 'No items in order' }, { status: 400 })
    }

    const { data: items, error: itemsError } = await supabase
      .from('menu_items')
      .select('id, name, price, discount_exempt')
      .in('id', allIds)

    if (itemsError || !items) {
      return NextResponse.json({ error: 'Could not verify order items' }, { status: 500 })
    }

    const ordersCompleted = profile.orders_completed || 0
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
    // Loyalty milestone: box 4 gets a free dessert (a £0 line), box 8 gets
    // free delivery. The charge below is food + delivery only, so the free
    // dessert can never add to it.
    const milestone = applyMilestoneReward({
      ordersCompleted,
      normalDeliveryFee,
      windowItems: await fetchWindowItems(supabase, matchedWindowId),
    })
    const deliveryFee = milestone.deliveryFee

    const totalAmount = Math.round((foodTotal + deliveryFee) * 100)


    // Snapshot must reflect what was actually charged: discounted unit
    // prices plus an explicit Delivery line. Storing full menu prices with
    // no delivery item made correct charges look wrong in the admin (and
    // broke the edit page's discount inference).
    const orderItemsSnapshot = [
      ...items.map((item) => {
        const itemRate = item.discount_exempt ? 1 : rate
        return {
          name: item.name,
          price: Math.round(offerAdjustedPrice(item, ordersCompleted === 0) * itemRate * 100) / 100,
          qty: mealQty[item.id] || breakfastQty[item.id] || dessertQty[item.id] || 0,
        }
      }),
      ...milestone.extraLines,
      milestone.deliveryLine,
    ]
    // Hard floor: an order must contain items and a real amount. Nothing
    // below Stripe's minimum ever reaches the charge, and a £0 order row
    // can never be written by this route.
    if (!orderItemsSnapshot.some((i) => i.name !== 'Delivery' && i.qty > 0) || totalAmount < 100) {
      return NextResponse.json(
        { error: 'Your basket looks empty — add some meals and try again.' },
        { status: 400 }
      )
    }

    // A double tap (or two tabs) sends two requests that both see "no order
    // yet". They share this key, so Stripe only ever takes one payment. Each
    // decline logs a failure row, which changes the key, so a genuine retry
    // after a decline still works.
    let idempotencyKey: string | undefined
    if (matchedWindowId) {
      const { count, error: countError } = await supabase
        .from('payment_failures')
        .select('id', { count: 'exact', head: true })
        .eq('customer_id', userId)
        .eq('menu_window_id', matchedWindowId)
      if (countError) throw countError
      idempotencyKey = `place-order:${userId}:${matchedWindowId}:${ordersCompleted}:${count || 0}`
    }

    let paymentIntent: Stripe.PaymentIntent
    try {
      paymentIntent = await stripe.paymentIntents.create({
        amount: totalAmount,
        currency: 'gbp',
        customer: profile.stripe_customer_id,
        payment_method: profile.stripe_payment_method_id,
        off_session: true,
        confirm: true,
        metadata: { userId, deliveryDay: deliveryDay || '' },
      }, idempotencyKey ? { idempotencyKey } : undefined)
    } catch (paymentErr: any) {
      // Not a decline: another request for this same order got there first.
      // Logging it as a failure would let tonight's retry charge again.
      if (paymentErr?.type === 'StripeIdempotencyError' || paymentErr?.code === 'idempotency_key_in_use') {
        return NextResponse.json(
          { error: 'Your order is already being placed. Please check your orders before trying again.' },
          { status: 409 }
        )
      }
      // The card was declined (or some other Stripe-side failure). Log it
      // so it shows up in the admin failures list, and let the customer
      // know right away with a link to update their card.
      await supersedeOpenFailures(userId, matchedWindowId)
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

      return NextResponse.json(
        {
          error:
            'Your card was declined. Please update your payment method and try again.',
        },
        { status: 402 }
      )
    }

    if (paymentIntent.status === 'succeeded') {
      const updates: Record<string, any> = { orders_completed: ordersCompleted + 1 }
      if (reactivate) {
        updates.subscription_status = 'active'
        if (profile.skip_next_order) updates.skip_next_order = false
      }
      if (profile.winback_discount_pending && (profile.permanent_discount_percent || 0) < 40) {
        updates.winback_discount_pending = false
        updates.winback_discount_percent = 40
      }
      if (ordersCompleted > 5 && hasBonusDiscount) {
        updates.bonus_discount_orders_remaining = (profile.bonus_discount_orders_remaining || 0) - 1
      }
      // Never let a 2-delivery account's standing day end up matching their
      // second day — that would collapse two deliveries into one silently.
      const wouldCollide =
        profile.deliveries_per_week === 2 && deliveryDay === profile.second_delivery_day
      if (makePermanent && deliveryDay && !wouldCollide) {
        updates.standing_delivery_day = deliveryDay
      }
      if (makePlanSizePermanent && planSize) {
        updates.standing_plan_size = planSize
      }
      // This week's order always uses whatever was submitted (falling back
      // to their existing standing default if nothing was typed) — but the
      // standing default itself only changes if they explicitly asked for
      // that, same as day/plan-size changes.
      const effectiveInstructions =
        deliveryInstructions !== undefined ? deliveryInstructions : profile.standing_delivery_instructions
      if (makeInstructionsPermanent && deliveryInstructions !== undefined) {
        updates.standing_delivery_instructions = deliveryInstructions
      }
      await supabase
        .from('customer_profiles')
        .update(updates)
        .eq('id', userId)
      if (profile.winback_discount_pending && (profile.permanent_discount_percent || 0) < 40) {
        await logWinback(supabase, { customerId: userId, email: profile.email, event: 'used', source: 'saved_card_order' })
      }

      if (matchedWindowId) {
        // The customer has now paid for this order themselves, so any
        // earlier declined attempts for it must never be retried tonight -
        // that would charge them a second time for the same meals.
        await supabase
          .from('payment_failures')
          .update({ resolved: true, retry_ok: false })
          .eq('customer_id', userId)
          .eq('menu_window_id', matchedWindowId)
          .eq('resolved', false)

        const orderFields = {
          status: 'manually_ordered',
          items: orderItemsSnapshot,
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

        // An earlier failed auto-fill leaves an on_hold placeholder in this
        // (customer, window) slot. A plain insert collides with it, and the
        // error used to be ignored - the customer paid and no order was
        // saved. Take over the placeholder if there is one.
        let insertedOrder: { order_number: number | null } | null = null
        let saveError: any = null
        const { data: existingSlot } = await supabase
          .from('customer_window_orders')
          .select('id')
          .eq('customer_id', userId)
          .eq('menu_window_id', matchedWindowId)
          .maybeSingle()

        if (existingSlot) {
          const { data, error } = await supabase
            .from('customer_window_orders')
            .update(orderFields)
            .eq('id', existingSlot.id)
            .select('order_number')
            .single()
          insertedOrder = data
          saveError = error
        } else {
          const { data, error } = await supabase
            .from('customer_window_orders')
            .insert({ customer_id: userId, menu_window_id: matchedWindowId, ...orderFields })
            .select('order_number')
            .single()
          insertedOrder = data
          saveError = error
        }

        // The other half of a double tap already saved this same payment.
        if (saveError?.code === '23505') {
          const { data: samePayment } = await supabase
            .from('customer_window_orders')
            .select('id')
            .eq('stripe_payment_intent_id', paymentIntent.id)
            .limit(1)
            .maybeSingle()
          if (samePayment) return NextResponse.json({ success: true })
        }

        if (saveError) {
          await sendAdminAlertEmail(
            `URGENT: customer charged but order not saved (checkout) - ${profile.full_name || userId}`,
            `Stripe payment_intent ${paymentIntent.id} succeeded (£${(totalAmount / 100).toFixed(2)}) for customer ${userId}, but saving the order failed: ${saveError.message || saveError}. Reconcile manually.`
          ).catch(() => {})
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
            profile.postcode || '',
            insertedOrder?.order_number ?? null
          )
          await klaviyoTrackEvent(
            profile.email,
            'Placed Order',
            {
              items: orderItemsSnapshot,
              delivery_day: deliveryDay,
              order_type: 'subscriber_order',
            },
            totalAmount / 100
          )
          // Same gap as auto-fill: without this, Meta only ever learns
          // about the discounted first order, never the real recurring
          // revenue from someone actually placing their own repeat order.
          await sendMetaConversionEvent({
            consent: hasAdConsent(req),
            eventName: 'Purchase',
            eventId: paymentIntent.id,
            email: profile.email,
            phone: profile.phone,
            value: totalAmount / 100,
            currency: 'GBP',
            orderId: paymentIntent.id,
          })
        }
      }

      return NextResponse.json({
        success: true,
        conversion: buildPurchaseConversion({
          transactionId: paymentIntent.id,
          amountMinorUnits: paymentIntent.amount,
          currency: paymentIntent.currency,
          createdUnix: paymentIntent.created,
          confirmedPaid: paymentIntent.status === 'succeeded',
        }),
      })
    }

    // Payment intent came back but didn't succeed (e.g. requires_action) —
    // treat the same as a decline for our purposes here.
    await supersedeOpenFailures(userId, matchedWindowId)
    await supabase.from('payment_failures').insert({
      customer_id: userId,
      menu_window_id: matchedWindowId,
      context: 'manual_order',
      amount: totalAmount / 100,
      error_message: `Payment status: ${paymentIntent.status}`,
      delivery_day: deliveryDay || null,
      items: orderItemsSnapshot,
    })

    return NextResponse.json({ error: 'Payment did not succeed' }, { status: 402 })
  } catch (err: any) {
    console.error('Existing order charge error:', err)
    return NextResponse.json({ error: err.message || 'Charging failed' }, { status: 500 })
  }
}
