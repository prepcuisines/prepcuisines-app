'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { getSecondDelivery, type SecondDelivery } from '@/lib/second-delivery'
import SecondDayConfirm from './SecondDayConfirm'

const DECLINED_KEY = 'pc-second-day-declined'

// Shown once, after an order is paid for. A no is remembered, and points them
// to where they can add a day later.
export default function SecondDayOffer() {
  const [offer, setOffer] = useState<SecondDelivery | null>(null)
  const [step, setStep] = useState<'offer' | 'confirm' | 'added' | 'declined'>('offer')

  useEffect(() => {
    try {
      if (localStorage.getItem(DECLINED_KEY)) return
    } catch {}
    getSecondDelivery(createClient())
      .then(setOffer)
      .catch(() => {})
  }, [])

  if (!offer) return null

  const decline = () => {
    try {
      localStorage.setItem(DECLINED_KEY, '1')
    } catch {}
    setStep('declined')
  }

  return (
    <>
      <div className="pc-checkout-card" style={{ marginTop: 32, color: 'var(--pc-green)' }}>
        {step === 'added' ? (
          <>
            <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 10 }}>You&apos;re subscribed to both days</h2>
            <p style={{ fontSize: 17, lineHeight: 1.5, marginBottom: 20 }}>
              Your first {offer.day} box comes on {offer.startDate}. Choose your meals before the cutoff, or we&apos;ll fill
              it from your favourites.
            </p>
            <a href="/menu" className="pc-checkout-btn primary" style={{ display: 'block', textDecoration: 'none' }}>
              Choose {offer.day} Meals
            </a>
          </>
        ) : step === 'declined' ? (
          <p style={{ fontSize: 17, lineHeight: 1.5, margin: 0 }}>
            No problem, you&apos;re just on {offer.mainDay}. You can add a {offer.day} delivery any time from{' '}
            <a href="/dashboard" style={{ color: 'inherit', fontWeight: 700, textDecoration: 'underline' }}>your account</a>.
          </p>
        ) : (
          <>
            <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 10 }}>Want a box on {offer.day}s too?</h2>
            <p style={{ fontSize: 17, lineHeight: 1.5, marginBottom: 20 }}>
              Add a second weekly subscription, so you get fresh meals every {offer.mainDay} and every {offer.day}. It&apos;s a
              separate box with its own charge.
            </p>
            <div className="pc-dashboard-actions">
              <button className="pc-checkout-btn primary" onClick={() => setStep('confirm')}>
                Add {offer.day}s
              </button>
              <button className="pc-checkout-btn secondary" onClick={decline}>
                No Thanks
              </button>
            </div>
          </>
        )}
      </div>
      {step === 'confirm' && <SecondDayConfirm offer={offer} onClose={decline} onAdded={() => setStep('added')} />}
    </>
  )
}
