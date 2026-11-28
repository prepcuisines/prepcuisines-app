'use client'

import { useEffect } from 'react'

// Drives the hero's scroll slide. It writes one number, --hero-p (0 at the
// top of the page, 1 once the hero has scrolled out), onto #pc-hero. The CSS
// in globals.css turns that into the bowl photo sliding off to the left.
// The value eases toward the scroll position each frame so the movement
// stays smooth even when the page scrolls in jumps (touch flicks, wheel).
export default function HeroScroll() {
  useEffect(() => {
    const hero = document.getElementById('pc-hero')
    if (!hero) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let target = 0
    let current = 0
    let raf = 0

    const measure = () => {
      const h = hero.offsetHeight || 1
      const top = hero.getBoundingClientRect().top + window.scrollY
      target = Math.min(1, Math.max(0, (window.scrollY - top) / (h * 0.9)))
      if (!raf) raf = requestAnimationFrame(tick)
    }

    const tick = () => {
      raf = 0
      current += (target - current) * 0.14
      if (Math.abs(target - current) < 0.001) current = target
      hero.style.setProperty('--hero-p', current.toFixed(4))
      if (current !== target) raf = requestAnimationFrame(tick)
    }

    measure()
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      if (raf) cancelAnimationFrame(raf)
      hero.style.removeProperty('--hero-p')
    }
  }, [])

  return null
}
