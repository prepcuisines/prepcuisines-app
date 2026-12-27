'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import Header from '../Header'

type OrderItem = {
  name: string
  price: number
  qty: number
  reward?: string
  catchup?: boolean
  was?: number
}

type Order = {
  id: string
  status: string
  items: OrderItem[]
  total_amount: number | null
  delivery_day: string | null
  created_at: string
  order_number?: number | null
  menu_windows: { week_start_date: string; cutoff_datetime: string | null } | null
  fulfilled?: boolean
  cancelled?: boolean
  delivery_instructions: string | null
}

type RequestRow = {
  id: string
  request_number: number
  order_id: string
  order_number: number | null
  reason: string
  status: 'open' | 'approved' | 'declined' | 'disputed' | 'closed'
  created_at: string
}

const requestStatusLabels: Record<string, string> = {
  open: 'Received',
  disputed: 'Dispute under review',
  declined: 'Declined',
  approved: 'Refund approved',
  closed: 'Closed',
}

const requestReasonLabels: Record<string, string> = {
  cancel: 'Cancel this order',
  missing: 'Missing or wrong item',
  damaged: 'Damaged or warm',
  late: 'Late or not delivered',
  other: 'Something else',
}

const statusLabels: Record<string, string> = {
  manually_ordered: 'Placed by you',
  auto_filled: 'Auto-filled',
  skipped: 'Skipped',
  signup_order: 'First order — sign up',
}

