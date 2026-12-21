'use client'

import { useEffect, useState } from 'react'

type Task = { id: string; task_date: string; title: string; notes: string | null; priority: 'must' | 'important' | 'normal'; done_at: string | null }

const RANK = { must: 0, important: 1, normal: 2 }
const ukToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date())
const niceDate = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
const SEEN_KEY = 'pc_today_tasks_seen'

// Pops up once each time the admin is opened (once per browser session) with today's calendar
// tasks and anything older that isn't done, so nothing gets forgotten.
export default function TodayTasksPopup({ onOpenCalendar }: { onOpenCalendar: () => void }) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [today, setToday] = useState('')
  const [shown, setShown] = useState(false)

  useEffect(() => {
    let alive = true
    try {
      if (sessionStorage.getItem(SEEN_KEY) === ukToday()) return
    } catch {}
    ;(async () => {
      try {
        const res = await fetch('/api/admin/calendar', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        const day = ukToday()
        const due = ((data.tasks || []) as Task[])
          .filter((t) => !t.done_at && t.task_date <= day)
          .sort((a, b) => a.task_date.localeCompare(b.task_date) || RANK[a.priority] - RANK[b.priority])
        if (!alive || !due.length) return
        setToday(day)
        setTasks(due)
        setShown(true)
      } catch {}
    })()
    return () => {
      alive = false
    }
  }, [])

  const close = () => {
    setShown(false)
    try {
      sessionStorage.setItem(SEEN_KEY, today)
    } catch {}
  }

  const finish = async (id: string) => {
    const before = tasks
    const left = tasks.filter((t) => t.id !== id)
    setTasks(left)
    if (!left.length) close()
    try {
      const res = await fetch('/api/admin/calendar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, done: true }),
      })
      if (!res.ok) throw new Error()
    } catch {
      setTasks(before)
      setShown(true)
    }
  }

  if (!shown || !tasks.length) return null
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tasks for today"
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 990, display: 'grid', placeItems: 'center', padding: 16 }}
    >
      <div style={{ background: '#fff', borderRadius: 16, padding: 20, maxWidth: 440, width: '100%', maxHeight: '86vh', overflowY: 'auto', boxShadow: '0 10px 40px rgba(0,0,0,0.3)' }}>
        <h2 style={{ fontSize: 20, margin: '0 0 4px' }}>Today&apos;s tasks</h2>
        <p style={{ margin: '0 0 14px', fontSize: 14, color: '#55595d' }}>
          {niceDate(today)}. Tick them off as you go.
        </p>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          {tasks.map((t) => (
            <li
              key={t.id}
              style={{
                display: 'flex',
                gap: 12,
                alignItems: 'flex-start',
                padding: '10px 12px',
                borderRadius: 10,
                background: t.priority === 'must' ? '#fbe3e3' : t.priority === 'important' ? '#fdf0cd' : '#f4f5f6',
              }}
            >
              <input
                type="checkbox"
                onChange={() => finish(t.id)}
                aria-label={`Done: ${t.title}`}
                style={{ width: 22, height: 22, marginTop: 1, accentColor: '#1a2e1a', cursor: 'pointer', flex: 'none' }}
              />
              <div style={{ minWidth: 0, fontSize: 16, lineHeight: 1.35 }}>
                <div>{t.title}</div>
                {t.task_date < today && <small style={{ color: '#a61e1e', fontWeight: 600 }}>From {niceDate(t.task_date)}, not done yet</small>}
              </div>
            </li>
          ))}
        </ul>
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button
            onClick={() => {
              close()
              onOpenCalendar()
            }}
            style={{ flex: 2, minHeight: 46, borderRadius: 10, border: 'none', background: '#1a2e1a', color: '#fff', fontWeight: 700, fontSize: 16, cursor: 'pointer' }}
          >
            Open calendar
          </button>
          <button
            onClick={close}
            style={{ flex: 1, minHeight: 46, borderRadius: 10, border: '2px solid #1a2e1a', background: '#fff', color: '#1a2e1a', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
