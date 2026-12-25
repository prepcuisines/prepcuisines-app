'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import GymTracker from './GymTracker'
import GoalsPanel from './GoalsPanel'

type Priority = 'must' | 'important' | 'normal'
type Task = {
  id: string
  task_date: string
  title: string
  notes: string | null
  priority: Priority
  done_at: string | null
}
type Window = {
  id: string
  week_start_date: string
  cutoff_datetime: string | null
  available: boolean
  local_only: boolean | null
}

const PRIORITIES: { key: Priority; label: string }[] = [
  { key: 'must', label: 'Must do' },
  { key: 'important', label: 'Important' },
  { key: 'normal', label: 'Normal' },
]
const RANK: Record<Priority, number> = { must: 0, important: 1, normal: 2 }
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Dates are plain YYYY-MM-DD strings throughout, so the browser's time zone can't shift a day.
const ukDate = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(d)
const at = (day: string) => new Date(`${day}T12:00:00Z`)
const addDays = (day: string, n: number) => {
  const d = at(day)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const addMonths = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + n, 1, 12)).toISOString().slice(0, 7)
}
const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  at(day).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options })
const sortTasks = (a: Task, b: Task) =>
  Number(!!a.done_at) - Number(!!b.done_at) || RANK[a.priority] - RANK[b.priority]

function PriorityPicker({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <div className="cal-picker" role="group" aria-label="How important">
      {PRIORITIES.map((p) => (
        <button
          key={p.key}
          type="button"
          className={`cal-pick ${p.key} ${value === p.key ? 'on' : ''}`}
          aria-pressed={value === p.key}
          onClick={() => onChange(p.key)}
        >
          {p.label}
        </button>
      ))}
    </div>
  )
}

