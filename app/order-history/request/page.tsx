'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Header from '../../Header'
import { RQ_CSS } from '../rq-css'

type Message = { id: string; sender: 'customer' | 'admin'; kind: string; body: string; created_at: string; edited_at: string | null }
type Detail = {
  request: { id: string; request_number: number; reason: string; status: 'open' | 'approved' | 'declined' | 'disputed' | 'closed'; dispute_count: number; refund_amount: number | null }
  photos: string[]
  order: { order_number: number | null; total_amount: number | null } | null
  messages: Message[]
}

const STATUS: Record<string, string> = {
  open: 'Received',
  disputed: 'Dispute under review',
  declined: 'Declined',
  approved: 'Refund approved',
  closed: 'Closed',
}
const REASON: Record<string, string> = {
  cancel: 'Cancel this order',
  missing: 'Something was missing or wrong',
  damaged: 'Food arrived damaged or warm',
  late: "Delivery was late or didn't arrive",
  other: 'Something else',
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function RequestInner() {
  const params = useSearchParams()
  const id = params.get('id')
  const photosFailed = params.get('photos') === 'failed'
  const [d, setD] = useState<Detail | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [disputing, setDisputing] = useState(false)

  const load = useCallback(async () => {
    if (!id) return setLoading(false)
    const res = await fetch(`/api/requests?id=${id}`, { cache: 'no-store' })
    const json = await res.json().catch(() => null)
    if (!res.ok) setError(json?.error || 'Could not load this request')
    else setD(json)
    setLoading(false)
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const send = async (action: 'message' | 'dispute') => {
    setBusy(true)
    setError('')
    const res = await fetch('/api/requests', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, message: text }),
    })
    const json = await res.json().catch(() => null)
    setBusy(false)
    if (!res.ok) return setError(json?.error || 'That did not send. Please try again.')
    setText('')
    setDisputing(false)
    load()
  }

  if (loading) return <p className="pc-rq-note">Loading…</p>
  if (!d) {
    return (
      <div className="pc-rq-card">
        <p>{error || 'Request not found.'}</p>
        <a className="pc-rq-btn ghost" href="/order-history">Back to Order History</a>
      </div>
    )
  }

  const st = d.request.status
  const waiting = st === 'open' || st === 'disputed'
  const canDispute = st === 'declined' && d.request.dispute_count < 1

  return (
    <div className="pc-rq-card">
      <p style={{ margin: 0 }}>
        <span className={`pc-rq-status ${st}`}>{STATUS[st]}</span>
      </p>
      <h2 className="pc-rq-h" style={{ marginTop: 12 }}>
        Request #{d.request.request_number}
        {d.order?.order_number != null ? ` · #PC-${d.order.order_number}` : ''}
      </h2>
      <p className="pc-rq-note" style={{ marginTop: 0 }}>{REASON[d.request.reason] || d.request.reason}</p>

      {st === 'open' && <p className="pc-rq-note">We&apos;ve got your request. Our team will reply within 48 hours.</p>}
      {st === 'disputed' && <p className="pc-rq-note">We&apos;re looking at this again. Our team will reply within 48 hours.</p>}
      {st === 'approved' && d.request.refund_amount != null && (
        <p className="pc-rq-note">
          A refund of £{Number(d.request.refund_amount).toFixed(2)} is on its way to your card. It can take 5 to 10 working days to show.
        </p>
      )}
      {photosFailed && <p className="pc-rq-note">Some photos didn&apos;t upload. You can reply below to tell us, or contact us by email.</p>}

      {d.photos.length > 0 && (
        <div className="pc-rq-photos">
          {d.photos.map((u) => (
            <a key={u} href={u} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="Your photo" />
            </a>
          ))}
        </div>
      )}

      <ul className="pc-rq-thread">
        {d.messages.map((m) => (
          <li key={m.id} className={`pc-rq-msg ${m.sender}`}>
            <small>{m.sender === 'customer' ? 'You' : 'prepcuisines'} · {when(m.created_at)}{m.edited_at ? ` · Edited ${when(m.edited_at)}` : ''}</small>
            <p>{m.body}</p>
          </li>
        ))}
      </ul>

      {error && <p className="pc-rq-error" role="alert">{error}</p>}

      {waiting && (
        <>
          <label className="pc-rq-label" htmlFor="pc-rq-reply" style={{ marginTop: 18 }}>Add a message</label>
          <textarea id="pc-rq-reply" className="pc-rq-text" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="pc-rq-btn" style={{ marginTop: 0 }} disabled={busy || !text.trim()} onClick={() => send('message')}>
            Send message
          </button>
        </>
      )}

      {canDispute && !disputing && (
        <button className="pc-rq-btn" onClick={() => setDisputing(true)}>
          Dispute this decision
        </button>
      )}
      {canDispute && disputing && (
        <>
          <label className="pc-rq-label" htmlFor="pc-rq-dispute" style={{ marginTop: 18 }}>
            Why do you think this should be looked at again?
          </label>
          <textarea id="pc-rq-dispute" className="pc-rq-text" rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
          <p className="pc-rq-note" style={{ marginTop: 0 }}>You can dispute a decision once. After our review, the answer is final.</p>
          <button className="pc-rq-btn" disabled={busy || !text.trim()} onClick={() => send('dispute')}>
            Send dispute
          </button>
        </>
      )}
    </div>
  )
}

export default function RequestPage() {
  return (
    <>
      <Header />
      <div className="pc-account">
        <div className="pc-account-wrapper">
          <a href="/order-history" className="pc-back-link">← Back to Order History</a>
          <div className="pc-account-header">
            <h1 className="pc-mp-title">
              Your <em>request</em>
            </h1>
          </div>
          <Suspense fallback={null}>
            <RequestInner />
          </Suspense>
        </div>
      </div>
      <style>{RQ_CSS}</style>
    </>
  )
}