export default function OrderHistoryPage() {
  const [loading, setLoading] = useState(true)
  const [loggedIn, setLoggedIn] = useState(false)
  const [orders, setOrders] = useState<Order[]>([])
  const [requests, setRequests] = useState<RequestRow[]>([])

  useEffect(() => {
    const supabase = createClient()

    const load = async () => {
      const { data } = await supabase.auth.getUser()
      if (!data.user) {
        setLoading(false)
        return
      }
      setLoggedIn(true)

      const { data: rows } = await supabase
        .from('customer_window_orders')
        .select('id, order_number, status, items, total_amount, delivery_day, created_at, delivery_instructions, fulfilled, cancelled, menu_windows(week_start_date, cutoff_datetime)')
        .eq('customer_id', data.user.id)
        .order('created_at', { ascending: false })

   const normalized = (rows || []).map((row: any) => ({
     ...row,
     menu_windows: Array.isArray(row.menu_windows)
       ? row.menu_windows[0] ?? null
       : row.menu_windows ?? null,
   }))

   setOrders(normalized)
   setLoading(false)

   try {
     const res = await fetch('/api/requests', { cache: 'no-store' })
     if (res.ok) setRequests((await res.json()).requests || [])
   } catch {
     // requests are optional; the order list still works without them
   }
    }

    load()
  }, [])

  if (loading) {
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
  }

  if (!loggedIn) {
    return (
      <>
        <Header />
        <div className="pc-account">
          <div className="pc-account-wrapper">
            <p className="pc-mp-subtitle">Please log in to view your order history.</p>
          </div>
        </div>
      </>
    )
  }

  // 30 minutes after the delivery's real cutoff (same rule as the server).
  const cancelDeadline = (o: Order) => {
    const cutoff = o.menu_windows?.cutoff_datetime
    return cutoff
      ? new Date(cutoff).getTime() + 30 * 60 * 1000
      : new Date(o.created_at).getTime() + 3 * 60 * 60 * 1000
  }

  const canCancelAutofill = (o: Order) =>
    o.status === 'auto_filled' && !o.cancelled && !o.fulfilled && Date.now() < cancelDeadline(o)

  const cancelAutofill = async (o: Order) => {
    if (!window.confirm('Cancel this order? Your card will be refunded and nothing will be delivered this week.'))
      return
    try {
      const res = await fetch('/api/cancel-autofill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: o.id }),
      })
      const data = await res.json()
      if (!res.ok) {
        window.alert(data.error || 'Could not cancel — please try again.')
        return
      }
      setOrders((prev) =>
        prev.map((x) => (x.id === o.id ? { ...x, cancelled: true, status: 'cancelled' } : x))
      )
    } catch {
      window.alert('Network error — please try again.')
    }
  }

  return (
    <>
      <Header />
      <div className="pc-account">
        <div className="pc-account-wrapper">
          <a href="/dashboard" className="pc-back-link">← Back to Account</a>
          <div className="pc-account-header">
            <div className="pc-mp-eyebrow">Your Subscription</div>
            <h1 className="pc-mp-title">
              Order <em>History</em>
            </h1>
            <p className="pc-mp-subtitle">Every order placed on your account, most recent first.</p>
          </div>

          {requests.length > 0 && (
            <div className="pc-requests">
              <h2 className="pc-requests-title">Your requests ({requests.length})</h2>
              {requests.map((r) => (
                <a key={r.id} className="pc-request-row" href={`/order-history/request?id=${r.id}`}>
                  <span>
                    <strong>
                      Request #{r.request_number}
                      {r.order_number != null ? ` · #PC-${r.order_number}` : ''}
                    </strong>
                    <small>{requestReasonLabels[r.reason] || r.reason}</small>
                  </span>
                  <span className={`pc-request-chip ${r.status}`}>{requestStatusLabels[r.status] || r.status}</span>
                </a>
              ))}
            </div>
          )}

          {orders.length === 0 ? (
            <p className="pc-mp-subtitle" style={{ textAlign: 'center', marginTop: 40 }}>
              No orders yet — nothing here until your first delivery is placed.
            </p>
          ) : (
            <div className="pc-order-history-list">
              {orders.map((order) => (
                <div key={order.id} className="pc-order-history-card">
                  <div className="pc-order-history-top">
                    <div>
                      <div className="pc-order-history-date">
                        {order.order_number != null && (
                          <span className="pc-order-number">#PC-{order.order_number} · </span>
                        )}
                        {order.menu_windows?.week_start_date
                          ? new Date(order.menu_windows.week_start_date).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })
                          : new Date(order.created_at).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })}
                        {order.delivery_day ? ` (${order.delivery_day})` : ''}
                      </div>
                      {!order.fulfilled &&
                        !order.cancelled &&
                        ((order.menu_windows?.cutoff_datetime &&
                          new Date(order.menu_windows.cutoff_datetime).getTime() > Date.now()) ||
                          canCancelAutofill(order)) && (
                          <a className="pc-order-edit-link" href={`/edit-order?id=${order.id}`}>
                            Edit order →
                          </a>
                        )}
                      <div
                        className={`pc-order-history-status ${order.cancelled ? 'cancelled' : order.status}`}
                      >
                        {order.cancelled
                          ? 'Cancelled — refunded'
                          : statusLabels[order.status] || order.status}
                      </div>
                      {canCancelAutofill(order) && (
                        <button
                          className="pc-order-cancel-btn"
                          onClick={() => cancelAutofill(order)}
                        >
                          Cancel this order — free until {new Date(cancelDeadline(order)).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: '2-digit', hour12: true }).replace(' ', '')}
                        </button>
                      )}
                      {(() => {
                        const existing = requests.find((r) => r.order_id === order.id)
                        if (existing) {
                          return (
                            <a className="pc-order-problem-link" href={`/order-history/request?id=${existing.id}`}>
                              View request #{existing.request_number} →
                            </a>
                          )
                        }
                        if (order.cancelled || order.status === 'skipped' || Date.now() <= cancelDeadline(order)) return null
                        return (
                          <a className="pc-order-problem-link" href={`/order-history/report?order=${order.id}`}>
                            Problem with this order? →
                          </a>
                        )
                      })()}
                    </div>
                    <div className="pc-order-history-total-wrap">
                      <div className="pc-order-history-total-label">Total Charged</div>
                      <div className="pc-order-history-total">
                        {order.total_amount !== null ? `£${order.total_amount.toFixed(2)}` : 'Not recorded'}
                      </div>
                    </div>
                  </div>

                  {order.items?.some((i) => i.reward) && (
                    <div
                      style={{
                        background: '#2d3510',
                        color: '#fff',
                        borderRadius: 12,
                        padding: '12px 14px',
                        fontSize: 15,
                        lineHeight: 1.45,
                        margin: '12px 0 4px',
                      }}
                    >
                      {order.items.some((i) => i.catchup)
                        ? order.items.some((i) => i.catchup && i.reward === 'dessert')
                          ? 'Free dessert and free delivery on this box. A thank you for staying with us.'
                          : 'Free delivery on this box. A thank you for staying with us.'
                        : order.items.some((i) => i.reward === 'dessert')
                        ? 'This was your 4th box, with a free dessert on us. Thank you for staying with us.'
                        : 'This was your 8th box, with free delivery. Thank you for staying with us.'}
                    </div>
                  )}
                  {order.items && order.items.length > 0 && (
                    <div className="pc-order-history-items">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="pc-order-history-item">
                          <span>
                            {item.name} {item.qty > 1 ? `× ${item.qty}` : ''}
                            {item.reward && (
                              <span
                                style={{
                                  marginLeft: 8,
                                  background: '#f1e6bd',
                                  color: '#5e4a0a',
                                  borderRadius: 100,
                                  padding: '2px 10px',
                                  fontSize: 13,
                                  fontWeight: 700,
                                }}
                              >
                                {item.catchup ? 'Free' : item.reward === 'dessert' ? 'Free, 4th box' : 'Free, 8th box'}
                              </span>
                            )}
                          </span>
                          <span>
                            {item.reward === 'free_delivery' && item.was ? (
                              <s style={{ marginRight: 8, opacity: 0.7 }}>£{Number(item.was).toFixed(2)}</s>
                            ) : null}
                            £{(item.price * item.qty).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {order.delivery_instructions && (
                    <div className="pc-order-history-instructions">
                      <strong>Delivery note:</strong> {order.delivery_instructions}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