export default function CalendarPanel() {
  const [today, setToday] = useState(() => ukDate(new Date()))
  const [month, setMonth] = useState(() => ukDate(new Date()).slice(0, 7))
  const [tasks, setTasks] = useState<Task[]>([])
  const [windows, setWindows] = useState<Window[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [openDay, setOpenDay] = useState<string | null>(null)
  const [newTitle, setNewTitle] = useState('')
  const [newPriority, setNewPriority] = useState<Priority>('normal')
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [view, setView] = useState<'calendar' | 'gyms' | 'goals'>('calendar')

  const load = useCallback(async () => {
    setToday(ukDate(new Date()))
    try {
      const res = await fetch('/api/admin/calendar', { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setTasks(data.tasks)
      setWindows(data.windows)
      setError('')
    } catch {
      setError("The calendar didn't load. Check your internet and refresh the page.")
    }
    setLoaded(true)
  }, [])

  useEffect(() => {
    load()
    const onFocus = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onFocus)
    return () => document.removeEventListener('visibilitychange', onFocus)
  }, [load])

  const closeDay = () => {
    setOpenDay(null)
    setEditing(null)
    setNewTitle('')
    setNewPriority('normal')
  }
  useEffect(() => {
    if (!openDay) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeDay()
    window.addEventListener('keydown', onKey)
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = before
    }
  }, [openDay])

  const send = async (method: string, body?: object, query = '') => {
    const res = await fetch(`/api/admin/calendar${query}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || 'Not saved')
    return data
  }

  const addTask = async () => {
    if (!openDay || !newTitle.trim() || saving) return
    setSaving(true)
    try {
      const { task } = await send('POST', { title: newTitle, priority: newPriority, task_date: openDay })
      setTasks((prev) => [...prev, task])
      setNewTitle('')
      setNewPriority('normal')
      setError('')
    } catch {
      setError("That task didn't save. Please try again.")
    }
    setSaving(false)
  }

  // Shows the change straight away, and puts it back if saving fails.
  const change = async (task: Task, fields: Partial<Task> & { done?: boolean }) => {
    const { done, ...rest } = fields
    const next = { ...task, ...rest, ...(done === undefined ? {} : { done_at: done ? new Date().toISOString() : null }) }
    setTasks((prev) => prev.map((t) => (t.id === task.id ? next : t)))
    try {
      await send('PATCH', { id: task.id, ...fields })
      setError('')
    } catch {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)))
      setError("That change didn't save. Please try again.")
    }
  }

  const remove = async (task: Task) => {
    setEditing(null)
    setTasks((prev) => prev.filter((t) => t.id !== task.id))
    try {
      await send('DELETE', undefined, `?id=${task.id}`)
      setError('')
    } catch {
      setTasks((prev) => [...prev, task])
      setError("That task didn't delete. Please try again.")
    }
  }

  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>()
    for (const t of tasks) map.set(t.task_date, [...(map.get(t.task_date) || []), t])
    for (const list of map.values()) list.sort(sortTasks)
    return map
  }, [tasks])

  // Delivery days and cutoffs, straight from the website's own delivery dates.
  const eventsByDay = useMemo(() => {
    const map = new Map<string, { short: string; text: string }[]>()
    const add = (day: string, short: string, text: string) => map.set(day, [...(map.get(day) || []), { short, text }])
    for (const w of windows) {
      if (!w.available) continue
      const day = w.week_start_date
      add(day, w.local_only ? 'Stoke only' : 'Delivery', w.local_only ? 'Delivery day, Stoke only' : 'Delivery day')
      if (w.cutoff_datetime) {
        const cutoff = new Date(w.cutoff_datetime)
        const time = cutoff
          .toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: '2-digit', hour12: true })
          .replace(':00', '')
          .replace(' ', '')
        add(
          ukDate(cutoff),
          `Cutoff ${time}`,
          `${time} cutoff for ${format(day, { weekday: 'long', day: 'numeric', month: 'short' })} delivery`
        )
      }
    }
    return map
  }, [windows])

  const days = useMemo(() => {
    const first = `${month}-01`
    const start = addDays(first, -((at(first).getUTCDay() + 6) % 7))
    const nextFirst = `${addMonths(month, 1)}-01`
    const out: string[] = []
    for (let d = start; d < nextFirst || out.length % 7; d = addDays(d, 1)) out.push(d)
    return out
  }, [month])

  const open = tasks.filter((t) => !t.done_at)
  const late = open.filter((t) => t.task_date < today)
  const nextWeek = open.filter((t) => t.task_date >= today && t.task_date <= addDays(today, 6))
  const byDate = (a: Task, b: Task) => a.task_date.localeCompare(b.task_date) || sortTasks(a, b)

  const listRow = (t: Task, when: string) => (
    <li key={t.id}>
      <input
        type="checkbox"
        checked={!!t.done_at}
        onChange={(e) => change(t, { done: e.target.checked })}
        aria-label={`Done: ${t.title}`}
      />
      <button type="button" className="cal-row" onClick={() => setOpenDay(t.task_date)}>
        <span className={`cal-dot ${t.priority}`} />
        <span className="cal-row-title">{t.title}</span>
        <span className="cal-row-when">{when}</span>
      </button>
    </li>
  )

  const dayTasks = openDay ? tasksByDay.get(openDay) || [] : []
  const dayEvents = openDay ? eventsByDay.get(openDay) || [] : []

  const views = (
    <div className="cal-views" role="group" aria-label="Show">
      <button type="button" className={view === 'calendar' ? 'on' : ''} aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>
        Calendar
      </button>
      <button type="button" className={view === 'gyms' ? 'on' : ''} aria-pressed={view === 'gyms'} onClick={() => setView('gyms')}>
        Gyms
      </button>
      <button type="button" className={view === 'goals' ? 'on' : ''} aria-pressed={view === 'goals'} onClick={() => setView('goals')}>
        2027 Goals
      </button>
    </div>
  )

  if (view === 'goals') {
    return (
      <div className="cal">
        <style>{CSS}</style>
        {views}
        <GoalsPanel />
      </div>
    )
  }

  if (view === 'gyms') {
    return (
      <div className="cal">
        <style>{CSS}</style>
        {views}
        <GymTracker />
      </div>
    )
  }

  return (
    <div className="cal">
      <style>{CSS}</style>
      {views}
      <div className="cal-head">
        <h1>{format(`${month}-01`, { month: 'long', year: 'numeric' })}</h1>
        <div className="cal-nav">
          <button type="button" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
            ‹
          </button>
          <button type="button" onClick={() => setMonth(today.slice(0, 7))}>
            Today
          </button>
          <button type="button" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}>
            ›
          </button>
        </div>
      </div>

      <div className="cal-key">
        {PRIORITIES.map((p) => (
          <span key={p.key}>
            <i className={`cal-dot ${p.key}`} />
            {p.label}
          </span>
        ))}
        <span>
          <i className="cal-dot event" />
          Deliveries
        </span>
      </div>

      {error && !openDay && <p className="cal-error">{error}</p>}

      <div className="cal-grid" aria-busy={!loaded}>
        {WEEKDAYS.map((d) => (
          <div key={d} className="cal-weekday">
            {d}
          </div>
        ))}
        {days.map((day) => {
          const list = tasksByDay.get(day) || []
          const events = eventsByDay.get(day) || []
          const room = Math.max(1, 4 - events.length)
          const shown = list.length > room ? list.slice(0, room - 1 || 1) : list
          const left = list.filter((t) => !t.done_at).length
          return (
            <button
              key={day}
              type="button"
              className={`cal-day ${day.slice(0, 7) === month ? '' : 'other'} ${day === today ? 'today' : ''}`}
              aria-label={`${format(day, { weekday: 'long', day: 'numeric', month: 'long' })}, ${left} to do`}
              onClick={() => setOpenDay(day)}
            >
              <span className="cal-num">{Number(day.slice(8))}</span>
              {events.map((e) => (
                <span key={e.text} className="cal-chip event">
                  {e.short}
                </span>
              ))}
              {shown.map((t) => (
                <span key={t.id} className={`cal-chip ${t.priority} ${t.done_at ? 'done' : ''}`}>
                  {t.title}
                </span>
              ))}
              {list.length > shown.length && <span className="cal-more">+{list.length - shown.length} more</span>}
            </button>
          )
        })}
      </div>

      {late.length > 0 && (
        <section className="cal-list">
          <h2>Not done yet</h2>
          <ul>{[...late].sort(byDate).map((t) => listRow(t, format(t.task_date, { weekday: 'short', day: 'numeric', month: 'short' })))}</ul>
        </section>
      )}
      {loaded && (
        <section className="cal-list">
          <h2>Next 7 days</h2>
          {nextWeek.length ? (
            <ul>
              {[...nextWeek]
                .sort(byDate)
                .map((t) =>
                  listRow(
                    t,
                    t.task_date === today ? 'Today' : format(t.task_date, { weekday: 'short', day: 'numeric', month: 'short' })
                  )
                )}
            </ul>
          ) : (
            <p className="cal-empty">Nothing to do. Tap a day to add a task.</p>
          )}
        </section>
      )}

      {openDay && (
        <div className="cal-back" onClick={(e) => e.target === e.currentTarget && closeDay()}>
          <div className="cal-sheet" role="dialog" aria-modal="true" aria-label={format(openDay, { weekday: 'long', day: 'numeric', month: 'long' })}>
            <div className="cal-sheet-head">
              <h2>{format(openDay, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
              <button type="button" className="cal-x" aria-label="Close" onClick={closeDay}>
                ×
              </button>
            </div>
            {error && <p className="cal-error">{error}</p>}
            {dayEvents.map((e) => (
              <p key={e.text} className="cal-event">
                {e.text}
              </p>
            ))}

            <ul className="cal-tasks">
              {dayTasks.map((t) =>
                editing?.id === t.id ? (
                  <li key={t.id} className="cal-edit">
                    <label>
                      Task
                      <textarea rows={2} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
                    </label>
                    <PriorityPicker value={editing.priority} onChange={(priority) => setEditing({ ...editing, priority })} />
                    <label>
                      Move to another day
                      <input
                        type="date"
                        value={editing.task_date}
                        onChange={(e) => setEditing({ ...editing, task_date: e.target.value })}
                      />
                    </label>
                    <label>
                      Notes and questions
                      <textarea
                        rows={12}
                        value={editing.notes || ''}
                        onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                        placeholder="Add details, questions or anything you need for this"
                      />
                    </label>
                    <div className="cal-edit-actions">
                      <button
                        type="button"
                        className="cal-save"
                        disabled={!editing.title.trim() || !editing.task_date}
                        onClick={() => {
                          const { title, priority, task_date, notes } = editing
                          setEditing(null)
                          change(t, { title: title.trim(), priority, task_date, notes })
                        }}
                      >
                        Save
                      </button>
                      <button type="button" onClick={() => setEditing(null)}>
                        Cancel
                      </button>
                      <button type="button" className="cal-delete" onClick={() => remove(t)}>
                        Delete
                      </button>
                    </div>
                  </li>
                ) : (
                  <li key={t.id} className={`cal-task ${t.priority} ${t.done_at ? 'done' : ''}`}>
                    <input
                      type="checkbox"
                      checked={!!t.done_at}
                      onChange={(e) => change(t, { done: e.target.checked })}
                      aria-label={`Done: ${t.title}`}
                    />
                    <button type="button" className="cal-task-body" onClick={() => setEditing(t)}>
                      <span>{t.title}</span>
                      {t.notes && <small>{t.notes}</small>}
                    </button>
                    <button type="button" className="cal-edit-link" onClick={() => setEditing(t)}>
                      Edit
                    </button>
                  </li>
                )
              )}
            </ul>

            <form
              className="cal-add"
              onSubmit={(e) => {
                e.preventDefault()
                addTask()
              }}
            >
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Add a task"
                aria-label="Add a task"
                maxLength={300}
              />
              <PriorityPicker value={newPriority} onChange={setNewPriority} />
              <button type="submit" className="cal-save" disabled={!newTitle.trim() || saving}>
                {saving ? 'Adding…' : 'Add task'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

const CSS = `
.cal { max-width: 1120px; color: #202223; }
.cal *, .cal *::before { box-sizing: border-box; }
.cal button { font: inherit; color: inherit; cursor: pointer; }
.cal-views { display: inline-flex; gap: 4px; margin-bottom: 14px; padding: 4px; border-radius: 12px; background: #eceef0; }
.cal .cal-views button { min-height: 40px; padding: 0 20px; border: 0; border-radius: 9px; background: none; font-size: 15px; font-weight: 600; color: #55595d; }
.cal .cal-views button.on { background: #fff; color: #202223; box-shadow: 0 1px 2px rgba(0,0,0,0.12); }
.cal-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.cal-head h1 { font-size: 24px; margin: 0; }
.cal-nav { display: flex; gap: 6px; }
.cal-nav button { min-width: 44px; height: 44px; padding: 0 14px; border: 1px solid #d2d5d8; border-radius: 10px; background: #fff; font-size: 15px; font-weight: 600; }
.cal-nav button[aria-label] { font-size: 22px; line-height: 1; }
.cal-key { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-bottom: 12px; font-size: 13px; color: #55595d; }
.cal-key span { display: inline-flex; align-items: center; gap: 6px; }
.cal-dot { display: inline-block; flex: none; width: 11px; height: 11px; border-radius: 50%; }
.cal-dot.must { background: #c92a2a; } .cal-dot.important { background: #f2b632; } .cal-dot.normal { background: #9aa5b1; } .cal-dot.event { background: #2f8f6b; }
.cal-error { margin: 0 0 12px; padding: 10px 12px; border-radius: 8px; background: #fdecea; color: #8f1d1d; font-size: 14px; }
.cal-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border: 1px solid #dfe1e3; border-radius: 12px; overflow: hidden; background: #dfe1e3; gap: 1px; }
.cal-weekday { background: #f6f6f7; padding: 8px 4px; text-align: center; font-size: 12px; font-weight: 600; color: #55595d; }
.cal .cal-day { display: flex; flex-direction: column; align-items: stretch; gap: 3px; min-height: 124px; padding: 6px; border: 0; border-radius: 0; background: #fff; text-align: left; }
.cal .cal-day:hover { background: #f7faf8; }
.cal .cal-day:focus-visible { outline: 3px solid #2f8f6b; outline-offset: -3px; }
.cal .cal-day.other { background: #fafafa; }
.cal-day.other .cal-num { color: #8c9196; }
.cal-num { align-self: flex-start; min-width: 26px; height: 26px; padding: 0 4px; border-radius: 13px; display: grid; place-items: center; font-size: 14px; font-weight: 600; }
.cal-day.today .cal-num { background: #1a2e1a; color: #fff; }
.cal-chip { display: block; padding: 3px 6px; border-radius: 5px; font-size: 12px; line-height: 1.3; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cal-chip.must { background: #c92a2a; color: #fff; }
.cal-chip.important { background: #f8cf6a; color: #3d2c00; }
.cal-chip.normal { background: #e8ebee; color: #2b3036; }
.cal-chip.event { background: #e2f2ea; color: #14553c; }
.cal-chip.done { background: #f3f4f5; color: #777d83; text-decoration: line-through; }
.cal-more { padding: 0 6px; font-size: 12px; font-weight: 600; color: #55595d; }
.cal-list { margin-top: 26px; }
.cal-list h2 { font-size: 17px; margin: 0 0 8px; }
.cal-list ul, .cal-tasks { list-style: none; margin: 0; padding: 0; }
.cal-list li { display: flex; align-items: center; gap: 10px; background: #fff; border-bottom: 1px solid #ebedef; padding: 0 12px; }
.cal input[type=checkbox] { flex: none; width: 22px; height: 22px; margin: 0; accent-color: #1a2e1a; cursor: pointer; }
.cal .cal-row { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 8px 0; border: 0; background: none; text-align: left; font-size: 15px; }
.cal-row-title { flex: 1; min-width: 0; line-height: 1.35; }
.cal-row-when { flex: none; font-size: 13px; color: #55595d; }
.cal-empty { margin: 0; color: #55595d; font-size: 15px; }
.cal-back { position: fixed; inset: 0; z-index: 900; background: rgba(0,0,0,0.45); display: grid; place-items: center; padding: 16px; }
.cal-sheet { width: 100%; max-width: 480px; max-height: 88vh; max-height: 88dvh; overflow-y: auto; background: #fff; border-radius: 16px; padding: 18px 20px 20px; }
.cal-sheet-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
.cal-sheet-head h2 { font-size: 20px; margin: 0; }
.cal .cal-x { width: 44px; height: 44px; margin: -6px -10px -6px 0; border: 0; background: none; font-size: 28px; line-height: 1; color: #55595d; }
.cal-event { margin: 0 0 6px; padding: 9px 12px; border-radius: 8px; background: #e2f2ea; color: #14553c; font-size: 14px; font-weight: 600; }
.cal-tasks { margin: 10px 0 16px; }
.cal-task { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; padding: 4px 6px 4px 12px; border-radius: 10px; background: #f4f5f6; }
.cal-task.must { background: #fbe3e3; } .cal-task.important { background: #fdf0cd; } .cal-task.done { background: #f7f7f8; }
.cal .cal-task-body { flex: 1; min-width: 0; min-height: 44px; padding: 6px 0; border: 0; background: none; text-align: left; font-size: 16px; line-height: 1.35; }
.cal-task-body small { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; margin-top: 2px; font-size: 13px; color: #55595d; white-space: pre-line; }
.cal-task.done .cal-task-body span { text-decoration: line-through; color: #777d83; }
.cal .cal-edit-link { min-height: 44px; padding: 0 10px; border: 0; background: none; font-size: 14px; color: #55595d; text-decoration: underline; }
.cal-edit { margin-bottom: 10px; padding: 14px; border: 1px solid #d2d5d8; border-radius: 12px; display: grid; gap: 12px; }
.cal-edit label { display: grid; gap: 5px; font-size: 13px; font-weight: 600; color: #55595d; }
.cal-edit textarea, .cal-edit input, .cal-add > input { width: 100%; padding: 11px 12px; border: 1px solid #c4c8cc; border-radius: 9px; background: #fff; font: inherit; font-size: 16px; font-weight: 400; color: #202223; }
.cal-edit-actions { display: flex; gap: 8px; }
.cal-edit-actions button { min-height: 44px; padding: 0 16px; border: 1px solid #d2d5d8; border-radius: 10px; background: #fff; font-size: 15px; font-weight: 600; }
.cal .cal-delete { margin-left: auto; border-color: #e6b3b3; color: #a61e1e; }
.cal-add { display: grid; gap: 10px; padding-top: 16px; border-top: 1px solid #ebedef; }
.cal-picker { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.cal .cal-pick { min-height: 44px; border: 2px solid transparent; border-radius: 10px; font-size: 14px; font-weight: 600; background: #f4f5f6; }
.cal .cal-pick.must { color: #a61e1e; background: #fbe3e3; } .cal .cal-pick.important { color: #5e4400; background: #fdf0cd; }
.cal .cal-pick.must.on { background: #c92a2a; color: #fff; } .cal .cal-pick.important.on { background: #f2b632; color: #2e2100; } .cal .cal-pick.normal.on { background: #55606b; color: #fff; }
.cal .cal-save { min-height: 48px; border: 0; border-radius: 10px; background: #1a2e1a; color: #fff; font-size: 16px; font-weight: 600; }
.cal .cal-save:disabled { opacity: 0.4; cursor: default; }
@media (max-width: 640px) {
  .cal-head h1 { font-size: 21px; }
  .cal-nav button { padding: 0 11px; }
  .cal .cal-day { min-height: 84px; padding: 3px 2px; gap: 2px; }
  .cal-num { min-width: 23px; height: 23px; font-size: 13px; }
  .cal-chip { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; flex: none; padding: 2px 2px 0 3px; border-bottom: 2px solid transparent; font-size: 10px; letter-spacing: -0.02em; line-height: 1.25; border-radius: 4px; white-space: normal; overflow-wrap: break-word; }
  .cal-more { padding: 0 3px; font-size: 10.5px; white-space: nowrap; }
  .cal-back { place-items: end center; padding: 0; }
  .cal-sheet { max-width: none; border-radius: 18px 18px 0 0; padding-bottom: calc(20px + env(safe-area-inset-bottom)); }
}
`
