'use client'

import { useEffect, useState } from 'react'
import { firstOrderPercent, isNewYearSale } from '@/lib/first-order-offer'

// Pages are cached, so one saved just before the sale starts or ends could show
// the old offer. `initialSale` is what the server rendered; the browser then
// checks the time itself and corrects it.
function useSale(initialSale: boolean) {
  const [sale, setSale] = useState(initialSale)
  useEffect(() => setSale(isNewYearSale()), [])
  return sale
}

export function FirstOrderPercent({ initialPercent }: { initialPercent: number }) {
  const [percent, setPercent] = useState(initialPercent)
  useEffect(() => setPercent(firstOrderPercent()), [])
  return <>{percent}%</>
}

// Offer strip at the top of the home page.
export function PromoStrip({ initialSale, initialPercent }: { initialSale: boolean; initialPercent: number }) {
  const sale = useSale(initialSale)
  return (
    <div className="pc-promo-strip">
      <div className="pc-promo-inner">
        <span className="pc-promo-tag">
          <span className="pc-dot" /> {sale ? 'New Year Sale' : 'New Customers'} <span className="pc-dot" />
        </span>
        <span className="pc-promo-text">
          <span className="pc-promo-clause">
            <strong>
              <FirstOrderPercent initialPercent={initialPercent} /> off
            </strong>{' '}
            your first order
          </span>
          <span className="pc-promo-sep">·</span>
          <span className="pc-promo-clause">Then <strong>20% off</strong> your next 5 orders!</span>
          {sale && (
            <>
              <span className="pc-promo-sep">·</span>
              <span className="pc-promo-clause">New customers only, ends 7 January, 8pm</span>
            </>
          )}
        </span>
      </div>
    </div>
  )
}
