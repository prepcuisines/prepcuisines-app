'use client'

import { useCallback, useEffect, useState } from 'react'

// "Out for delivery" email for Stoke-on-Trent customers. Pick the delivery
// date and the time window, check how many people it will reach, and send.
// Sending goes through /api/admin/send-delivery-update, which skips anyone
// who has already had this exact email.

const GREEN = '#2d3510'

function todayISO() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' })
}

// "14:00" -> "2pm", "16:30" -> "4:30pm"
function friendlyTime(t: string) {
  const [hh, mm] = t.split(':').map(Number)
  if (Number.isNaN(hh)) return ''
  const suffix = hh >= 12 ? 'pm' : 'am'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  return mm ? `${h12}:${String(mm).padStart(2, '0')}${suffix}` : `${h12}${suffix}`
}

function ukDate(iso: string) {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export default function StokeDeliveryUpdatePanel() {
  const [date, setDate] = useState(todayISO())
  const [start, setStart] = useState('14:00')
  const [end, setEnd] = useState('16:00')
  const [count, setCount] = useState<number | null>(null)
  const [dayLabel, setDayLabel] = useState('')
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null)
  const [open, setOpen] = useState(false)

  const loadCount = useCallback(async (d: string) => {
    if (!d) return
    setLoading(true)
    setMessage(null)
    try {
      const res = await fetch(`/api/admin/stoke-delivery-emails?date=${d}`)
      if (res.ok) {
        const data = await res.json()
        setCount((data.emails || []).length)
        setDayLabel(data.deliveryDay || '')
      } else {
        setCount(null)
        setDayLabel('')
        setMessage({ text: 'No delivery found for that date.', ok: false })
      }
    } catch {
      setCount(null)
      setMessage({ text: 'Could not load customers. Try again.', ok: false })
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    loadCount(date)
  }, [date, loadCount])

  const send = async () => {
    if (!count) return
    const startLabel = friendlyTime(start)
    const endLabel = friendlyTime(end)
    if (!startLabel || !endLabel) {
      setMessage({ text: 'Pick both times first.', ok: false })
      return
    }
    if (!confirm(`Send "out for delivery, ${startLabel} to ${endLabel}" to ${count} Stoke customer${count === 1 ? '' : 's'}? This is a real send.`)) return
    setSending(true)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/send-delivery-update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, startTime: startLabel, endTime: endLabel }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        const left = data.remainingAfterThisRun || 0
        setMessage({
          text: `Sent to ${data.sentThisRun} of ${data.totalEligible} Stoke customers.${left > 0 ? ` ${left} left, press send again.` : ''}`,
          ok: true,
        })
      } else {
        setMessage({ text: data.error || 'Send failed. Try again.', ok: false })
      }
    } catch {
      setMessage({ text: 'Send failed. Try again.', ok: false })
    }
    setSending(false)
  }

  const isToday = date === todayISO()

  return (
    <div className="pc-modal-section" style={{ marginTop: 12 }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="stoke-delivery-update-body"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          padding: 0,
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          textAlign: 'left',
          font: 'inherit',
        }}
      >
        <span className="field-label" style={{ margin: 0 }}>📨 Stoke delivery update</span>
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#666"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          style={{ transition: 'transform 0.3s ease', transform: open ? 'rotate(180deg)' : 'rotate(0deg)', flexShrink: 0 }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      <div
        id="stoke-delivery-update-body"
        style={{
          display: 'grid',
          gridTemplateRows: open ? '1fr' : '0fr',
          transition: 'grid-template-rows 0.3s ease',
        }}
      >
        <div style={{ overflow: 'hidden', minHeight: 0 }}>
          <div style={{ paddingTop: 10 }}>
      <p style={{ fontSize: 13, color: '#666', margin: '0 0 10px' }}>
        Tells Stoke customers their meals are out for delivery{isToday ? ' today' : dayLabel ? ` on ${dayLabel} ${ukDate(date)}` : ''}, with a time window.
      </p>
      <div className="pc-modal-inline-row" style={{ flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <input
          type="date"
          className="text-input"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Delivery date"
        />
        <span style={{ fontSize: 13, color: '#666' }}>between</span>
        <input type="time" className="text-input" value={start} onChange={(e) => setStart(e.target.value)} aria-label="Window starts" />
        <span style={{ fontSize: 13, color: '#666' }}>and</span>
        <input type="time" className="text-input" value={end} onChange={(e) => setEnd(e.target.value)} aria-label="Window ends" />
        <button
          onClick={send}
          disabled={sending || loading || !count}
          style={{
            padding: '10px 18px',
            fontSize: 14,
            fontWeight: 600,
            borderRadius: 8,
            border: 'none',
            background: sending || loading || !count ? '#bbb' : GREEN,
            color: '#fff',
            cursor: sending || loading || !count ? 'default' : 'pointer',
          }}
        >
          {sending ? 'Sending…' : loading ? 'Loading…' : count ? `Send to ${count} Stoke customer${count === 1 ? '' : 's'}` : 'No customers'}
        </button>
      </div>
      {message && (
        <p style={{ fontSize: 13, margin: '10px 0 0', color: message.ok ? GREEN : '#a33' }}>{message.text}</p>
      )}
          </div>
        </div>
      </div>
    </div>
  )
}
