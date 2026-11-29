'use client'

import { useEffect, useRef } from 'react'

// Mobile-only scroll story on the home page. A copy of the hero bowl sits on
// top of the (bowl-less) hero photo, lifts out as you scroll, rides down the
// "how it works" steps, and lands above the final "View menu & order" call
// to action. On desktop (above 640px) nothing here runs and the original
// hero and step cards are shown, unchanged.
//
// Layout facts it relies on:
//   #pc-hero-clean   the bowl-less hero photo (mobile image)
//   #pc-hs1..#pc-hs5 the four step sections and the finale section
//   .pc-hs-txt       step text blocks (data-s = step number), faded in when
//                    the bowl is next to them
//   .pc-hs-chip      small labels around the bowl (data-c = step number)

const X0 = 0.502 // bowl centre inside the hero photo, as a fraction of width
const Y0 = 0.5453 // ...and of height
const D0 = 0.3768 // bowl diameter as a fraction of the photo width

export default function HomeBowlScroll() {
  const bowlRef = useRef<HTMLDivElement>(null)
  const rotRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const tintRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)')
    const bowl = bowlRef.current
    const rot = rotRef.current
    const img = imgRef.current
    const tint = tintRef.current
    if (!bowl || !rot || !img || !tint) return

    const ids = ['pc-hero', 'pc-hs1', 'pc-hs2', 'pc-hs3', 'pc-hs4', 'pc-hs5']
    const X = [50, 74, 26, 74, 26, 50]
    const S = [1, 0.78, 0.78, 0.78, 0.78, 0.85]
    const R = [0, 140, 280, 420, 560, 700]
    let VH = 0
    let pw = 0
    let D = 0
    let C: number[] = [0]
    let Y: number[] = [0, 0, 0, 0, 0, 0]
    let cur: { x: number; s: number; r: number; y: number; i: number; b: number } | null = null
    const tgt = { x: 50, s: 1, r: 0, y: 0, i: 0, b: 0.64 }
    let raf = 0
    let active = false

    const ease = (t: number) => t * t * (3 - 2 * t)
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t

    const txts = () => Array.from(document.querySelectorAll<HTMLElement>('.pc-hs-txt'))
    const chips = () => Array.from(bowl.querySelectorAll<HTMLElement>('.pc-hs-chip'))

    const layout = () => {
      if (!mq.matches) { active = false; return }
      const secs = ids.map((id) => document.getElementById(id))
      const photo = document.getElementById('pc-hero-clean')
      if (secs.some((s) => !s) || !photo) { active = false; return }
      active = true
      VH = Math.max(VH || 0, window.innerHeight)
      pw = document.documentElement.clientWidth
      D = pw * 0.62
      bowl.style.width = D + 'px'
      bowl.style.height = D + 'px'
      bowl.style.margin = -D / 2 + 'px 0 0 ' + -D / 2 + 'px'
      C = [0]
      for (let k = 1; k < secs.length; k++) {
        const r = secs[k]!.getBoundingClientRect()
        C.push(r.top + window.scrollY + r.height / 2 - VH / 2)
      }
      const ib = photo.getBoundingClientRect()
      X[0] = ((ib.left + X0 * ib.width) / pw) * 100
      S[0] = (D0 * ib.width) / D
      Y = [ib.top + window.scrollY + Y0 * ib.height, VH * 0.5, VH * 0.5, VH * 0.5, VH * 0.5, VH * 0.5]
      measure(true)
    }

    const measure = (snap: boolean) => {
      if (!active) return
      const y = window.scrollY
      let k = 0
      for (let j = 0; j < C.length - 1; j++) if (y >= C[j]) k = j
      k = Math.min(C.length - 2, k)
      const span = Math.max(1, C[k + 1] - C[k])
      const t = ease(Math.max(0, Math.min(1, (y - C[k]) / span)))
      tgt.x = lerp(X[k], X[k + 1], t)
      tgt.s = lerp(S[k], S[k + 1], t)
      tgt.r = lerp(R[k], R[k + 1], t)
      tgt.b = lerp(0.64, 1, Math.min(1, y / 160))
      // Up and down movement is never driven by script, because phones scroll
      // ahead of script and the bowl would trail the page. Instead the bowl
      // is either pinned to the page (the browser scrolls it with the hero
      // photo, like part of the picture) or pinned to the screen (it stays
      // put while the page scrolls past), and it swaps between the two at the
      // exact moment the two positions coincide, so there is no jump.
      const pinToPage = (pageY: number) => {
        bowl.style.position = 'absolute'
        const op = bowl.offsetParent as HTMLElement | null
        const opTop = op ? op.getBoundingClientRect().top + window.scrollY : 0
        tgt.y = pageY - opTop
      }
      const pinToScreen = (screenY: number) => {
        bowl.style.position = 'fixed'
        tgt.y = screenY
      }
      const L = C.length - 1
      const yStick = Y[0] - Y[1]
      if (y > C[L]) pinToPage(C[L] + Y[L])
      else if (k === 0 && yStick > 0 && y < yStick) pinToPage(Y[0])
      else if (k === 0 && yStick <= 0) pinToScreen((Y[0] - y) * (1 - t) + Y[1] * t)
      else pinToScreen(Y[Math.max(1, k)])
      if (cur) cur.y = tgt.y
      tgt.i = Math.max(0, Math.min(C.length - 1, k + t))
      if (snap || !cur) cur = { x: tgt.x, s: tgt.s, r: tgt.r, y: tgt.y, i: tgt.i, b: tgt.b }
      if (!raf) raf = requestAnimationFrame(tick)
    }

    const tick = () => {
      raf = 0
      if (!cur || !active) return
      let d = 0
      cur.y = tgt.y
      ;(['x', 's', 'r', 'i', 'b'] as const).forEach((p) => {
        let n = cur![p] + (tgt[p] - cur![p]) * 0.18
        if (Math.abs(tgt[p] - n) < 0.002) n = tgt[p]
        d += Math.abs(tgt[p] - n)
        cur![p] = n
      })
      const px = (cur.x / 100) * pw
      bowl.style.transform = `translate3d(${px}px,${cur.y}px,0) scale(${cur.s})`
      rot.style.transform = `rotate(${cur.r}deg)`
      const q = (cur.b - 0.64) / 0.36
      img.style.filter = `drop-shadow(0 ${4 + 14 * q}px 22px rgba(0,0,0,${0.15 + 0.25 * q}))`
      tint.style.opacity = String(1 - q)
      const near = Math.round(cur.i)
      txts().forEach((el) => el.classList.toggle('on', Number(el.dataset.s) === near))
      chips().forEach((c) => c.classList.toggle('on', Number(c.dataset.c) === near))
      if (d > 0) raf = requestAnimationFrame(tick)
    }

    const onScroll = () => measure(false)
    let lastW = window.innerWidth
    const onResize = () => {
      // Ignore height-only resizes (the phone's address bar sliding in/out).
      if (window.innerWidth !== lastW) {
        lastW = window.innerWidth
        VH = 0
        layout()
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    window.addEventListener('load', layout)
    mq.addEventListener('change', layout)
    const photo = document.getElementById('pc-hero-clean') as HTMLImageElement | null
    photo?.addEventListener('load', layout)
    document.fonts?.ready.then(layout)
    layout()

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('load', layout)
      mq.removeEventListener('change', layout)
      photo?.removeEventListener('load', layout)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div className="pc-hs-bowl" ref={bowlRef} aria-hidden="true">
      <div className="pc-hs-rot" ref={rotRef}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/bowl-hero.webp" alt="" ref={imgRef} />
        <div className="pc-hs-tint" ref={tintRef} />
      </div>
      <span className="pc-hs-chip" style={{ left: 0, top: '4%' }} data-c="1">Chef-made</span>
      <span className="pc-hs-chip" style={{ right: 0, bottom: '8%' }} data-c="1">Never frozen</span>
      <span className="pc-hs-chip" style={{ left: 0, bottom: '4%' }} data-c="2">Fresh daily</span>
      <span className="pc-hs-chip" style={{ right: 0, top: '6%' }} data-c="3">Tracked delivery</span>
      <span className="pc-hs-chip" style={{ left: 0, top: '6%' }} data-c="4">Feel it day one</span>
    </div>
  )
}
