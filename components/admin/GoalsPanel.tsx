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
  target: number | null
}
type Log = { done_count: number; note: string }
type Review = { wins: string; improve: string }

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
  const [newTarget, setNewTarget] = useState('1')
  const [logs, setLogs] = useState<Record<string, Log>>({})
  const [reviews, setReviews] = useState<Record<string, Review>>({})
  const [copied, setCopied] = useState(false)
  const today = ukDate(new Date())
  const thisMonday = mondayOf(today)
  const [week, setWeek] = useState(thisMonday)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/goals', { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setTasks(data.tasks)
      setWeeks(data.weeks || {})
      const wr = await fetch('/api/admin/goals/week', { cache: 'no-store' })
      const wd = await wr.json()
      if (!wr.ok) throw new Error(wd.error)
      const l: Record<string, Log> = {}
      for (const x of wd.logs) l[`${x.week_start}|${x.task_id}`] = { done_count: x.done_count, note: x.note || '' }
      const r: Record<string, Review> = {}
      for (const x of wd.reviews) r[x.week_start] = { wins: x.wins || '', improve: x.improve || '' }
      setLogs(l)
      setReviews(r)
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

  const isDone = (t: Task) => !!t.done_at
  const logOf = (t: Task, wk = week): Log => logs[`${wk}|${t.id}`] || { done_count: 0, note: '' }
  const hit = (t: Task, wk = week) => logOf(t, wk).done_count >= (t.target || 1)

  async function saveLog(t: Task, next: Log) {
    setLogs((prev) => ({ ...prev, [`${week}|${t.id}`]: next }))
    const res = await fetch('/api/admin/goals/week', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ week, task_id: t.id, ...next }),
    })
    if (!res.ok) setError('Could not save that, try again')
  }

  async function saveReview(next: Review) {
    setReviews((prev) => ({ ...prev, [week]: next }))
    const res = await fetch('/api/admin/goals/week', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ week, ...next }),
    })
    if (!res.ok) setError('Could not save your review, try again')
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
      body: JSON.stringify({ title, kind: newWeekly ? 'weekly' : 'once', target: Number(newTarget) || 1 }),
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

  const mealsThisWeek = weeks[thisMonday] || 0
  const best = Math.max(0, ...Object.values(weeks))
  const target = TARGETS.find((q) => q.ends >= today) || TARGETS[TARGETS.length - 1]
  const pct = Math.min(100, Math.round((mealsThisWeek / target.meals) * 100))

  const once = tasks
    .filter((t) => t.kind === 'once')
    .sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || (a.due_on || '9999').localeCompare(b.due_on || '9999') || a.sort - b.sort)
  const weekly = tasks.filter((t) => t.kind === 'weekly')
  const weeklyHit = weekly.filter((t) => hit(t)).length
  const review = reviews[week] || { wins: '', improve: '' }
  const pastWeeks = Array.from({ length: 8 }, (_, i) => addDays(thisMonday, -7 * (i + 1)))

  function copyUpdate() {
    const lines = [
      `prepcuisines – week of ${show(week)}`,
      `Meals: ${(weeks[week] || 0).toLocaleString('en-GB')} (target ${target.meals.toLocaleString('en-GB')} by ${show(target.ends)})`,
      `Weekly tasks hit: ${weeklyHit}/${weekly.length}`,
      '',
      ...weekly.map((t) => {
        const l = logOf(t)
        return `${hit(t) ? '✓' : '✗'} ${t.title}: ${l.done_count}/${t.target || 1}${l.note ? ` – ${l.note}` : ''}`
      }),
    ]
    if (review.wins) lines.push('', `What went well: ${review.wins}`)
    if (review.improve) lines.push('', `To improve: ${review.improve}`)
    const text = lines.join('\n')
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      },
      () => window.prompt('Copy this update', text)
    )
  }

  const weekRow = (t: Task) => {
    const l = logOf(t)
    const goal = t.target || 1
    return (
      <li key={t.id} className={hit(t) ? 'hit' : ''}>
        <div className="gl-wtop">
          <span className="gl-mark" aria-hidden>{hit(t) ? '✓' : ''}</span>
          <span className="gl-title">{t.title}</span>
          <div className="gl-step" role="group" aria-label={`How many done: ${t.title}`}>
            <button type="button" aria-label="One less" onClick={() => saveLog(t, { ...l, done_count: Math.max(0, l.done_count - 1) })}>
              −
            </button>
            <span>
              <b>{l.done_count}</b>/{goal}
            </span>
            <button type="button" aria-label="One more" onClick={() => saveLog(t, { ...l, done_count: l.done_count + 1 })}>
              +
            </button>
          </div>
          <button type="button" className="gl-x" aria-label={`Remove ${t.title}`} onClick={() => remove(t)}>
            ×
          </button>
        </div>
        <input
          key={`${week}|${t.id}`}
          className="gl-note"
          defaultValue={l.note}
          placeholder="Note (what happened, who replied…)"
          aria-label={`Note: ${t.title}`}
          onBlur={(e) => e.target.value.trim() !== l.note && saveLog(t, { ...l, note: e.target.value.trim() })}
        />
      </li>
    )
  }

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
          <span className="gl-num">{loaded ? mealsThisWeek.toLocaleString('en-GB') : '…'}</span>
          <span className="gl-of">meals this week · target {target.meals.toLocaleString('en-GB')} by {show(target.ends)}</span>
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

      <div className="gl-whead">
        <h2>
          Week of {show(week)} <span className="gl-count">{weeklyHit}/{weekly.length} hit · {(weeks[week] || 0).toLocaleString('en-GB')} meals</span>
        </h2>
        <div className="gl-wnav">
          <button type="button" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))}>
            ‹
          </button>
          <button type="button" disabled={week === thisMonday} onClick={() => setWeek(thisMonday)}>
            This week
          </button>
          <button type="button" aria-label="Next week" disabled={week >= thisMonday} onClick={() => setWeek(addDays(week, 7))}>
            ›
          </button>
        </div>
      </div>
      <ul className="gl-list gl-week">{weekly.map(weekRow)}</ul>

      <div className="gl-review" key={week}>
        <label>
          What went well
          <textarea
            defaultValue={review.wins}
            rows={2}
            onBlur={(e) => e.target.value.trim() !== review.wins && saveReview({ ...review, wins: e.target.value.trim() })}
          />
        </label>
        <label>
          What to improve next week
          <textarea
            defaultValue={review.improve}
            rows={2}
            onBlur={(e) => e.target.value.trim() !== review.improve && saveReview({ ...review, improve: e.target.value.trim() })}
          />
        </label>
        <button type="button" className="gl-copy" onClick={copyUpdate}>
          {copied ? 'Copied ✓' : 'Copy weekly update'}
        </button>
      </div>

      <h2>Past weeks</h2>
      <ul className="gl-past">
        {pastWeeks.map((wk) => (
          <li key={wk}>
            <button type="button" onClick={() => setWeek(wk)}>
              <span>{show(wk)}</span>
              <span>
                {weekly.filter((t) => hit(t, wk)).length}/{weekly.length} hit
              </span>
              <span>{(weeks[wk] || 0).toLocaleString('en-GB')} meals</span>
            </button>
          </li>
        ))}
      </ul>

      <form className="gl-add" onSubmit={add}>
        <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Add a task" aria-label="New task" />
        <label>
          <input type="checkbox" checked={newWeekly} onChange={(e) => setNewWeekly(e.target.checked)} /> Every week
        </label>
        {newWeekly && (
          <label>
            Target
            <input className="gl-target" type="number" min={1} value={newTarget} onChange={(e) => setNewTarget(e.target.value)} />
          </label>
        )}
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
.gl-whead { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin: 26px 0 8px; }
.gl-whead h2 { margin: 0; }
.gl-wnav { display: flex; gap: 6px; }
.gl .gl-wnav button { min-width: 40px; height: 40px; padding: 0 12px; border: 1px solid #d2d5d8; border-radius: 10px; background: #fff; font-weight: 600; }
.gl .gl-wnav button[aria-label] { font-size: 20px; line-height: 1; }
.gl .gl-wnav button:disabled { opacity: 0.4; cursor: default; }
.gl-week li { flex-direction: column; align-items: stretch; gap: 8px; }
.gl-wtop { display: flex; align-items: center; gap: 10px; }
.gl-wtop .gl-title { flex: 1; min-width: 0; }
.gl-mark { flex: none; width: 22px; height: 22px; border-radius: 50%; border: 2px solid #c9cccf; display: grid; place-items: center; font-size: 13px; font-weight: 700; color: #fff; }
.gl-week li.hit .gl-mark { background: #2f8f6b; border-color: #2f8f6b; }
.gl-step { flex: none; display: flex; align-items: center; gap: 4px; font-size: 14px; color: #55595d; }
.gl-step b { color: #202223; font-size: 16px; }
.gl .gl-step button { width: 36px; height: 36px; border: 1px solid #d2d5d8; border-radius: 9px; background: #fff; font-size: 18px; line-height: 1; }
.gl-note { width: 100%; height: 38px; padding: 0 10px; border: 1px solid #e3e5e7; border-radius: 8px; font: inherit; font-size: 14px; background: #fafafa; }
.gl-review { display: grid; gap: 10px; margin-top: 12px; padding: 14px; border: 1px solid #dfe1e3; border-radius: 12px; background: #fff; }
.gl-review label { display: grid; gap: 6px; font-size: 14px; font-weight: 600; }
.gl-review textarea { width: 100%; padding: 8px 10px; border: 1px solid #d2d5d8; border-radius: 8px; font: inherit; font-weight: 400; resize: vertical; }
.gl .gl-copy { justify-self: start; height: 44px; padding: 0 18px; border: 0; border-radius: 10px; background: #1a2e1a; color: #fff; font-weight: 600; }
.gl-past { list-style: none; margin: 0; padding: 0; border: 1px solid #dfe1e3; border-radius: 12px; overflow: hidden; background: #fff; }
.gl-past li + li { border-top: 1px solid #ebedef; }
.gl .gl-past button { width: 100%; display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; min-height: 46px; padding: 0 12px; border: 0; background: none; text-align: left; font-size: 14px; }
.gl-past button span + span { color: #55595d; }
.gl-target { width: 70px; height: 40px; margin-left: 6px; padding: 0 8px; border: 1px solid #d2d5d8; border-radius: 8px; font: inherit; }
@media (max-width: 560px) { .gl-quarters { grid-template-columns: repeat(2, 1fr); } }
`
