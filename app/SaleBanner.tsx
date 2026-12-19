'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { isNewYearSale, SALE_ENDS_AT, SALE_FIRST_ORDER_PERCENT } from '@/lib/first-order-offer'

// New Year Sale look, matching the flyers and ads: deep green, gold fireworks,
// a huge 50% and a live countdown. Nothing here shows outside the sale dates
// (see lib/first-order-offer.ts).

// One gold firework: alternating long and short rays with a dot on the end.
export function Firework({ className }: { className?: string }) {
  const rays = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2
    const long = i % 2 === 0
    const p = (r: number) => [(100 + Math.cos(a) * r).toFixed(1), (100 + Math.sin(a) * r).toFixed(1)]
    const [x1, y1] = p(long ? 24 : 34)
    const [x2, y2] = p(long ? 82 : 58)
    const [cx, cy] = p(long ? 93 : 67)
    return (
      <g key={i}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} />
        <circle cx={cx} cy={cy} r={long ? 2.6 : 1.8} />
      </g>
    )
  })
  return (
    <svg className={className} viewBox="0 0 200 200" aria-hidden="true">
      {rays}
    </svg>
  )
}

// Time left, or null until the browser has loaded (the server can't know it).
function useTimeLeft() {
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, new Date(SALE_ENDS_AT).getTime() - Date.now()))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [])
  return left
}

export function SaleCountdown() {
  const left = useTimeLeft()
  const s = left === null ? null : Math.floor(left / 1000)
  const parts: [number | null, string][] = [
    [s === null ? null : Math.floor(s / 86400), 'days'],
    [s === null ? null : Math.floor(s / 3600) % 24, 'hrs'],
    [s === null ? null : Math.floor(s / 60) % 60, 'min'],
    [s === null ? null : s % 60, 'sec'],
  ]
  return (
    <div className="pc-sale-count" role="timer" aria-label="Time left in the sale" aria-live="off">
      {parts.map(([n, label]) => (
        <span key={label}>
          <b>{n === null ? '--' : String(n).padStart(2, '0')}</b>
          {label}
        </span>
      ))}
    </div>
  )
}

// Big version, top of the home page.
export function SaleHero() {
  return (
    <section className="pc-sale">
      <Firework className="pc-sale-fw a" />
      <Firework className="pc-sale-fw b" />
      <Firework className="pc-sale-fw c" />
      <Firework className="pc-sale-fw d" />
      <div className="pc-sale-in">
        <div className="pc-sale-offer">
          <p className="pc-sale-eyebrow">New Year Sale</p>
          <h2 className="pc-sale-big">
            {SALE_FIRST_ORDER_PERCENT}%<span>off</span>
          </h2>
          <p className="pc-sale-line">Your first order. Our biggest sale ever.</p>
        </div>
        <div className="pc-sale-act">
          <p className="pc-sale-ends">Ends 7 January, 8pm</p>
          <SaleCountdown />
          <Link href="/menu" className="pc-sale-btn">
            Get {SALE_FIRST_ORDER_PERCENT}% off
          </Link>
          <p className="pc-sale-small">New customers, when you subscribe. Then 20% off your next 5 orders.</p>
        </div>
      </div>
    </section>
  )
}

// Slim version for the menu page, where the ads land.
export function SaleBar({ initialSale }: { initialSale: boolean }) {
  const [sale, setSale] = useState(initialSale)
  useEffect(() => setSale(isNewYearSale()), [])
  if (!sale) return null
  return (
    <div className="pc-sale-bar">
      <Firework className="pc-sale-fw a" />
      <Firework className="pc-sale-fw b" />
      <div className="pc-sale-bar-in">
        <p>
          <strong>{SALE_FIRST_ORDER_PERCENT}% off</strong> your first order
          <small><span>New customers, when you subscribe.</span> <span>Ends 7 January, 8pm.</span></small>
        </p>
        <SaleCountdown />
      </div>
    </div>
  )
}
