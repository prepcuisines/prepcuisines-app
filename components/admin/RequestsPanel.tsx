'use client'

import { useCallback, useEffect, useState } from 'react'

type Row = {
  id: string
  request_number: number
  reason_label: string
  status: Status
  dispute_count: number
  created_at: string
  order_number: number | null
  customer_name: string | null
  total_amount: number | null
}
type Status = 'open' | 'approved' | 'declined' | 'disputed' | 'closed'
type Message = { id: string; sender: 'customer' | 'admin'; kind: string; body: string; created_at: string; edited_at: string | null }
type Item = { name?: string; qty?: number; price?: number }
type Detail = {
  request: { id: string; request_number: number; status: Status; dispute_count: number; message: string; refund_amount: number | null }
  reason_label: string
  photos: string[]
  order: { order_number: number | null; items: Item[] | null; total_amount: number | null; refunded_amount: number | null; delivery_day: string | null } | null
  customer: { name: string | null; email: string | null }
  grace_deadline_text: string | null
  grace_deadline: string | null
  stripe_url: string | null
  messages: Message[]
}

const LABEL: Record<Status, string> = {
  open: 'New',
  disputed: 'Disputed',
  declined: 'Declined',
  approved: 'Refund approved',
  closed: 'Closed',
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function RequestsPanel({ onCount }: { onCount?: (n: number) => void }) {
  const [rows, setRows] = useState<Row[]>([])
  const [loaded, setLoaded] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/requests', { cache: 'no-store' })
    const json = await res.json().catch(() => null)
    if (!res.ok) {
      setError(json?.error || 'Could not load requests')
    } else {
      setRows(json.requests)
      onCount?.(json.waiting)
      setError('')
    }
    setLoaded(true)
  }, [onCount])

  useEffect(() => {
    load()
  }, [load])

  if (openId) {
    return (
      <>
        <style>{CSS}</style>
        <RequestView
          id={openId}
          onBack={() => {
            setOpenId(null)
            load()
          }}
        />
      </>
    )
  }

  return (
    <div className="rq">
      <style>{CSS}</style>
      {error && <p className="rq-error">{error}</p>}
      {loaded && rows.length === 0 && !error && <p className="rq-empty">No requests yet.</p>}
      <ul className="rq-list">
        {rows.map((r) => (
          <li key={r.id}>
            <button className="rq-row" onClick={() => setOpenId(r.id)}>
              <span className={`rq-chip ${r.status}`}>{LABEL[r.status]}</span>
              <span className="rq-main">
                <strong>
                  {r.customer_name || 'Customer'} · #PC-{r.order_number ?? '?'}
                </strong>
                <small>
                  {r.reason_label} · {when(r.created_at)}
                  {r.dispute_count > 0 ? ' · disputed' : ''}
                </small>
              </span>
              <span className="rq-amount">{r.total_amount != null ? `£${Number(r.total_amount).toFixed(2)}` : ''}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function RequestView({ id, onBack }: { id: string; onBack: () => void }) {
  const [d, setD] = useState<Detail | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [text, setText] = useState('')
  const [refund, setRefund] = useState('')
  const [editing, setEditing] = useState<{ id: string; text: string; notify: boolean } | null>(null)
  const [mode, setMode] = useState<'' | 'decline' | 'approve'>('')

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/requests?id=${id}`, { cache: 'no-store' })
    const json = await res.json().catch(() => null)
    if (!res.ok) setError(json?.error || 'Could not load this request')
    else {
      setD(json)
      if (json.order?.total_amount != null && !refund) setRefund(Number(json.order.total_amount).toFixed(2))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true)
    setError('')
    const res = await fetch('/api/admin/requests', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, ...extra }),
    })
    const json = await res.json().catch(() => null)
    setBusy(false)
    if (!res.ok) {
      setError(json?.error || 'That did not save')
      return
    }
    if (action === 'edit') setEditing(null)
    else {
      setText('')
      setMode('')
    }
    load()
  }

  if (!d) {
    return (
      <div className="rq">
        <button className="rq-back" onClick={onBack}>
          ← All requests
        </button>
        {error ? <p className="rq-error">{error}</p> : <p className="rq-empty">Loading…</p>}
      </div>
    )
  }

  const waiting = d.request.status === 'open' || d.request.status === 'disputed'
  const items = (d.order?.items || []).filter((i) => i.name && i.name !== 'Delivery')

  return (
    <div className="rq">
      <button className="rq-back" onClick={onBack}>
        ← All requests
      </button>

      <div className="rq-head">
        <div>
          <h2>
            {d.customer.name || 'Customer'} · #PC-{d.order?.order_number ?? '?'}
          </h2>
          <p className="rq-sub">
            {d.reason_label}
            {d.customer.email ? ` · ${d.customer.email}` : ''}
          </p>
        </div>
        <span className={`rq-chip ${d.request.status}`}>{LABEL[d.request.status]}</span>
      </div>

      <div className="rq-card">
        <p className="rq-line">
          <span>Order total</span>
          <strong>{d.order?.total_amount != null ? `£${Number(d.order.total_amount).toFixed(2)}` : '-'}</strong>
        </p>
        {d.order?.refunded_amount ? (
          <p className="rq-line">
            <span>Already refunded</span>
            <strong>£{Number(d.order.refunded_amount).toFixed(2)}</strong>
          </p>
        ) : null}
        {d.grace_deadline_text && (
          <p className="rq-line">
            <span>Free cancel ended</span>
            <strong>{d.grace_deadline_text}</strong>
          </p>
        )}
        {items.length > 0 && (
          <p className="rq-items">{items.map((i) => `${i.qty ?? 1}× ${i.name}`).join(', ')}</p>
        )}
        {d.stripe_url && (
          <a className="rq-link" href={d.stripe_url} target="_blank" rel="noreferrer">
            Open payment in Stripe
          </a>
        )}
      </div>

      {d.photos.length > 0 && (
        <div className="rq-photos">
          {d.photos.map((u) => (
            <a key={u} href={u} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="Photo from the customer" />
            </a>
          ))}
        </div>
      )}

      <ul className="rq-thread">
        {d.messages.map((m) => (
          <li key={m.id} className={`rq-msg ${m.sender}`}>
            <small>
              {m.sender === 'customer' ? (m.kind === 'dispute' ? 'Customer (dispute)' : 'Customer') : 'You'} · {when(m.created_at)}
              {m.edited_at ? ` · Edited ${when(m.edited_at)}` : ''}
            </small>
            {editing?.id === m.id ? (
              <div className="rq-form">
                <textarea
                  rows={10}
                  aria-label="Edit your message"
                  value={editing.text}
                  onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                />
                <label className="rq-check">
                  <input
                    type="checkbox"
                    checked={editing.notify}
                    onChange={(e) => setEditing({ ...editing, notify: e.target.checked })}
                  />
                  Email the customer that there&apos;s an update
                </label>
                <div className="rq-actions">
                  <button
                    className="rq-btn dark"
                    disabled={busy || !editing.text.trim() || editing.text.trim() === m.body}
                    onClick={() => act('edit', { message_id: m.id, message: editing.text, notify: editing.notify })}
                  >
                    Save changes
                  </button>
                  <button className="rq-btn" disabled={busy} onClick={() => setEditing(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p>{m.body}</p>
                {m.sender === 'admin' && !editing && (
                  <button className="rq-edit" disabled={busy} onClick={() => setEditing({ id: m.id, text: m.body, notify: true })}>
                    Edit
                  </button>
                )}
              </>
            )}
          </li>
        ))}
      </ul>

      {error && <p className="rq-error">{error}</p>}

      {waiting && mode === '' && (
        <div className="rq-actions">
          {d.request.status === 'open' && d.grace_deadline && Date.now() > new Date(d.grace_deadline).getTime() && (
            <button className="rq-btn dark" disabled={busy} onClick={() => act('decline_grace')}>
              Decline: after the grace period
            </button>
          )}
          {d.request.dispute_count > 0 && (
            <button className="rq-btn dark" disabled={busy} onClick={() => act('decline')}>
              Decline again (final)
            </button>
          )}
          <button className="rq-btn" disabled={busy} onClick={() => setMode('approve')}>
            Approve refund
          </button>
          <button className="rq-btn" disabled={busy} onClick={() => setMode('decline')}>
            Decline with my own words
          </button>
        </div>
      )}

      {waiting && mode === 'approve' && (
        <div className="rq-form">
          <label>
            Refund amount (£)
            <input inputMode="decimal" value={refund} onChange={(e) => setRefund(e.target.value)} />
          </label>
          <p className="rq-note">This only tells the customer. Do the refund yourself in Stripe.</p>
          <div className="rq-actions">
            <button className="rq-btn dark" disabled={busy} onClick={() => act('approve', { refund_amount: refund })}>
              Approve and tell customer
            </button>
            <button className="rq-btn" onClick={() => setMode('')}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {waiting && mode === 'decline' && (
        <div className="rq-form">
          <label>
            Message to the customer
            <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <div className="rq-actions">
            <button className="rq-btn dark" disabled={busy || !text.trim()} onClick={() => act('decline', { message: text })}>
              Decline and send
            </button>
            <button className="rq-btn" onClick={() => setMode('')}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {waiting && mode === '' && (
        <div className="rq-form">
          <label>
            Reply without deciding
            <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <button className="rq-btn" disabled={busy || !text.trim()} onClick={() => act('reply', { message: text })}>
            Send reply
          </button>
        </div>
      )}

      {!waiting && d.request.status === 'declined' && (
        <div className="rq-actions">
          <button className="rq-btn" disabled={busy} onClick={() => setMode('approve')}>
            Change my mind: approve refund
          </button>
        </div>
      )}
      {!waiting && d.request.status === 'declined' && mode === 'approve' && (
        <div className="rq-form">
          <label>
            Refund amount (£)
            <input inputMode="decimal" value={refund} onChange={(e) => setRefund(e.target.value)} />
          </label>
          <div className="rq-actions">
            <button className="rq-btn dark" disabled={busy} onClick={() => act('approve', { refund_amount: refund })}>
              Approve and tell customer
            </button>
            <button className="rq-btn" onClick={() => setMode('')}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

const CSS = `
.rq { color: #202223; max-width: 720px; }
.rq *, .rq *::before { box-sizing: border-box; }
.rq button, .rq a { font: inherit; }
.rq-error { margin: 0 0 12px; padding: 10px 12px; border-radius: 8px; background: #fdecea; color: #8f1d1d; font-size: 14px; }
.rq-empty { color: #55595d; font-size: 15px; }
.rq-list { list-style: none; margin: 0; padding: 0; }
.rq-row { width: 100%; display: flex; align-items: center; gap: 12px; margin-bottom: 8px; padding: 10px 12px; border: 1px solid #ebedef; border-radius: 12px; background: #fff; text-align: left; cursor: pointer; }
.rq-main { flex: 1; min-width: 0; display: grid; gap: 2px; }
.rq-main strong { font-size: 16px; }
.rq-main small { font-size: 13px; color: #55595d; }
.rq-amount { font-size: 15px; font-weight: 600; }
.rq-chip { flex: none; padding: 5px 11px; border-radius: 999px; font-size: 12px; font-weight: 700; white-space: nowrap; }
.rq-chip.open, .rq-chip.disputed { background: #fdf0cd; color: #5e4400; }
.rq-chip.approved { background: #d8f0e3; color: #14553c; }
.rq-chip.declined, .rq-chip.closed { background: #e8ebee; color: #2b3036; }
.rq-back { min-height: 44px; margin-bottom: 8px; padding: 0; border: 0; background: none; font-size: 15px; color: #55595d; cursor: pointer; }
.rq-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 14px; }
.rq-head h2 { margin: 0 0 2px; font-size: 20px; }
.rq-sub { margin: 0; font-size: 14px; color: #55595d; overflow-wrap: anywhere; }
.rq-card { margin-bottom: 14px; padding: 14px; border: 1px solid #ebedef; border-radius: 12px; background: #fff; }
.rq-line { display: flex; justify-content: space-between; gap: 12px; margin: 0 0 6px; font-size: 15px; }
.rq-items { margin: 8px 0; font-size: 14px; color: #55595d; }
.rq-link { display: inline-block; margin-top: 4px; font-size: 15px; font-weight: 600; color: #1a2e1a; }
.rq-photos { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.rq-photos img { width: 96px; height: 96px; object-fit: cover; border-radius: 10px; border: 1px solid #ebedef; }
.rq-thread { list-style: none; margin: 0 0 14px; padding: 0; display: grid; gap: 8px; }
.rq-msg { padding: 10px 12px; border-radius: 12px; background: #f1f2f3; }
.rq-msg.admin { background: #e6efe0; }
.rq-msg small { display: block; margin-bottom: 4px; font-size: 12px; color: #55595d; }
.rq-msg p { margin: 0; font-size: 15px; line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere; }
.rq-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.rq-btn { min-height: 44px; padding: 0 18px; border: 1px solid #c4c8cc; border-radius: 10px; background: #fff; font-size: 15px; font-weight: 600; cursor: pointer; }
.rq-btn.dark { border-color: #1a2e1a; background: #1a2e1a; color: #fff; }
.rq-btn:disabled { opacity: 0.4; cursor: default; }
.rq-form { display: grid; gap: 10px; margin-bottom: 14px; }
.rq-form label { display: grid; gap: 6px; font-size: 14px; font-weight: 600; }
.rq-form input, .rq-form textarea { width: 100%; padding: 11px 12px; border: 1px solid #c4c8cc; border-radius: 9px; font-size: 16px; font-weight: 400; font-family: inherit; }
.rq-form .rq-check { display: flex; align-items: center; gap: 10px; font-weight: 400; }
.rq-form .rq-check input { width: 20px; height: 20px; flex: none; }
.rq-edit { min-height: 44px; padding: 0 12px 0 0; border: 0; background: none; font-size: 14px; font-weight: 600; color: #1a2e1a; text-decoration: underline; cursor: pointer; }
.rq-note { margin: 0; font-size: 13px; color: #55595d; }
`
