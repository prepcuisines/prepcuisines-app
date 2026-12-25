'use client'

import { useCallback, useEffect, useState } from 'react'

type Task = {
  id: string
  title: string
  notes: string | null
  kind: 'once' | 'weekly'
  due_on: string | null
  done_at: string | null
  sort: number
}

// Meals a week to be hitting by the end of each quarter.
const TARGETS = [
  { label: 'Mar', ends: '2027-03-31', meals: 2000 },
  { label: 'Jun', ends: '2027-06-30', meals: 2800 },
  { label: 'Sep', ends: '2027-09-30', meals: 3800 },
  { label: 'Dec', ends: '2027-12-31', meals: 5000 },
]

// Dates are plain YYYY-MM-DD strings so the browser's time zone can't shift a day.
const ukDate = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(d)
const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7))
const show = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' })

export default function GoalsPanel() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [weeks, setWeeks] = useState<Record<string, number>>({})
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newWeekly, setNewWeekly] = useState(false)
  const today = ukDate(new Date())
  const thisMonday = mondayOf(today)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/goals', { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setTasks(data.tasks)
      setWeeks(data.weeks || {})
      setError('')
    } catch (err: any) {
      setError(err.message || 'Could not load goals')
    } finally {
      setLoaded(true)
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])

  // Weekly tasks only count as done for the week they were ticked in.
  const isDone = (t: Task) => {
    if (!t.done_at) return false
    if (t.kind === 'once') return true
    return mondayOf(ukDate(new Date(t.done_at))) === thisMonday
  }

  async function tick(t: Task, done: boolean) {
    const before = tasks
    setTasks(tasks.map((x) => (x.id === t.id ? { ...x, done_at: done ? new Date().toISOString() : null } : x)))
    const res = await fetch('/api/admin/goals', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: t.id, done }),
    })
    if (!res.ok) {
      setTasks(before)
      setError('Could not save that tick, try again')
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault()
    const title = newTitle.trim()
    if (!title) return
    const res = await fetch('/api/admin/goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, kind: newWeekly ? 'weekly' : 'once' }),
    })
    const data = await res.json()
    if (!res.ok) return setError(data.error || 'Could not add that')
    setTasks([...tasks, data.task])
    setNewTitle('')
  }

  async function remove(t: Task) {
    if (!window.confirm(`Remove "${t.title}"?`)) return
    const res = await fetch(`/api/admin/goals?id=${t.id}`, { method: 'DELETE' })
    if (res.ok) setTasks(tasks.filter((x) => x.id !== t.id))
    else setError('Could not remove that')
  }

  const lastWeek = weeks[addDays(thisMonday, -7)] || 0
  const best = Math.max(0, ...Object.values(weeks))
  const target = TARGETS.find((q) => q.ends >= today) || TARGETS[TARGETS.length - 1]
  const pct = Math.min(100, Math.round((lastWeek / target.meals) * 100))

  const once = tasks
    .filter((t) => t.kind === 'once')
    .sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || (a.due_on || '9999').localeCompare(b.due_on || '9999') || a.sort - b.sort)
  const weekly = tasks.filter((t) => t.kind === 'weekly')
  const weeklyDone = weekly.filter(isDone).length

  const row = (t: Task) => {
    const done = isDone(t)
    const late = !done && t.due_on && t.due_on < today
    return (
      <li key={t.id} className={done ? 'done' : ''}>
        <input type="checkbox" checked={done} onChange={(e) => tick(t, e.target.checked)} aria-label={`Done: ${t.title}`} />
        <div className="gl-text">
          <span className="gl-title">{t.title}</span>
          {t.notes && !done && <span className="gl-notes">{t.notes}</span>}
        </div>
        {t.due_on && <span className={`gl-due ${late ? 'late' : ''}`}>{show(t.due_on)}</span>}
        <button type="button" className="gl-x" aria-label={`Remove ${t.title}`} onClick={() => remove(t)}>
          ×
        </button>
      </li>
    )
  }

  return (
    <div className="gl">
      <style>{CSS}</style>
      {error && <p className="cal-error">{error}</p>}

      <section className="gl-now">
        <div className="gl-big">
          <span className="gl-num">{loaded ? lastWeek.toLocaleString('en-GB') : '…'}</span>
          <span className="gl-of">meals last week · target {target.meals.toLocaleString('en-GB')} by {show(target.ends)}</span>
        </div>
        <div className="gl-bar" aria-hidden>
          <i style={{ width: `${pct}%` }} />
        </div>
        <span className="gl-small">Best week in the last 3 months: {best.toLocaleString('en-GB')} · website orders only</span>
      </section>

      <ol className="gl-quarters">
        {TARGETS.map((q) => (
          <li key={q.ends} className={q === target ? 'on' : ''}>
            <b>{q.meals.toLocaleString('en-GB')}</b>
            <span>by {q.label}</span>
          </li>
        ))}
      </ol>

      <h2>To do</h2>
      <ul className="gl-list">{once.map(row)}</ul>

      <h2>
        Every week <span className="gl-count">{weeklyDone}/{weekly.length} · resets Monday</span>
      </h2>
      <ul className="gl-list">{weekly.map(row)}</ul>

      <form className="gl-add" onSubmit={add}>
        <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Add a task" aria-label="New task" />
        <label>
          <input type="checkbox" checked={newWeekly} onChange={(e) => setNewWeekly(e.target.checked)} /> Every week
        </label>
        <button type="submit">Add</button>
      </form>
    </div>
  )
}

