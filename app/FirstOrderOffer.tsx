'use client'

import { useEffect, useState } from 'react'
import { firstOrderPercent, isNewYearSale } from '@/lib/first-order-offer'
import { SaleHero } from './SaleBanner'

// Pages are cached, so one saved just before the sale starts or ends could show
// the old offer. The initial values are what the server rendered; the browser
// then checks the time itself and corrects them.
export function FirstOrderPercent({ initialPercent }: { initialPercent: number }) {
  const [percent, setPercent] = useState(initialPercent)
  useEffect(() => setPercent(firstOrderPercent()), [])
  return <>{percent}%</>
}

// Offer at the top of the home page: the usual gold strip, or the big New Year
// Sale banner while the sale is on.
export function PromoStrip({ initialSale }: { initialSale: boolean }) {
  const [sale, setSale] = useState(initialSale)
  useEffect(() => setSale(isNewYearSale()), [])
  if (sale) return <SaleHero />
  return (
    <div className="pc-promo-strip">
      <div className="pc-promo-inner">
        <span className="pc-promo-tag">
          <span className="pc-dot" /> New Customers <span className="pc-dot" />
        </span>
        <span className="pc-promo-text">
          <span className="pc-promo-clause"><strong>40% off</strong> your first order</span>
          <span className="pc-promo-sep">·</span>
          <span className="pc-promo-clause">Then <strong>20% off</strong> your next 5 orders!</span>
        </span>
      </div>
    </div>
  )
}
