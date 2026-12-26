'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { firstOrderPercent, isNewYearSale } from '@/lib/first-order-offer'
import { Firework, SaleCountdown } from './SaleBanner'

// Welcome scratch card. Shown once, only to brand-new visitors: not logged
// in, never closed or claimed before in this browser. (Anyone who has
// ordered or subscribed is also refused server-side when they enter an
// email, so the offer can't be claimed twice.)
const SEEN_KEY = 'pc_welcome_scratch_seen'
const SHOW_ON = ['/']
const SHOW_AFTER_MS = 800

type Step = 'scratch' | 'email' | 'done' | 'existing'

export default function WelcomeScratchPopup() {
  const pathname = usePathname()
  const [eligible, setEligible] = useState(false)
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<Step>('scratch')
  const [email, setEmail] = useState('')
  const [company, setCompany] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const cardRef = useRef<HTMLDivElement | null>(null)
  const drawing = useRef(false)
  const last = useRef<{ x: number; y: number } | null>(null)
  const revealed = useRef(false)

  useEffect(() => {
    let cancelled = false
    async function check() {
      try {
        if (localStorage.getItem(SEEN_KEY)) return
      } catch {}
      try {
        const supabase = createClient()
        const { data } = await supabase.auth.getUser()
        if (!cancelled && !data.user) setEligible(true)
      } catch {
        // If we can't tell, don't show it.
      }
    }
    check()
    return () => {
      cancelled = true
    }
  }, [])

  // Lock page scrolling while the popup is open.
  // iPhone Safari ignores overflow:hidden, so the page is pinned in place
  // (position: fixed) and put back at the same spot when the popup closes.
  useEffect(() => {
    if (!open) return
    const scrollY = window.scrollY
    const body = document.body
    const prev = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    }
    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.left = '0'
    body.style.right = '0'
    body.style.width = '100%'
    body.style.overflow = 'hidden'
    return () => {
      body.style.position = prev.position
      body.style.top = prev.top
      body.style.left = prev.left
      body.style.right = prev.right
      body.style.width = prev.width
      body.style.overflow = prev.overflow
      window.scrollTo(0, scrollY)
    }
  }, [open])

  useEffect(() => {
    if (!SHOW_ON.includes(pathname || '')) {
      // Never carry the popup over to another page
      setOpen(false)
      return
    }
    if (!eligible) return
    const t = window.setTimeout(() => {
      setOpen(true)
      try {
        localStorage.setItem(SEEN_KEY, String(Date.now()))
      } catch {}
    }, SHOW_AFTER_MS)
    return () => window.clearTimeout(t)
  }, [eligible, pathname])

  const markSeen = useCallback(() => {
    try {
      localStorage.setItem(SEEN_KEY, String(Date.now()))
    } catch {}
  }, [])

  const close = useCallback(() => {
    markSeen()
    setOpen(false)
  }, [markSeen])

  const paintFoil = useCallback(() => {
    const cv = canvasRef.current
    if (!cv) return
    const dpr = window.devicePixelRatio || 1
    const r = cv.getBoundingClientRect()
    cv.width = r.width * dpr
    cv.height = r.height * dpr
    const ctx = cv.getContext('2d')!
    const W = r.width
    const H = r.height
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    const g = ctx.createLinearGradient(0, 0, W, H)
    const [c1, c2, c3] = isNewYearSale() ? ['#d9a93c', '#fbe49a', '#d09a2e'] : ['#c9a672', '#d8bb8f', '#c4a06c']
    g.addColorStop(0, c1)
    g.addColorStop(0.5, c2)
    g.addColorStop(1, c3)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    ctx.strokeStyle = 'rgba(90,60,20,.08)'
    ctx.lineWidth = 1
    for (let x = -H; x < W; x += 7) {
      ctx.beginPath()
      ctx.moveTo(x, H)
      ctx.lineTo(x + H, 0)
      ctx.stroke()
    }
    ctx.fillStyle = 'rgba(26,46,26,.88)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `italic ${Math.round(H * 0.24)}px Georgia,serif`
    ctx.fillText('Scratch here', W / 2, H * 0.5)
  }, [])

  useEffect(() => {
    if (!open || step !== 'scratch') return
    revealed.current = false
    const id = window.requestAnimationFrame(paintFoil)
    return () => window.cancelAnimationFrame(id)
  }, [open, step, paintFoil])

  function point(e: React.MouseEvent | React.TouchEvent) {
    const cv = canvasRef.current!
    const r = cv.getBoundingClientRect()
    const p = 'touches' in e ? e.touches[0] : (e as React.MouseEvent)
    return { x: p.clientX - r.left, y: p.clientY - r.top }
  }

  function scratch(e: React.MouseEvent | React.TouchEvent) {
    if (!drawing.current || revealed.current) return
    const cv = canvasRef.current!
    const ctx = cv.getContext('2d')!
    const H = cv.getBoundingClientRect().height
    const p = point(e)
    const from = last.current || p
    ctx.globalCompositeOperation = 'destination-out'
    ctx.strokeStyle = '#000'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = Math.max(64, H * 0.5)
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    last.current = p
  }

  function burst() {
    const card = cardRef.current
    if (!card || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const colours = ['#e8d5b0', '#f5f0e8', '#ffffff']
    for (let i = 0; i < 34; i++) {
      const d = document.createElement('i')
      d.className = 'pc-ws-cf'
      d.style.left = 20 + Math.random() * 60 + '%'
      d.style.background = colours[i % 3]
      d.style.setProperty('--dx', Math.random() * 160 - 80 + 'px')
      d.style.setProperty('--dy', 60 + Math.random() * 120 + 'px')
      d.style.setProperty('--r', Math.random() * 540 - 270 + 'deg')
      d.style.animationDelay = Math.random() * 0.15 + 's'
      card.appendChild(d)
      window.setTimeout(() => d.remove(), 1800)
    }
  }

  function endScratch() {
    if (!drawing.current) return
    drawing.current = false
    last.current = null
    const cv = canvasRef.current
    if (!cv || revealed.current) return
    const d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data
    let n = 0
    let t = 0
    for (let i = 3; i < d.length; i += 4 * 40) {
      t++
      if (d[i] < 20) n++
    }
    if (n / t > 0.42) {
      revealed.current = true
      setStep('email')
      burst()
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const v = email.trim()
    if (!/^\S+@\S+\.\S+$/.test(v)) {
      setError('Enter a valid email address.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/welcome-offer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: v, company }),
      })
      const data = await res.json().catch(() => ({}))
      if (data.status === 'existing_customer') {
        markSeen()
        setStep('existing')
      } else if (res.ok && data.status === 'ok') {
        markSeen()
        setStep('done')
      } else {
        setError('Something went wrong. Try again.')
      }
    } catch {
      setError('Something went wrong. Try again.')
    }
    setBusy(false)
  }

  if (!open) return null

  const percent = firstOrderPercent()
  const sale = isNewYearSale()

  const headline =
    step === 'scratch'
      ? sale
        ? 'Our biggest sale ever.'
        : 'Scratch to reveal your offer.'
      : step === 'email'
        ? 'Where should we send it?'
        : step === 'done'
          ? "You're in."
          : 'Welcome back.'
  const sub =
    step === 'scratch'
      ? sale
        ? 'Scratch the gold to see what you get.'
        : 'Your welcome offer is under the foil.'
      : step === 'email'
        ? "Enter your email and we'll save your offer."
        : step === 'done'
          ? 'Your offer is saved. Ready when you are.'
          : "It looks like you've ordered with us before, so the first-box offer isn't available on this email. Log in to see your offers."

  return (
    <div className="pc-ws-overlay" role="dialog" aria-modal="true" aria-label="Welcome offer">
      <div className={sale ? 'pc-ws-modal sale' : 'pc-ws-modal'}>
        {sale && (
          <>
            <Firework className="pc-sale-fw a" />
            <Firework className="pc-sale-fw b" />
          </>
        )}
        <button className="pc-ws-close" type="button" aria-label="Close" onClick={close}>
          &times;
        </button>
        <img className="pc-ws-logo" src="/logo-email.png" alt="prepcuisines" />
        <div className="pc-ws-head">
          {sale && step !== 'existing' && <p className="pc-ws-eyebrow">New Year Sale</p>}
          <h2>{headline}</h2>
          <p>{sub}</p>
        </div>

        {step !== 'existing' && (
          <div className="pc-ws-card" ref={cardRef}>
            <div className="pc-ws-under">
              <b>{percent}%</b>
              <span>off your first box when you subscribe</span>
              {sale && <em>Ends 7 January, 8pm</em>}
            </div>
            {step === 'scratch' && (
              <canvas
                ref={canvasRef}
                className="pc-ws-foil"
                aria-label="Gold foil. Scratch to reveal your offer"
                onMouseDown={(e) => {
                  drawing.current = true
                  scratch(e)
                }}
                onMouseMove={scratch}
                onMouseUp={endScratch}
                onMouseLeave={endScratch}
                onTouchStart={(e) => {
                  drawing.current = true
                  scratch(e)
                }}
                onTouchMove={scratch}
                onTouchEnd={endScratch}
              />
            )}
          </div>
        )}

        {step === 'scratch' && <p className="pc-ws-hint">Use your finger or mouse to scratch.</p>}
        {sale && (step === 'scratch' || step === 'email') && <SaleCountdown />}

        {step === 'email' && (
          <form onSubmit={submit} noValidate className="pc-ws-form">
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setError('')
              }}
              placeholder="Your email address"
              aria-label="Email address"
              autoComplete="email"
            />
            <input
              type="text"
              name="company"
              tabIndex={-1}
              autoComplete="off"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="pc-ws-hp"
              aria-hidden="true"
            />
            <div className="pc-ws-err" role="alert">
              {error}
            </div>
            <button className="pc-ws-cta" type="submit" disabled={busy}>
              {busy ? 'Saving…' : `Save my ${percent}% off`}
            </button>
            <p className="pc-ws-fine">
              We&apos;ll email your offer and occasional news. Unsubscribe any time. See our{' '}
              <Link href="/privacy">privacy policy</Link>.
            </p>
          </form>
        )}

        {step === 'done' && (
          <div className="pc-ws-done">
            <Link className="pc-ws-cta" href="/menu" onClick={close}>
              Browse the menu
            </Link>
            <p className="pc-ws-fine">
              Your {percent}% off is applied automatically at checkout when you choose Subscribe and save.
              {sale ? ' Order before 8pm on Thursday 7 January.' : ''} Skip a week or cancel any time.
            </p>
          </div>
        )}

        {step === 'existing' && (
          <div className="pc-ws-done">
            <Link className="pc-ws-cta" href="/dashboard" onClick={close}>
              Log in
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