const CSS = `
.gl { max-width: 760px; }
.gl h2 { display: flex; align-items: baseline; gap: 10px; font-size: 17px; margin: 26px 0 8px; }
.gl-count { font-size: 13px; font-weight: 500; color: #55595d; }
.gl-now { padding: 18px; border: 1px solid #dfe1e3; border-radius: 12px; background: #fff; }
.gl-big { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; }
.gl-num { font-size: 34px; font-weight: 700; color: #1a2e1a; }
.gl-of { font-size: 14px; color: #55595d; }
.gl-bar { height: 10px; margin: 12px 0 8px; border-radius: 5px; background: #eceef0; overflow: hidden; }
.gl-bar i { display: block; height: 100%; border-radius: 5px; background: #1a2e1a; }
.gl-small { font-size: 12px; color: #8c9196; }
.gl-quarters { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; list-style: none; margin: 12px 0 0; padding: 0; }
.gl-quarters li { display: flex; flex-direction: column; padding: 10px 12px; border: 1px solid #dfe1e3; border-radius: 10px; background: #fff; }
.gl-quarters li.on { border-color: #1a2e1a; box-shadow: inset 0 0 0 1px #1a2e1a; }
.gl-quarters b { font-size: 18px; }
.gl-quarters span { font-size: 12px; color: #55595d; }
.gl-list { list-style: none; margin: 0; padding: 0; border: 1px solid #dfe1e3; border-radius: 12px; overflow: hidden; background: #fff; }
.gl-list li { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 10px 12px; border-bottom: 1px solid #ebedef; }
.gl-list li:last-child { border-bottom: 0; }
.gl-list li.done .gl-title { color: #8c9196; text-decoration: line-through; }
.gl-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.gl-title { font-size: 15px; line-height: 1.35; }
.gl-notes { font-size: 13px; line-height: 1.4; color: #55595d; }
.gl-due { flex: none; font-size: 13px; color: #55595d; }
.gl-due.late { color: #c92a2a; font-weight: 600; }
.gl .gl-x { flex: none; width: 32px; height: 32px; border: 0; border-radius: 8px; background: none; font-size: 20px; color: #8c9196; }
.gl .gl-x:hover { background: #f3f4f5; color: #202223; }
.gl-add { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 14px; }
.gl-add > input { flex: 1; min-width: 200px; height: 44px; padding: 0 12px; border: 1px solid #d2d5d8; border-radius: 10px; font: inherit; }
.gl-add label { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; }
.gl .gl-add button { height: 44px; padding: 0 18px; border: 0; border-radius: 10px; background: #1a2e1a; color: #fff; font-weight: 600; }
@media (max-width: 560px) { .gl-quarters { grid-template-columns: repeat(2, 1fr); } }
`
