'use client'

import { useCallback, useEffect, useState } from 'react'

type Status = 'new' | 'emailed' | 'talking' | 'customer' | 'no'
type Gym = {
  id: string
  name: string
  area: string
  contact_name: string | null
  phone: string | null
  email: string | null
  status: Status
  notes: string | null
  email_sent_on: string | null
  follow_up_on: string | null
}

const STATUSES: { key: Status; label: string; mark: string }[] = [
  { key: 'customer', label: 'Customer', mark: '✓' },
  { key: 'talking', label: 'In conversation', mark: '…' },
  { key: 'emailed', label: 'Emailed, no reply', mark: '·' },
  { key: 'no', label: 'Not interested', mark: '✗' },
  { key: 'new', label: 'Not contacted yet', mark: '○' },
]
const ORDER: Record<Status, number> = { customer: 0, talking: 1, new: 2, emailed: 3, no: 4 }
const AREAS = ['Stoke-on-Trent', 'Derby', 'Nottingham', 'Manchester', 'Birmingham & West Midlands']
// After Christmas, and a week on if they're emailed later than that.
const followUpFor = (today: string) => {
  const week = addDays(today, 7)
  return week < '2027-01-05' ? '2027-01-05' : week
}

// Dates are plain YYYY-MM-DD strings so the browser's time zone can't shift a day.
const ukDate = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(d)
const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const show = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })

