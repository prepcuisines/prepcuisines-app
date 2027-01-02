'use client'

import { useEffect, useState } from 'react'

const FAST = 110 // ms per card while it is still running through the numbers
const SLOW = 480 // the last card, and a normal live tick

// One flip-clock card. It always turns forwards, one number at a time, until it
// reaches its target.
function FlipDigit({ target }: { target: number }) {
  const [shown, setShown] = useState(0)
  const [next, setNext] = useState<number | null>(null)
  const ms = next === null || next === target ? SLOW : FAST

  useEffect(() => {
    if (next === null && shown === target) return
    const t = setTimeout(
      () => {
        if (next !== null) {
          setShown(next)
          setNext(null)
        } else if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          setShown(target)
        } else {
          setNext((shown + 1) % 10)
        }
      },
      next !== null ? ms : 0
    )
    return () => clearTimeout(t)
  }, [shown, next, target, ms])

  return (
    <span className="pc-flip-card">
      <span className="pc-flip-half pc-flip-top"><span>{next ?? shown}</span></span>
      <span className="pc-flip-half pc-flip-bottom"><span>{shown}</span></span>
      {next !== null && (
        <span key={next}>
          <span className="pc-flip-half pc-flip-top pc-flip-fold" style={{ animationDuration: `${ms / 2}ms` }}><span>{shown}</span></span>
          <span
            className="pc-flip-half pc-flip-bottom pc-flip-drop"
            style={{ animationDuration: `${ms / 2}ms`, animationDelay: `${ms / 2}ms` }}
          >
            <span>{next}</span>
          </span>
        </span>
      )}
    </span>
  )
}

// A whole number shown as flip-clock cards, e.g. 1,361.
export default function FlipNumber({ value, dim }: { value: number; dim?: boolean }) {
  const digits = String(Math.max(0, Math.round(value))).split('').map(Number)
  return (
    <div className="pc-flip" style={{ opacity: dim ? 0.35 : 1 }}>
      <span className="pc-flip-sr" aria-live="polite">{dim ? 'Counting' : value.toLocaleString('en-GB')}</span>
      <span className="pc-flip-row" aria-hidden>
        {digits.map((d, i) => {
          // Count places from the right so each card keeps its place when the number grows.
          const place = digits.length - 1 - i
          return (
            <span key={place} className="pc-flip-place">
              <FlipDigit target={d} />
              {place > 0 && place % 3 === 0 && <span className="pc-flip-comma">,</span>}
            </span>
          )
        })}
      </span>
    </div>
  )
}
