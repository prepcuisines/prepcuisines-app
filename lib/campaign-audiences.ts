import type { SupabaseClient } from '@supabase/supabase-js'

// Who a marketing campaign can be sent to. Every audience already excludes
// unsubscribed people (email_suppressions + profiles with marketing turned
// off) and is de-duplicated by email.
export const CAMPAIGN_AUDIENCES = [
  {
    key: 'not_subscribed',
    label: 'All leads',
    hint: "Everyone who hasn't subscribed yet (signups, Pay As You Go and incomplete signups) and can still get 40% off their first box",
  },
  {
    key: 'leads_never_ordered',
    label: 'Leads who have never ordered',
    hint: 'Signed up or left their email but have never placed any order (no Pay As You Go either). Right for the 50% off your first order email',
  },
  {
    key: 'popup_leads',
    label: 'Website popup signups',
    hint: 'Gave their email in the website popup and have not ordered yet (they get 40% off their first box)',
  },
  { key: 'payg', label: 'Pay As You Go customers', hint: 'Ordered one-off, never subscribed' },
  {
    key: 'past_customers',
    label: 'Past customers',
    hint: 'Used to order or already had the first-box offer — they get 20%, not 40%',
  },
  { key: 'subscribers', label: 'Active subscribers', hint: 'Currently subscribed' },
  {
    key: 'subscribers_sunday',
    label: 'Active subscribers: Sunday',
    hint: 'Subscribed with a Sunday delivery day (including people who get both Sunday and Wednesday)',
  },
  {
    key: 'subscribers_wednesday',
    label: 'Active subscribers: Wednesday only',
    hint: 'Subscribed and only ever get Wednesday deliveries',
  },
  {
    key: 'everyone',
    label: 'Everyone on the email list',
    hint: 'Leads, Pay As You Go, active, past and cancelled customers. Opted-out and bounced addresses are excluded',
  },
  {
    key: 'cancelled_40',
    label: 'Cancelled — 40% waiting',
    hint: 'Cancelled customers who still have their one-off 40% off waiting on their next order',
  },
  {
    key: 'cancelled_pre_nov_40',
    label: 'Cancelled before Nov — 40% waiting',
    hint: 'Cancelled before 1 November with their one-off 40% off waiting, then 20% until 31 Dec. Cancellations with no recorded date are left out',
  },
  {
    key: 'cancelled_pre_nov_20',
    label: 'Cancelled before Nov — 20% until 31 Dec',
    hint: 'Cancelled before 1 November, no 40% waiting. They get 20% off every order until 31 Dec. Cancellations with no recorded date are left out',
  },
  {
    key: 'cancelled_20',
    label: 'Cancelled — 20% until 31 Dec',
    hint: 'Cancelled customers with no one-off 40% waiting (already used it, or cancelled after 6+ orders). They get 20% off every order until 31 Dec',
  },
] as const

export type CampaignAudienceKey = (typeof CAMPAIGN_AUDIENCES)[number]['key']

export type CampaignRecipient = { email: string; firstName: string | null }

// Most people the "Latest 400 leads" audience takes (newest signups first).

const norm = (e: string | null | undefined) => (e || '').trim().toLowerCase()

// Supabase returns at most 1,000 rows per request, so page through.
async function fetchAll<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>
): Promise<T[]> {
  const out: T[] = []
  const page = 1000
  for (let from = 0; ; from += page) {
    const { data, error } = await build(from, from + page - 1)
    if (error) throw new Error(error.message)
    out.push(...(data || []))
    if (!data || data.length < page) break
  }
  return out
}

