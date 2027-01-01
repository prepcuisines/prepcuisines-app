'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import type { SecondDelivery } from '@/lib/second-delivery'

// The one place a customer agrees to a second weekly delivery. It spells out
// that they're subscribing to BOTH days, and needs a tick before it saves.
export default function SecondDayConfirm({
  offer,
  onClose,
  onAdded,
}: {
  offer: SecondDelivery
  onClose: () => void
  onAdded: () => void
}) {
  const [agreed, setAgreed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const add = async () => {
    setSaving(true)
    setError(null)
    const { error: saveError } = await createClient()
      .from('customer_profiles')
      .update({ deliveries_per_week: 2, second_delivery_day: offer.day })
      .eq('id', offer.userId)
    setSaving(false)
    if (saveError) setError("That didn't save. Please try again.")
    else onAdded()
  }

  return (
    <div className="pc-cancel-modal-overlay">
      <div className="pc-cancel-modal" role="dialog" aria-modal="true" aria-labelledby="pc-second-day-title" style={{ textAlign: 'left' }}>
        <h3 id="pc-second-day-title">Subscribe to both days?</h3>
        <p>You&apos;ll get two boxes every week:</p>
        <div className="pc-cancel-offer-card">
          <strong>Every {offer.mainDay}</strong>
          <p style={{ margin: 0 }}>Your current subscription. Nothing changes.</p>
        </div>
        <div className="pc-cancel-offer-card">
          <strong>Every {offer.day}</strong>
          <p style={{ margin: 0 }}>
            New. Starts {offer.day} {offer.startDate}.{offer.meals ? ` ${offer.meals} meals,` : ''} charged separately, plus £
            {offer.deliveryFee.toFixed(2)} delivery.
          </p>
        </div>
        <label style={{ display: 'flex', gap: 12, alignItems: 'flex-start', margin: '4px 0 18px', fontSize: 16, lineHeight: 1.45, color: 'var(--pc-green)', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            style={{ width: 22, height: 22, flexShrink: 0, accentColor: '#2d3510' }}
          />
          <span>I understand I&apos;m subscribing to both days and will be charged twice a week until I skip, stop or cancel.</span>
        </label>
        {error && <div className="pc-account-error">{error}</div>}
        <div className="pc-dashboard-actions">
          <button className="pc-checkout-btn primary" onClick={add} disabled={!agreed || saving}>
            {saving ? 'Saving…' : 'Yes, subscribe to both'}
          </button>
          <button className="pc-checkout-btn secondary" onClick={onClose} disabled={saving}>
            No, just {offer.mainDay}
          </button>
        </div>
      </div>
    </div>
  )
}
