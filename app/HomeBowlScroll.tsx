'use client'

import { useEffect, useRef } from 'react'

// Scroll story on the home page, on phones (up to 640px) and laptops (901px and up). A copy of the hero bowl sits on
// top of the (bowl-less) hero photo, lifts out as you scroll, rides down the
// "how it works" steps, and finally drops into a delivery box which is then
// sealed, with the new-customer offer stuck on the lid. Tablet widths in between keep the original
// hero and step cards, unchanged. On laptops the bowl is bigger and swings between the right and left
// of the screen, with the step text on the opposite side.
//
// Layout facts it relies on:
//   #pc-hero-clean   the bowl-less hero photo (mobile image)
//   #pc-hs1..#pc-hs4 the four step sections
//   #pc-hs5          the tall finale track (sticky box + lid layers inside it)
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
  const shadeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px), (min-width: 901px)')
    const desk = window.matchMedia('(min-width: 901px)')
    const bowl = bowlRef.current
    const rot = rotRef.current
    const img = imgRef.current
    const tint = tintRef.current
    const shade = shadeRef.current
    if (!bowl || !rot || !img || !tint || !shade) return

    const ids = ['pc-hero', 'pc-hs1', 'pc-hs2', 'pc-hs3', 'pc-hs4', 'pc-hs5']
    const X = [50, 74, 26, 74, 26, 50]
    const S = [1, 0.78, 0.78, 0.78, 0.78, 0.85]
    const R = [0, 140, 280, 420, 560, 700]
    let VH = 0
    let pw = 0
    let D = 0
    let C: number[] = [0]
    let Y: number[] = [0, 0, 0, 0, 0, 0]
    let cur: { x: number; s: number; r: number; y: number; i: number; b: number; p: number; u: number } | null = null
    const tgt = { x: 50, s: 1, r: 0, y: 0, i: 0, b: 0.64, p: 0, u: 0 }
    let fin: HTMLElement | null = null
    let SL = 1 // scroll distance the finale stays pinned for
    let restY = 0 // where the bowl sits inside the box, from the top of the screen
    let kb = 1 // box scale
    let raf = 0
    let active = false

    const ease = (t: number) => t * t * (3 - 2 * t)
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t
    const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
    const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a), 0, 1)

    const txts = () => Array.from(document.querySelectorAll<HTMLElement>('.pc-hs-txt'))
    const chips = () => Array.from(bowl.querySelectorAll<HTMLElement>('.pc-hs-chip'))

    let opTop: number | null = null
    let txtEls: HTMLElement[] | null = null
    let chipEls: HTMLElement[] | null = null
    const layout = () => {
      opTop = null
      txtEls = null
      chipEls = null
      if (!mq.matches) { active = false; return }
      const secs = ids.map((id) => document.getElementById(id))
      const photo = document.getElementById('pc-hero-clean')
      if (secs.some((s) => !s) || !photo) { active = false; return }
      active = true
      VH = Math.max(VH || 0, window.innerHeight)
      pw = document.documentElement.clientWidth
      const isD = desk.matches
      D = isD ? Math.min(pw * 0.32, VH * 0.7) : pw * 0.62
      for (let j = 1; j <= 4; j++) {
        X[j] = isD ? (j % 2 === 1 ? 70 : 30) : (j % 2 === 1 ? 74 : 26)
        S[j] = isD ? 0.9 : 0.78
      }
      bowl.style.width = D + 'px'
      bowl.style.height = D + 'px'
      bowl.style.margin = -D / 2 + 'px 0 0 ' + -D / 2 + 'px'
      C = [0]
      for (let k = 1; k < secs.length; k++) {
        const r = secs[k]!.getBoundingClientRect()
        // the finale track starts pinning as soon as its top reaches the screen top
        C.push(k === secs.length - 1 ? r.top + window.scrollY : r.top + window.scrollY + r.height / 2 - VH / 2)
      }
      fin = secs[secs.length - 1]
      const back = fin!.querySelector<HTMLElement>('.pc-hs-fin-back')
      const pack = back?.querySelector<HTMLElement>('.pc-hs-pack')
      const kBox = isD ? Math.min(1.5, (VH - 230) / 300) : Math.min(1.17, (VH - 230) / 300, (pw - 40) / 300)
      fin!.style.setProperty('--k', String(Math.max(0.5, kBox)))
      SL = Math.max(1, fin!.offsetHeight - (back ? back.offsetHeight : VH))
      restY = pack ? pack.offsetTop + pack.offsetHeight / 2 : VH * 0.46
      kb = Math.max(0.5, kBox)
      S[5] = (0.8 * 206 * kb) / D
      let ib = photo.getBoundingClientRect()
      if (isD) {
        // On a laptop the photo is cropped to fill the hero (object-fit: cover), so work out
        // where the picture actually lands inside its box.
        const nw = (photo as HTMLImageElement).naturalWidth || 1800
        const nh = (photo as HTMLImageElement).naturalHeight || 1200
        const sc = Math.max(ib.width / nw, ib.height / nh)
        const w = nw * sc
        const h = nh * sc
        ib = new DOMRect(ib.left + (ib.width - w) / 2, ib.top + (ib.height - h) * 0.55, w, h)
      }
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
        // Measured once per layout, not on every scroll event: reading it every time forced the
        // browser to re-lay-out the page mid-scroll, which made the bowl lag on phones.
        if (opTop === null) {
          const op = bowl.offsetParent as HTMLElement | null
          opTop = op ? op.getBoundingClientRect().top + window.scrollY : 0
        }
        tgt.y = pageY - opTop
      }
      const pinToScreen = (screenY: number) => {
        bowl.style.position = 'fixed'
        tgt.y = screenY
      }
      const L = C.length - 1
      const yStick = Y[0] - Y[1]
      // Finale: from here the bowl is a second copy that lives inside the pinned box layers
      // (so it can never drift against the box); the screen-pinned copy is hidden.
      const pf = clamp((y - C[L]) / SL, 0, 1)
      const mbowl = fin ? fin.querySelector<HTMLElement>('.pc-hs-mbowl') : null
      if (mbowl) mbowl.style.visibility = y >= C[L] ? 'visible' : 'hidden'
      if (y >= C[L]) {
        bowl.style.visibility = 'hidden'
        pinToScreen(Y[L])
      } else {
        bowl.style.visibility = ''
        if (k === 0 && yStick > 0 && y < yStick) pinToPage(Y[0])
        else if (k === 0 && yStick <= 0) pinToScreen((Y[0] - y) * (1 - t) + Y[1] * t)
        else pinToScreen(Y[Math.max(1, k)])
      }
      if (cur) cur.y = tgt.y
      tgt.p = pf
      // the box starts rising while the finale is still scrolling into view
      tgt.u = clamp((y - (C[L] - VH * 0.5)) / (VH * 0.5 + SL * 0.12), 0, 1)
      tgt.i = Math.max(0, Math.min(C.length - 1, k + t))
      if (snap || !cur) cur = { x: tgt.x, s: tgt.s, r: tgt.r, y: tgt.y, i: tgt.i, b: tgt.b, p: tgt.p, u: tgt.u }
      if (!raf) raf = requestAnimationFrame(tick)
    }

    const tick = () => {
      raf = 0
      if (!cur || !active) return
      let d = 0
      cur.y = tgt.y
      ;(['x', 's', 'r', 'i', 'b', 'p', 'u'] as const).forEach((p) => {
        let n = cur![p] + (tgt[p] - cur![p]) * 0.32
        if (Math.abs(tgt[p] - n) < 0.002) n = tgt[p]
        d += Math.abs(tgt[p] - n)
        cur![p] = n
      })
      const px = (cur.x / 100) * pw
      bowl.style.transform = `translate3d(${px}px,${cur.y}px,0) scale(${cur.s})`
      bowl.classList.add('pc-ready') // stays invisible until it has been sized and placed
      rot.style.transform = `rotate(${cur.r}deg)`
      const q = (cur.b - 0.64) / 0.36
      // soft shadow is its own layer (gradient circle), so moving it never re-draws the bowl image
      shade.style.transform = `translate3d(0,${4 + 14 * q}px,0)`
      shade.style.opacity = String(0.15 + 0.25 * q)
      tint.style.opacity = String(1 - q)
      if (fin) {
        const p = cur.p
        const fl = ease(seg(p, 0.08, 0.42))
        const mb = fin.querySelector<HTMLElement>('.pc-hs-mbowl')
        if (mb) mb.style.transform = `translateY(${((VH * 0.5 - restY) / kb) * (1 - fl)}px) rotate(${R[5] + 380 * fl}deg) scale(${0.8 + 0.2 * fl})`
        fin.style.setProperty('--rise', String(ease(cur.u)))
        fin.style.setProperty('--fl', String(0.1 + 0.9 * ease(seg(p, 0.42, 0.52))))
        fin.style.setProperty('--fr', String(0.1 + 0.9 * ease(seg(p, 0.47, 0.57))))
        fin.style.setProperty('--tape', String(ease(seg(p, 0.57, 0.68))))
        fin.style.setProperty('--lab', String(ease(seg(p, 0.68, 0.78))))
        fin.style.setProperty('--btn', String(ease(seg(p, 0.68, 0.78))))
      }
      const near = Math.round(cur.i)
      if (!txtEls) txtEls = txts()
      if (!chipEls) chipEls = chips()
      txtEls.forEach((el) => el.classList.toggle('on', Number(el.dataset.s) === near))
      chipEls.forEach((c) => c.classList.toggle('on', Number(c.dataset.c) === near))
      if (d > 0) raf = requestAnimationFrame(tick)
    }

    const onScroll = () => measure(false)
    let lastW = window.innerWidth
    const onResize = () => {
      // On phones, ignore height-only resizes (the address bar sliding in/out).
      if (desk.matches || window.innerWidth !== lastW) {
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

    // The banner above the hero can change height after this first runs (its font
    // arriving, or the New Year Sale starting or ending), which moves the photo.
    // Line the bowl up again whenever that happens.
    const heroTop = () => {
      const hero = document.getElementById('pc-hero')
      return hero ? Math.round(hero.getBoundingClientRect().top + window.scrollY) : 0
    }
    let lastTop = heroTop()
    const moved = new ResizeObserver(() => {
      const top = heroTop()
      if (top === lastTop) return
      lastTop = top
      layout()
    })
    moved.observe(document.body)

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('load', layout)
      mq.removeEventListener('change', layout)
      photo?.removeEventListener('load', layout)
      moved.disconnect()
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div className="pc-hs-bowl" ref={bowlRef} aria-hidden="true">
      <div className="pc-hs-shade" ref={shadeRef} />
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
