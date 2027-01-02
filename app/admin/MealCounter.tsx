'use client'

import { useEffect, useState } from 'react'
import FlipNumber from './FlipNumber'

type Data = { date: string; today: string; days: string[]; years: string[]; total: number }

const label = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

// Live count of meals, breakfasts and desserts for one delivery day, a whole year, or everything since launch.
// Opens on the next delivery day and refreshes itself while the page is open.
export default function MealCounter() {
  const [choice, setChoice] = useState('') // '' = next delivery day
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    const load = async () => {
      if (document.hidden) return
      try {
        const res = await fetch(`/api/admin/meal-counter${choice ? `?date=${choice}` : ''}`, { cache: 'no-store' })
        if (!res.ok) throw new Error()
        const json = (await res.json()) as Data
        if (alive) {
          setData(json)
          setFailed(false)
        }
      } catch {
        if (alive) setFailed(true)
      }
    }
    load()
    const t = setInterval(load, 15000)
    document.addEventListener('visibilitychange', load)
    return () => {
      alive = false
      clearInterval(t)
      document.removeEventListener('visibilitychange', load)
    }
  }, [choice])

  const selected = choice || data?.date || ''
  // While a newly picked day is loading, the previous day's number is faded.
  const ready = !!data && data.date === selected
  const upcoming = data ? data.days.filter((d) => d >= data.today) : []
  const past = data ? data.days.filter((d) => d < data.today).reverse() : []

  return (
    <div style={{ background: '#fff', border: '1px solid #e5e5e5', borderRadius: 12, padding: 12, margin: '0 0 10px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>
          <span
            aria-hidden
            style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, marginRight: 7, background: failed ? '#b3261e' : '#1f7a3a' }}
          />
          Live meals
        </span>
        {/* The phone's own picker sits invisibly over a plain label, so it looks clean and still opens natively. */}
        <span className="pc-flip-pick">
          <span aria-hidden>{!selected ? 'Loading' : selected === 'total' ? 'All together' : selected.length === 4 ? selected : label(selected)}</span>
          <svg aria-hidden width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 1l4 4 4-4" />
          </svg>
          <select
            aria-label="Choose a delivery day, a year or the total"
            value={selected}
            onChange={(e) => setChoice(e.target.value)}
            disabled={!data}
          >
            {!data && <option value="">Loading…</option>}
            <optgroup label="Totals">
              <option value="total">All together</option>
              {data && [...data.years].reverse().map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </optgroup>
            <optgroup label="Coming up">
              {upcoming.map((d) => (
                <option key={d} value={d}>{label(d)}</option>
              ))}
            </optgroup>
            <optgroup label="Past deliveries">
              {past.map((d) => (
                <option key={d} value={d}>{label(d)}</option>
              ))}
            </optgroup>
          </select>
        </span>
      </div>
      <FlipNumber value={data?.total ?? 0} dim={!ready} />
      {failed && <div style={{ fontSize: 13, color: '#666', marginTop: 2 }}>Not updating right now, trying again</div>}
    </div>
  )
}
