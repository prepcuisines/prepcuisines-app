import type { SupabaseClient } from '@supabase/supabase-js'

// Subscriber "pick your meals" reminder: an image email with a real
// "Pick my meals" button and a smaller one-tap skip link underneath.
// Buttons sit outside the image so they still work when an inbox hides
// images.

// UK time worked out by hand (BST = last Sunday of March 01:00 UTC to last
// Sunday of October 01:00 UTC) rather than relying on the server's time
// zone data, which showed an 8pm cutoff as 9pm on the live site.
function lastSundayUtc(year: number, month: number) {
  const d = new Date(Date.UTC(year, month + 1, 0, 1, 0, 0))
  d.setUTCDate(d.getUTCDate() - d.getUTCDay())
  return d.getTime()
}
export function toUkTime(iso: string) {
  const t = new Date(iso).getTime()
  const y = new Date(t).getUTCFullYear()
  const bst = t >= lastSundayUtc(y, 2) && t < lastSundayUtc(y, 9)
  return new Date(t + (bst ? 3600_000 : 0)) // read with getUTC* methods
}

import { cutoffSale } from '@/lib/campaign-templates'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function formatCutoff(iso: string) {
  const uk = toUkTime(iso)
  const day = DAYS[uk.getUTCDay()]
  const h = uk.getUTCHours()
  const m = uk.getUTCMinutes()
  const h12 = h % 12 === 0 ? 12 : h % 12
  const time = `${h12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`
  return { day, time, text: `${day} at ${time}` }
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

export function buildReminderEmailHtml(o: {
  imageUrl: string | null
  firstName: string | null
  deliveryDay: string
  cutoffIso: string
  isLastCall: boolean
  unsubscribeUrl: string
  now?: Date
}) {
  const now = o.now || new Date()
  const cut = formatCutoff(o.cutoffIso)
  const sameDay = toUkTime(o.cutoffIso).toISOString().slice(0, 10) === toUkTime(now.toISOString()).toISOString().slice(0, 10)
  const closes = sameDay ? `tonight at ${cut.time}` : cut.text
  const msLeft = new Date(o.cutoffIso).getTime() - now.getTime()
  const hours = Math.max(1, Math.ceil(msLeft / 3600_000))
  const headline = msLeft > 0 && msLeft <= 30 * 3600_000
    ? `Less than ${hours === 1 ? '1 hour' : hours + ' hours'} left`
    : `Orders close ${cut.text}`
  const name = (o.firstName || '').trim().split(/\s+/)[0] || 'there'
  const html = cutoffSale({
    audience: 'subscribers',
    title: `${o.deliveryDay} orders close ${closes}`,
    preheader: `Select your meals for ${o.deliveryDay} delivery. Orders close ${closes}.`,
    day: o.deliveryDay,
    closes,
    fineLine: `${o.deliveryDay} delivery: order by ${cut.text}.`,
  })
  return html
    .split('{{time_left_headline}}').join(esc(headline))
    .split('{{first_name}}').join(esc(name))
    .split('{{unsubscribe_url}}').join(o.unsubscribeUrl)
}

export type ReminderRecipient = { email: string; firstName: string | null; customerId: string }

// Active subscribers on this delivery day who haven't ordered or skipped yet.
export async function buildReminderAudience(
  supabase: SupabaseClient,
  windowId: string,
  deliveryDay: string
): Promise<ReminderRecipient[]> {
  const [{ data: subs }, { data: orders }] = await Promise.all([
    supabase
      .from('customer_profiles')
      .select('id, email, full_name, skip_next_order')
      .eq('subscription_status', 'active')
      .not('standing_plan_size', 'is', null)
      .not('email', 'is', null)
      .or(`standing_delivery_day.eq.${deliveryDay},second_delivery_day.eq.${deliveryDay}`)
      .limit(5000),
    supabase.from('customer_window_orders').select('customer_id').eq('menu_window_id', windowId).limit(10000),
  ])
  const ordered = new Set((orders || []).map((o) => o.customer_id))
  const seen = new Set<string>()
  const out: ReminderRecipient[] = []
  for (const s of subs || []) {
    const email = (s.email || '').trim().toLowerCase()
    if (!email || seen.has(email) || ordered.has(s.id) || s.skip_next_order) continue
    seen.add(email)
    out.push({ email, firstName: (s.full_name || '').split(' ')[0] || null, customerId: s.id })
  }
  return out
}