export default function GymTracker() {
  const [gyms, setGyms] = useState<Gym[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [newName, setNewName] = useState('')
  const [newArea, setNewArea] = useState(AREAS[0])
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Gym | null>(null)
  const today = ukDate(new Date())

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/gyms', { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setGyms(data.gyms)
      setError('')
    } catch {
      setError("The gyms didn't load. Check your internet and refresh the page.")
    }
    setLoaded(true)
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const send = async (method: string, body?: object, query = '') => {
    const res = await fetch(`/api/admin/gyms${query}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || 'Not saved')
    return data
  }

  const addGym = async () => {
    if (!newName.trim() || adding) return
    setAdding(true)
    try {
      const { gym } = await send('POST', { name: newName, area: newArea, status: 'new' })
      setGyms((prev) => [...prev, gym])
      setNewName('')
      setEditing(gym)
      setError('')
    } catch {
      setError("That gym didn't save. Please try again.")
    }
    setAdding(false)
  }

  const change = async (gym: Gym, fields: Partial<Gym>) => {
    setGyms((prev) => prev.map((g) => (g.id === gym.id ? { ...g, ...fields } : g)))
    try {
      await send('PATCH', { id: gym.id, ...fields })
      setError('')
    } catch {
      setGyms((prev) => prev.map((g) => (g.id === gym.id ? gym : g)))
      setError("That change didn't save. Please try again.")
    }
  }

  const remove = async (gym: Gym) => {
    setEditing(null)
    setGyms((prev) => prev.filter((g) => g.id !== gym.id))
    try {
      await send('DELETE', undefined, `?id=${gym.id}`)
      setError('')
    } catch {
      setGyms((prev) => [...prev, gym])
      setError("That gym didn't delete. Please try again.")
    }
  }

  const sorted = [...gyms].sort(
    (a, b) =>
      ORDER[a.status] - ORDER[b.status] ||
      (a.follow_up_on || '9999').localeCompare(b.follow_up_on || '9999') ||
      a.name.localeCompare(b.name)
  )
  const areas = [...AREAS, ...Array.from(new Set(gyms.map((g) => g.area))).filter((a) => !AREAS.includes(a))]
  const waiting = (g: Gym) => g.status === 'emailed' || g.status === 'talking'
  const count = (s: Status) => gyms.filter((g) => g.status === s).length

  return (
    <div className="gym">
      <style>{CSS}</style>
      <div className="gym-key">
        {STATUSES.map((s) => (
          <span key={s.key} className={`gym-badge ${s.key}`}>
            {s.mark} {s.label}: {count(s.key)}
          </span>
        ))}
      </div>

      {error && <p className="gym-error">{error}</p>}

      <form
        className="gym-add"
        onSubmit={(e) => {
          e.preventDefault()
          addGym()
        }}
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Add a gym"
          aria-label="Add a gym"
          maxLength={200}
        />
        <select value={newArea} onChange={(e) => setNewArea(e.target.value)} aria-label="Area">
          {areas.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <button type="submit" disabled={!newName.trim() || adding}>
          {adding ? 'Adding…' : 'Add gym'}
        </button>
      </form>

      {loaded && sorted.length === 0 && <p className="gym-empty">No gyms yet. Add the first one above.</p>}

      {areas.map((area) => {
        const rows = sorted.filter((g) => g.area === area)
        if (rows.length === 0) return null
        return (
          <section key={area} className="gym-area">
            <h3>
              {area} <span>{rows.length}</span>
            </h3>
      <ul className="gym-list">
          {rows.map((g) =>
          editing?.id === g.id ? (
            <li key={g.id} className="gym-edit">
              <label>
                Gym
                <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </label>
              <label>
                Area
                <select value={editing.area} onChange={(e) => setEditing({ ...editing, area: e.target.value })}>
                  {areas.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Who to ask for
                <input
                  value={editing.contact_name || ''}
                  onChange={(e) => setEditing({ ...editing, contact_name: e.target.value })}
                />
              </label>
              <label>
                Phone
                <input
                  type="tel"
                  value={editing.phone || ''}
                  onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  value={editing.email || ''}
                  onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                />
              </label>
              <label className="gym-check">
                <input
                  type="checkbox"
                  checked={!!editing.email_sent_on}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      email_sent_on: e.target.checked ? editing.email_sent_on || today : null,
                      status: e.target.checked && editing.status === 'new' ? 'emailed' : editing.status,
                      follow_up_on: e.target.checked && !editing.follow_up_on ? followUpFor(today) : editing.follow_up_on,
                    })
                  }
                />
                Email sent
              </label>
              {editing.email_sent_on && (
                <label>
                  Sent on
                  <input
                    type="date"
                    value={editing.email_sent_on}
                    onChange={(e) => setEditing({ ...editing, email_sent_on: e.target.value || null })}
                  />
                </label>
              )}
              <label>
                Ring or follow up on
                <input
                  type="date"
                  value={editing.follow_up_on || ''}
                  onChange={(e) => setEditing({ ...editing, follow_up_on: e.target.value || null })}
                />
              </label>
              <div className="gym-status" role="group" aria-label="Status">
                {STATUSES.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    className={`gym-pick ${s.key} ${editing.status === s.key ? 'on' : ''}`}
                    aria-pressed={editing.status === s.key}
                    onClick={() => setEditing({ ...editing, status: s.key })}
                  >
                    {s.mark} {s.label}
                  </button>
                ))}
              </div>
              <label>
                Notes
                <textarea
                  rows={6}
                  value={editing.notes || ''}
                  onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                  placeholder="What they said, when to ring back, how many members"
                />
              </label>
              <div className="gym-actions">
                <button
                  type="button"
                  className="gym-save"
                  disabled={!editing.name.trim()}
                  onClick={() => {
                    const { name, area, contact_name, phone, email, status, notes, email_sent_on, follow_up_on } = editing
                    setEditing(null)
                    change(g, { name: name.trim(), area, contact_name, phone, email, status, notes, email_sent_on, follow_up_on })
                  }}
                >
                  Save
                </button>
                <button type="button" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button type="button" className="gym-delete" onClick={() => remove(g)}>
                  Delete
                </button>
              </div>
            </li>
          ) : (
            <li key={g.id} className="gym-row">
              <button
                type="button"
                className={`gym-mark ${g.status}`}
                aria-label={`${g.name}: ${STATUSES.find((s) => s.key === g.status)?.label}. Tap to change.`}
                onClick={() => {
                  const next = STATUSES[(STATUSES.findIndex((s) => s.key === g.status) + 1) % STATUSES.length].key
                  change(g, { status: next })
                }}
              >
                {STATUSES.find((s) => s.key === g.status)?.mark}
              </button>
              <button type="button" className="gym-body" onClick={() => setEditing(g)}>
                <span className="gym-name">{g.name}</span>
                <small>{[g.contact_name, g.phone, g.email].filter(Boolean).join(' · ') || 'No contact details yet'}</small>
                {(g.email_sent_on || g.follow_up_on) && (
                  <small className={`gym-dates ${waiting(g) && g.follow_up_on && g.follow_up_on <= today ? 'due' : ''}`}>
                    {g.email_sent_on ? `✓ Emailed ${show(g.email_sent_on)}` : 'Not emailed yet'}
                    {g.follow_up_on && waiting(g) ? ` · Ring ${g.follow_up_on <= today ? 'now' : show(g.follow_up_on)}` : ''}
                  </small>
                )}
                {g.notes && <small className="gym-note">{g.notes}</small>}
              </button>
              {waiting(g) && g.follow_up_on && g.follow_up_on <= today && (
                <button
                  type="button"
                  className="gym-again"
                  onClick={() => change(g, { follow_up_on: addDays(today, 7) })}
                >
                  Rang, again in 7 days
                </button>
              )}
              {g.phone && (
                <a className="gym-call" href={`tel:${g.phone.replace(/\s+/g, '')}`}>
                  Call
                </a>
              )}
              <button type="button" className="gym-edit-link" onClick={() => setEditing(g)}>
                Edit
              </button>
            </li>
          )
        )}
      </ul>
          </section>
        )
      })}
    </div>
  )
}

const CSS = `
.gym { color: #202223; }
.gym *, .gym *::before { box-sizing: border-box; }
.gym button, .gym a { font: inherit; }
.gym-key { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.gym-badge { padding: 6px 12px; border-radius: 999px; font-size: 13px; font-weight: 600; }
.gym-badge.customer, .gym-mark.customer, .gym-pick.customer.on { background: #d8f0e3; color: #14553c; }
.gym-badge.talking, .gym-mark.talking, .gym-pick.talking.on { background: #fdf0cd; color: #5e4400; }
.gym-badge.new, .gym-mark.new, .gym-pick.new.on { background: #e3eefb; color: #174a85; }
.gym-area { margin-top: 22px; }
.gym-area h3 { display: flex; align-items: center; gap: 8px; margin: 0 0 10px; font-size: 18px; font-weight: 700; }
.gym-area h3 span { padding: 2px 10px; border-radius: 999px; background: #eceef0; font-size: 13px; font-weight: 600; color: #55595d; }
.gym-add select, .gym-edit select { min-height: 44px; padding: 0 10px; border: 1px solid #c4c8cc; border-radius: 9px; background: #fff; font-size: 16px; }
.gym-badge.emailed, .gym-mark.emailed, .gym-pick.emailed.on { background: #e8ebee; color: #2b3036; }
.gym-badge.no, .gym-mark.no, .gym-pick.no.on { background: #fbe3e3; color: #a61e1e; }
.gym-error { margin: 0 0 12px; padding: 10px 12px; border-radius: 8px; background: #fdecea; color: #8f1d1d; font-size: 14px; }
.gym-add { display: flex; gap: 8px; margin-bottom: 14px; }
.gym-add { flex-wrap: wrap; }
.gym-add input { flex: 1; min-width: 0; padding: 11px 12px; border: 1px solid #c4c8cc; border-radius: 9px; font-size: 16px; }
.gym-add button, .gym-save { min-height: 44px; padding: 0 18px; border: 0; border-radius: 10px; background: #1a2e1a; color: #fff; font-size: 15px; font-weight: 600; cursor: pointer; }
.gym-add button:disabled, .gym-save:disabled { opacity: 0.4; cursor: default; }
.gym-empty { color: #55595d; font-size: 15px; }
.gym-list { list-style: none; margin: 0; padding: 0; }
.gym-row { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; padding: 6px 8px 6px 10px; border-radius: 12px; background: #fff; border: 1px solid #ebedef; }
.gym-mark { flex: none; width: 44px; height: 44px; border: 0; border-radius: 50%; font-size: 22px; font-weight: 700; cursor: pointer; }
.gym-body { flex: 1; min-width: 0; display: grid; gap: 2px; padding: 6px 0; border: 0; background: none; text-align: left; cursor: pointer; }
.gym-name { font-size: 16px; font-weight: 600; }
.gym-body small { font-size: 13px; color: #55595d; overflow-wrap: anywhere; }
.gym-note { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; white-space: pre-line; }
.gym-dates { font-weight: 600; }
.gym-dates.due { color: #a61e1e; }
.gym-check { display: flex !important; align-items: center; gap: 10px; font-size: 15px !important; color: #202223 !important; }
.gym-check input { width: 22px !important; height: 22px; padding: 0 !important; accent-color: #1a2e1a; }
.gym-again { flex: none; min-height: 44px; max-width: 110px; padding: 4px 10px; border: 1px solid #d2d5d8; border-radius: 10px; background: #fff; font-size: 12px; font-weight: 600; line-height: 1.2; cursor: pointer; }
.gym-call { flex: none; display: grid; place-items: center; min-height: 44px; padding: 0 16px; border-radius: 10px; background: #1a2e1a; color: #fff; font-size: 14px; font-weight: 600; text-decoration: none; }
.gym-edit-link { flex: none; min-height: 44px; padding: 0 8px; border: 0; background: none; font-size: 14px; color: #55595d; text-decoration: underline; cursor: pointer; }
.gym-edit { display: grid; gap: 12px; margin-bottom: 10px; padding: 14px; border: 1px solid #d2d5d8; border-radius: 12px; background: #fff; }
.gym-edit label { display: grid; gap: 5px; font-size: 13px; font-weight: 600; color: #55595d; }
.gym-edit input, .gym-edit textarea { width: 100%; padding: 11px 12px; border: 1px solid #c4c8cc; border-radius: 9px; font: inherit; font-size: 16px; font-weight: 400; color: #202223; }
.gym-status { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
.gym-pick { min-height: 44px; border: 0; border-radius: 10px; background: #f4f5f6; font-size: 14px; font-weight: 600; cursor: pointer; }
.gym-actions { display: flex; gap: 8px; }
.gym-actions button { min-height: 44px; padding: 0 16px; border: 1px solid #d2d5d8; border-radius: 10px; background: #fff; font-size: 15px; font-weight: 600; cursor: pointer; }
.gym-actions .gym-save { border: 0; background: #1a2e1a; }
.gym-actions .gym-delete { margin-left: auto; border-color: #e6b3b3; color: #a61e1e; }
@media (max-width: 640px) { .gym-status { grid-template-columns: 1fr; } }
`
