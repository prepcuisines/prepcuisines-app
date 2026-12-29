'use client'

import { useState } from 'react'

export default function ResendConfirmationsPage() {
  const [since, setSince] = useState('2026-12-27T23:42')
  const [preview, setPreview] = useState<any>(null)
  const [result, setResult] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const call = async (send: boolean) => {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/admin/resend-confirmations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ since: since + ':00Z', send }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      if (send) setResult(data)
      else {
        setPreview(data)
        setResult(null)
      }
    } catch (e: any) {
      setError(e.message || 'Failed')
    }
    setBusy(false)
  }

  return (
    <div style={{ maxWidth: 640, margin: '40px auto', padding: 20, fontFamily: 'Helvetica, Arial, sans-serif' }}>
      <h1 style={{ fontSize: 22 }}>Resend order confirmations</h1>
      <p style={{ color: '#555' }}>Sends the confirmation email again, through Resend, for every order placed since the time below (UTC). Cancelled, skipped and on-hold orders are left out.</p>
      <input type="datetime-local" value={since} onChange={(e) => setSince(e.target.value)} style={{ padding: 8, fontSize: 15 }} />
      <div style={{ marginTop: 14, display: 'flex', gap: 10 }}>
        <button disabled={busy} onClick={() => call(false)} style={{ padding: '10px 18px', fontSize: 15 }}>
          1. Show who would get it
        </button>
        <button
          disabled={busy || !preview || preview.count === 0}
          onClick={() => {
            if (confirm(`Send ${preview.count} confirmation emails now?`)) call(true)
          }}
          style={{ padding: '10px 18px', fontSize: 15, background: '#1a2e1a', color: '#fff', border: 0, borderRadius: 6 }}
        >
          2. Send {preview ? preview.count : ''} emails
        </button>
      </div>
      {busy && <p>Working, keep this page open…</p>}
      {error && <p style={{ color: '#a33' }}>{error}</p>}
      {preview && !result && (
        <div style={{ marginTop: 18 }}>
          <strong>{preview.count} orders</strong>
          {preview.missingEmail > 0 && <span style={{ color: '#a33' }}> ({preview.missingEmail} have no email)</span>}
          <ul style={{ fontSize: 14, color: '#444' }}>
            {preview.orders.map((o: any, i: number) => (
              <li key={i}>#{o.orderNumber} {o.name} — {o.email || 'no email'}</li>
            ))}
          </ul>
        </div>
      )}
      {result && (
        <div style={{ marginTop: 18 }}>
          <strong>Sent {result.sent}.</strong>
          {result.failed.length > 0 && <p style={{ color: '#a33' }}>Not sent: {result.failed.map((f: any) => `#${f.orderNumber} ${f.email}`).join(', ')}</p>}
        </div>
      )}
    </div>
  )
}