export async function buildCampaignAudience(
  supabase: SupabaseClient,
  audience: CampaignAudienceKey
): Promise<CampaignRecipient[]> {
  const [leads, profiles, paygOrders, used40, suppressions, ordersByCustomer] = await Promise.all([
    fetchAll<{ email: string; full_name: string | null; source: string | null }>((a, b) =>
      supabase.from('marketing_leads').select('email, full_name, source').not('email', 'is', null).range(a, b)
    ),
    fetchAll<{
      id: string
      email: string
      full_name: string | null
      standing_plan_size: number | null
      standing_delivery_day: string | null
      second_delivery_day: string | null
      marketing_consent: boolean | null
      subscription_status: string | null
      orders_completed: number | null
      created_at: string | null
      winback_discount_pending: boolean | null
      subscription_cancelled_at: string | null
    }>((a, b) =>
      supabase
        .from('customer_profiles')
        .select('id, email, full_name, standing_plan_size, standing_delivery_day, second_delivery_day, marketing_consent, subscription_status, orders_completed, created_at, winback_discount_pending, subscription_cancelled_at')
        .not('email', 'is', null)
        .range(a, b)
    ),
    fetchAll<{ ship_email: string; ship_full_name: string | null; created_at: string | null }>((a, b) =>
      supabase
        .from('customer_window_orders')
        .select('ship_email, ship_full_name, created_at')
        .eq('status', 'payg_order')
        .not('ship_email', 'is', null)
        .range(a, b)
    ),
    fetchAll<{ email: string }>((a, b) => supabase.from('welcome40_used_emails').select('email').range(a, b)),
    fetchAll<{ email: string }>((a, b) => supabase.from('email_suppressions').select('email').range(a, b)),
    fetchAll<{ customer_id: string | null }>((a, b) =>
      supabase.from('customer_window_orders').select('customer_id').not('customer_id', 'is', null).range(a, b)
    ),
  ])

  const suppressed = new Set(suppressions.map((s) => norm(s.email)))
  const usedOffer = new Set(used40.map((u) => norm(u.email)))
  const profileByEmail = new Map(profiles.map((p) => [norm(p.email), p]))
  for (const p of profiles) if (p.marketing_consent === false) suppressed.add(norm(p.email))

  // Same rule as the admin's "Incomplete signup": marked active but no plan
  // and no orders of any kind. They made an account and never finished, so
  // they are treated as leads, not subscribers.
  const customersWithOrders = new Set(ordersByCustomer.map((o) => o.customer_id))
  const isIncomplete = (p: (typeof profiles)[number]) =>
    p.subscription_status === 'active' && !p.standing_plan_size && !customersWithOrders.has(p.id)
  const isActive = (e: string) => {
    const p = profileByEmail.get(e)
    return !!p && p.subscription_status === 'active' && !isIncomplete(p)
  }
  const hasSubscribed = (e: string) => {
    const p = profileByEmail.get(e)
    return !!p && (isActive(e) || (p.orders_completed || 0) > 0)
  }

  const paygEmails = new Map<string, string | null>()
  for (const o of paygOrders) {
    const e = norm(o.ship_email)
    if (e && !paygEmails.has(e)) paygEmails.set(e, o.ship_full_name)
  }

  const result = new Map<string, CampaignRecipient>()
  const add = (email: string, name: string | null | undefined) => {
    const e = norm(email)
    if (!e || !e.includes('@') || suppressed.has(e) || result.has(e)) return
    result.set(e, { email: e, firstName: (name || '').trim().split(/\s+/)[0] || null })
  }

  // Leads = never ordered anything and never had the first-box offer.
  const addLeads = (onlySource?: string) => {
    for (const l of leads) {
      if (onlySource && l.source !== onlySource) continue
      const e = norm(l.email)
      if (profileByEmail.has(e) || paygEmails.has(e) || usedOffer.has(e)) continue
      add(e, l.full_name)
    }
  }
  const addIncomplete = () => {
    for (const p of profiles) {
      if (isIncomplete(p) && !usedOffer.has(norm(p.email)) && (p.orders_completed || 0) === 0) add(p.email, p.full_name)
    }
  }
  const addPayg = () => {
    for (const [e, name] of paygEmails) {
      if (hasSubscribed(e) || usedOffer.has(e)) continue
      add(e, name || profileByEmail.get(e)?.full_name)
    }
  }

  if (audience === 'not_subscribed') addLeads()
  if (audience === 'leads_never_ordered') {
    addLeads()
    addIncomplete()
  }
  if (audience === 'popup_leads') addLeads('welcome_popup')
  if (audience === 'payg' || audience === 'not_subscribed') addPayg()
  if (audience === 'not_subscribed') addIncomplete()

  if (audience === 'everyone') {
    for (const l of leads) add(l.email, l.full_name)
    for (const [e, name] of paygEmails) add(e, name || profileByEmail.get(e)?.full_name)
    for (const p of profiles) add(p.email, p.full_name)
  }

  if (audience === 'subscribers') {
    for (const p of profiles) if (p.subscription_status === 'active' && !isIncomplete(p)) add(p.email, p.full_name)
  }

  const hasSunday = (p: (typeof profiles)[number]) =>
    p.standing_delivery_day === 'Sunday' || p.second_delivery_day === 'Sunday'
  if (audience === 'subscribers_sunday') {
    for (const p of profiles) {
      if (p.subscription_status === 'active' && !isIncomplete(p) && hasSunday(p)) add(p.email, p.full_name)
    }
  }
  if (audience === 'subscribers_wednesday') {
    for (const p of profiles) {
      if (p.subscription_status === 'active' && !isIncomplete(p) && !hasSunday(p)) add(p.email, p.full_name)
    }
  }

  if (audience === 'cancelled_40') {
    for (const p of profiles) {
      if (p.subscription_status === 'cancelled' && p.winback_discount_pending) add(p.email, p.full_name)
    }
  }

  const cancelledBeforeNov = (p: (typeof profiles)[number]) =>
    p.subscription_status === 'cancelled' && !!p.subscription_cancelled_at && p.subscription_cancelled_at < '2026-11-01'
  if (audience === 'cancelled_pre_nov_40') {
    for (const p of profiles) if (cancelledBeforeNov(p) && p.winback_discount_pending) add(p.email, p.full_name)
  }
  if (audience === 'cancelled_pre_nov_20') {
    for (const p of profiles) if (cancelledBeforeNov(p) && !p.winback_discount_pending) add(p.email, p.full_name)
  }

  if (audience === 'cancelled_20') {
    for (const p of profiles) {
      if (p.subscription_status === 'cancelled' && !p.winback_discount_pending) add(p.email, p.full_name)
    }
  }

  if (audience === 'past_customers') {
    for (const p of profiles) {
      const e = norm(p.email)
      if (!isActive(e) && (p.orders_completed || 0) > 0) add(e, p.full_name)
    }
    // Old Shopify customers who already used WELCOME40, now only leads here.
    for (const l of leads) {
      const e = norm(l.email)
      if (usedOffer.has(e) && !isActive(e)) add(e, l.full_name || profileByEmail.get(e)?.full_name)
    }
    for (const [e, name] of paygEmails) {
      if (usedOffer.has(e) && !isActive(e)) add(e, name)
    }
  }

  return Array.from(result.values())
}
