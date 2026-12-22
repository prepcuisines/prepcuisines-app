'use client'

import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Header from '../../Header'
import { RQ_CSS } from '../rq-css'

const REASONS: { key: string; label: string; hint: string }[] = [
  { key: 'cancel', label: 'I want to cancel this order', hint: 'After the free cancellation time has passed' },
  { key: 'missing', label: 'Something was missing or wrong', hint: 'A meal missing, or not what you ordered' },
  { key: 'damaged', label: 'My food arrived damaged or warm', hint: 'Leaking, spoiled or not cold' },
  { key: 'late', label: "My delivery was late or didn't arrive", hint: 'Tell us what the tracking showed' },
  { key: 'other', label: 'Something else', hint: 'Anything we can help with' },
]

function ReportInner() {
  const params = useSearchParams()
  const orderId = params.get('order')
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!orderId) {
    return (
      <div className="pc-rq-card">
        <p>We couldn&apos;t tell which order this is for.</p>
        <a className="pc-rq-btn ghost" href="/order-history">Back to Order History</a>
      </div>
    )
  }

  const send = async () => {
    setError('')
    if (!reason) return setError('Choose what the problem is')
    if (message.trim().length < 3) return setError('Tell us a little about what happened')
    setBusy(true)
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, reason, message }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        if (res.status === 409 && json?.requestId) {
          window.location.href = `/order-history/request?id=${json.requestId}`
          return
        }
        setError(json?.error || 'Could not send your request. Please try again.')
        setBusy(false)
        return
      }
      let failedPhotos = 0
      for (const file of files.slice(0, 5)) {
        const form = new FormData()
        form.append('requestId', json.id)
        form.append('file', file)
        const up = await fetch('/api/requests/photos', { method: 'POST', body: form })
        if (!up.ok) failedPhotos++
      }
      window.location.href = `/order-history/request?id=${json.id}${failedPhotos ? '&photos=failed' : ''}`
    } catch {
      setError('Could not send your request. Please check your connection and try again.')
      setBusy(false)
    }
  }

  return (
    <div className="pc-rq-card">
      <h2 className="pc-rq-h">What went wrong?</h2>
      <div className="pc-rq-reasons" role="radiogroup" aria-label="What went wrong">
        {REASONS.map((r) => (
          <button
            key={r.key}
            type="button"
            role="radio"
            aria-checked={reason === r.key}
            className={`pc-rq-reason ${reason === r.key ? 'on' : ''}`}
            onClick={() => setReason(r.key)}
          >
            <strong>{r.label}</strong>
            <small>{r.hint}</small>
          </button>
        ))}
      </div>

      <label className="pc-rq-label" htmlFor="pc-rq-msg">Tell us what happened</label>
      <textarea
        id="pc-rq-msg"
        className="pc-rq-text"
        rows={5}
        maxLength={2000}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />

      <label className="pc-rq-label" htmlFor="pc-rq-photos">Photos (optional, up to 5)</label>
      <input
        id="pc-rq-photos"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic"
        multiple
        onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 5))}
      />
      {files.length > 0 && <p className="pc-rq-note">{files.length} photo{files.length === 1 ? '' : 's'} selected</p>}

      <p className="pc-rq-note">
        Every request is reviewed by our team and we reply within 48 hours. Refunds are never automatic, and our terms and
        conditions apply.
      </p>

      {error && <p className="pc-rq-error" role="alert">{error}</p>}

      <button className="pc-rq-btn" disabled={busy} onClick={send}>
        {busy ? 'Sending…' : 'Send request'}
      </button>
    </div>
  )
}

export default function ReportPage() {
  return (
    <>
      <Header />
      <div className="pc-account">
        <div className="pc-account-wrapper">
          <a href="/order-history" className="pc-back-link">← Back to Order History</a>
          <div className="pc-account-header">
            <h1 className="pc-mp-title">
              Problem with <em>this order</em>
            </h1>
          </div>
          <Suspense fallback={null}>
            <ReportInner />
          </Suspense>
        </div>
      </div>
      <style>{RQ_CSS}</style>
    </>
  )
}
