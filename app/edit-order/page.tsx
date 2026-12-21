'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import Header from '../Header'
import { LOCAL_DELIVERY_FEE, NATIONWIDE_DELIVERY_FEE } from '@/lib/delivery-fee'

type MenuItem = { id: string; name: string; price: number; category: string; image_url: string | null; discount_exempt: boolean }
type OrderRow = {
  id: string
  order_number?: number | null
  status?: string
  created_at?: string
  items: { name: string; price: number; qty: number; reward?: string }[]
  total_amount: number
  ship_postcode: string | null
  fulfilled: boolean
  cancelled: boolean
  menu_window_id: string
  menu_windows: { cutoff_datetime: string; week_start_date: string } | null
}

function EditOrderInner() {
  const params = useSearchParams()
  const orderId = params.get('id')
  const [loading, setLoading] = useState(true)
  const [order, setOrder] = useState<OrderRow | null>(null)
  const [menu, setMenu] = useState<MenuItem[]>([])
  const [qty, setQty] = useState<Record<string, number>>({})
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<{ settlement: string; delta: number; newTotal: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!orderId) {
      setLoading(false)
      return
    }
    const supabase = createClient()
    const load = async () => {
      const { data: auth } = await supabase.auth.getUser()
      if (!auth.user) {
        setLoading(false)
        return
      }
      const { data: row } = await supabase
        .from('customer_window_orders')
        .select(
          'id, order_number, status, created_at, items, total_amount, ship_postcode, fulfilled, cancelled, menu_window_id, menu_windows(cutoff_datetime, week_start_date)'
        )
        .eq('id', orderId)
        .eq('customer_id', auth.user.id)
        .maybeSingle()
      if (!row) {
        setLoading(false)
        return
      }
      const normalised: OrderRow = {
        ...(row as any),
        menu_windows: Array.isArray((row as any).menu_windows)
          ? ((row as any).menu_windows[0] ?? null)
          : ((row as any).menu_windows ?? null),
      }
      setOrder(normalised)
      const initial: Record<string, number> = {}
      // The order snapshot also holds the "Delivery" fee line - that isn't a
      // meal and isn't on the menu, so it must never be sent back as an item
      // (the server rejected it as "Delivery isn't on this week's menu",
      // which blocked every edit) or counted as a meal.
      for (const it of normalised.items || []) {
        if (it.name !== 'Delivery') initial[it.name] = (initial[it.name] || 0) + it.qty
      }
      setQty(initial)

      const { data: windowItems } = await supabase
        .from('menu_window_items')
        .select('menu_items(id, name, price, category, image_url, discount_exempt)')
        .eq('menu_window_id', normalised.menu_window_id)
      setMenu(
        ((windowItems || []) as any[])
          .map((wi) => wi.menu_items)
          .filter(Boolean)
          .sort((a: MenuItem, b: MenuItem) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
      )
      setLoading(false)
    }
    load()
  }, [orderId])

  const cutoff = order?.menu_windows?.cutoff_datetime ? new Date(order.menu_windows.cutoff_datetime) : null
  // Auto-filled orders can be changed for 30 minutes after the real cutoff;
  // everything else only before it. Must match the server (api/edit-order).
  const inGrace =
    !!order &&
    order.status === 'auto_filled' &&
    !!cutoff &&
    Date.now() < cutoff.getTime() + 30 * 60 * 1000
  const editable =
    !!order && !order.fulfilled && !order.cancelled &&
    ((!!cutoff && cutoff.getTime() > Date.now()) || inGrace)

  // Same fairness rule as the server: infer the discount rate the order was
  // priced at and apply it to everything shown here, so the preview matches
  // what actually gets charged or refunded.
  const rate = useMemo(() => {
    if (!order) return 1
    const byName = new Map(menu.map((m) => [m.name, m]))
    let paid = 0
    let full = 0
    for (const line of order.items || []) {
      if (line.reward) continue
      const m = byName.get(line.name)
      if (m && line.qty > 0 && !m.discount_exempt) {
        paid += line.price * line.qty
        full += m.price * line.qty
      }
    }
    const r = full > 0 ? paid / full : 1
    return r < 0.55 ? 0.5 : r < 0.7 ? 0.6 : r < 0.9 ? 0.8 : 1
  }, [order, menu])

  const isStoke = (order?.ship_postcode || '').trim().toUpperCase().replace(/\s/g, '').startsWith('ST')
  const existingDelivery = (order?.items || []).find((l) => l.name === 'Delivery')
  // Keep the fee originally paid so editing an older order doesn't re-price delivery.
  const deliveryFee = existingDelivery && Number.isFinite(Number(existingDelivery.price))
    ? Number(existingDelivery.price)
    : isStoke ? LOCAL_DELIVERY_FEE : NATIONWIDE_DELIVERY_FEE
  // Free milestone dessert: one unit per order that can't be removed or paid for.
  const freeUnits: Record<string, number> = {}
  for (const l of order?.items || []) {
    if (l.reward === 'dessert' && l.qty > 0) freeUnits[l.name] = (freeUnits[l.name] || 0) + l.qty
  }
  const totalMeals = Object.values(qty).reduce((s, n) => s + n, 0)
  // Main meals only (not breakfast/dessert extras). We only sell meals in
  // even numbers (4, 6, 8 ...), same as the plan sizes when ordering.
  const mainMeals = menu.reduce((s, m) => s + (m.category === 'meal' ? qty[m.name] || 0 : 0), 0)
  const oddMeals = mainMeals % 2 !== 0
  const belowMinimum = mainMeals < 4

  const cancelOrder = async () => {
    if (!order) return
    if (!window.confirm('Cancel this order? Your card will be refunded and nothing will be delivered this week.')) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/cancel-autofill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Could not cancel \u2014 please try again.')
        setSaving(false)
        return
      }
      window.location.href = '/order-history'
    } catch {
      setError('Network error \u2014 please try again')
      setSaving(false)
    }
  }
  const newTotal = useMemo(() => {
    const food = menu.reduce((s, m) => {
      const itemRate = m.discount_exempt ? 1 : rate
      const paidQty = Math.max(0, (qty[m.name] || 0) - (freeUnits[m.name] || 0))
      return s + paidQty * Math.round(m.price * itemRate * 100) / 100
    }, 0)
    return Math.round((food + deliveryFee) * 100) / 100
  }, [menu, qty, rate, deliveryFee, freeUnits])
  const delta = order ? Math.round((newTotal - order.total_amount) * 100) / 100 : 0

  const save = async () => {
    if (!order) return
    setSaving(true)
    setError(null)
    const items = Object.entries(qty)
      .filter(([, n]) => n > 0)
      .map(([name, n]) => ({ name, qty: n }))
    try {
      const res = await fetch('/api/edit-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id, items }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Something went wrong')
        setSaving(false)
        return
      }
      setResult(data)
      setSaving(false)
    } catch {
      setError('Network error — please try again')
      setSaving(false)
    }
  }

  if (loading)
    return (
      <>
        <Header />
        <div className="pc-account">
          <div className="pc-account-wrapper">
            <p className="pc-mp-subtitle">Loading…</p>
          </div>
        </div>
      </>
    )

  if (!order)
    return (
      <>
        <Header />
        <div className="pc-account">
          <div className="pc-account-wrapper">
            <p className="pc-mp-subtitle">We couldn’t find that order on your account.</p>
          </div>
        </div>
      </>
    )

  return (
    <>
      <Header />
      <div className="pc-account">
        <div className="pc-account-wrapper">
          <div className="pc-mp-eyebrow">Your Order</div>
          <h1 className="pc-mp-title">
            Edit Your <em>Order</em>
          </h1>
          {order.order_number != null && (
            <p className="pc-mp-subtitle" style={{ marginTop: 2 }}>
              Order <strong>#PC-{order.order_number}</strong>
            </p>
          )}
          {editable ? (
            <p className="pc-mp-subtitle">
              You can change this order until{' '}
              <strong>
                {(order.status === 'auto_filled'
                  ? new Date(cutoff!.getTime() + 30 * 60 * 1000)
                  : cutoff!
                ).toLocaleString('en-GB', {
                  weekday: 'long',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </strong>
              . Any difference is charged or refunded to your card automatically.
            </p>
          ) : (
            <p className="pc-mp-subtitle">
              The cutoff for this delivery has passed, so this order is locked in and being
              prepared.
            </p>
          )}

          {result ? (
            <div className="pc-mp-plans-label" style={{ marginTop: 24 }}>
              Order updated ✓{' '}
              {result.settlement === 'charged'
                ? `— £${result.delta.toFixed(2)} charged to your card.`
                : result.settlement === 'refunded'
                  ? `— £${Math.abs(result.delta).toFixed(2)} refunded to your card.`
                  : result.settlement === 'refund_pending'
                    ? `— your £${Math.abs(result.delta).toFixed(2)} refund is being processed by our team and will reach your card shortly.`
                    : '— no price change.'}{' '}
              New total £{result.newTotal.toFixed(2)}.
            </div>
          ) : (
            editable && (
              <>
                <div className="pc-edit-sticky-summary">
                  <span>
                    <strong>{mainMeals}</strong> meal{mainMeals === 1 ? '' : 's'} selected
                  </span>
                  <span>
                    New total £{newTotal.toFixed(2)}
                    {delta > 0.009
                      ? ` — £${delta.toFixed(2)} to charge`
                      : delta < -0.009
                        ? ` — £${Math.abs(delta).toFixed(2)} to refund`
                        : ''}
                  </span>
                </div>
                <div className="pc-mp-grid" style={{ marginTop: 24 }}>
                  {menu.map((item) => {
                    const unit = Math.round(item.price * (item.discount_exempt ? 1 : rate) * 100) / 100
                    const n = qty[item.name] || 0
                    return (
                      <div key={item.id} className="pc-meal-card">
                        <div className="pc-meal-img">
                          {item.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.image_url} alt={item.name} />
                          ) : (
                            <div className="pc-meal-img-placeholder">{item.name}</div>
                          )}
                        </div>
                        <div className="pc-meal-body">
                          <h3 className="pc-meal-name">{item.name}</h3>
                          {freeUnits[item.name] ? (
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#4b5a1f' }}>
                              1 free, thanks for staying with us
                            </div>
                          ) : null}
                          <div className="pc-meal-footer">
                            <span>£{unit.toFixed(2)}</span>
                            <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                              <button
                                type="button"
                                className="segment-pill"
                                onClick={() =>
                                  setQty((p) => ({
                                    ...p,
                                    [item.name]: Math.max(freeUnits[item.name] || 0, (p[item.name] || 0) - 1),
                                  }))
                                }
                              >
                                −
                              </button>
                              <strong>{n}</strong>
                              <button
                                type="button"
                                className="segment-pill"
                                onClick={() =>
                                  setQty((p) => ({ ...p, [item.name]: (p[item.name] || 0) + 1 }))
                                }
                              >
                                +
                              </button>
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className="pc-mp-plans-label" style={{ marginTop: 28 }}>
                  {totalMeals} items · new total £{newTotal.toFixed(2)}{' '}
                  {delta > 0.009
                    ? `— £${delta.toFixed(2)} will be charged to your card`
                    : delta < -0.009
                      ? `— £${Math.abs(delta).toFixed(2)} will be refunded to your card`
                      : '— no price change'}
                </div>
                {belowMinimum && (
                  <p className="error-text">
                    You can&rsquo;t order fewer than 4 meals &mdash; the minimum is 4. Please add meals to save
                    {order.status === 'auto_filled' && inGrace ? ', or cancel the order below.' : '.'}
                  </p>
                )}
                {!belowMinimum && oddMeals && (
                  <p className="error-text">
                    You have {mainMeals} meals. We only offer meals in even numbers (for example 6 or
                    8), so please add or remove one to save.
                  </p>
                )}
                {error && <p className="error-text">{error}</p>}
                <button
                  className="btn-primary"
                  style={{ marginTop: 14 }}
                  onClick={save}
                  disabled={saving || totalMeals === 0 || belowMinimum || oddMeals}
                >
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
                {order.status === 'auto_filled' && inGrace && (
                  <button
                    type="button"
                    className="pc-order-cancel-btn"
                    style={{ marginTop: 14, display: 'block' }}
                    onClick={cancelOrder}
                    disabled={saving}
                  >
                    Cancel this order &mdash; free until {new Date((cutoff?.getTime() || 0) + 30 * 60 * 1000).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: '2-digit', hour12: true }).replace(' ', '')}
                  </button>
                )}
              </>
            )
          )}
        </div>
      </div>
    </>
  )
}

export default function EditOrderPage() {
  return (
    <Suspense fallback={null}>
      <EditOrderInner />
    </Suspense>
  )
}
