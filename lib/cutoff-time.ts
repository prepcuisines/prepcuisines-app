// "How long is left to order for Wednesday delivery?" worked out at the moment
// each email is sent, so the same template says "Less than 9 hours left" in the
// morning and "Less than 1 hour left" at 7pm. The Wednesday window closes
// Sunday 8pm UK time.

const TZ = 'Europe/London'

function londonParts(d: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' })
      .formatToParts(d)
      .map((x) => [x.type, x.value])
  )
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, wd: p.weekday as string }
}

// UK local time (y-m-d h:00) as a real instant, correct across BST/GMT.
function londonToInstant(y: number, m: number, d: number, h: number) {
  let guess = Date.UTC(y, m - 1, d, h)
  for (let i = 0; i < 2; i++) {
    const lp = londonParts(new Date(guess))
    const asUtc = Date.UTC(lp.y, lp.m - 1, lp.d, lp.h)
    guess += Date.UTC(y, m - 1, d, h) - asUtc
  }
  return new Date(guess)
}

/** The next Sunday 8pm (UK) at or after `now`. */
export function nextWednesdayCutoff(now = new Date()) {
  for (let add = 0; add <= 7; add++) {
    const probe = londonParts(new Date(now.getTime() + add * 86400000))
    if (probe.wd !== 'Sun') continue
    const cutoff = londonToInstant(probe.y, probe.m, probe.d, 20)
    if (cutoff.getTime() > now.getTime()) return cutoff
  }
  return null
}

export function timeLeftText(now = new Date()) {
  const cutoff = nextWednesdayCutoff(now)
  const msLeft = cutoff ? cutoff.getTime() - now.getTime() : 0
  const hours = msLeft / 3600000
  // Only sensible on the day itself (or the day before). Otherwise fall back
  // to the plain deadline rather than a misleading countdown.
  if (!cutoff || hours > 30) {
    return { short: '', headline: 'Orders for Wednesday close Sunday 8pm', closed: false, countdown: false }
  }
  if (hours <= 0) return { short: '', headline: 'Wednesday orders are closing now', closed: true, countdown: false }
  const n = Math.max(1, Math.ceil(hours))
  const short = n === 1 ? '1 hour' : `${n} hours`
  return { short, headline: `Less than ${short} left`, closed: false, countdown: true }
}
