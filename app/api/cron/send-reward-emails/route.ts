import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { LOCAL_DELIVERY_FEE, NATIONWIDE_DELIVERY_FEE, isStokePostcode } from '@/lib/delivery-fee'
import { isPermanentBounce, loadSuppressedEmails, suppressBouncedEmail } from '@/lib/emailBounce'
import { allergenText, fetchWindowItems, pickFreeDessert, rewardForBox, shortDessertName } from '@/lib/milestone-rewards'
import { buildRewardEmail, type RewardEmailKind } from '@/lib/reward-email'
import { sendAdminAlertEmail, sendCampaignEmailStrict } from '@/lib/send-email'
import { buildUnsubscribeUrl } from '@/lib/unsubscribe'

export const maxDuration = 300

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const MAX_PER_RUN = 100
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// "Reward unlocked" emails. Tells a subscriber BEFORE they order that their
// next box is box 4 or box 8 (or that they have the one-off catch-up). Goes out
// once their last box has been delivered. Each person gets each email once:
// the reward_emails row is written before sending, so an overlap can't send it
// twice. Never emails anyone cancelled, opted out or on the do-not-email list.
export async function POST(req: NextRequest) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
  }
  try {
    const cols = 'id, full_name, email, postcode, orders_completed'
    const base = () =>
      supabase.from('customer_profiles').select(cols).eq('subscription_status', 'active').eq('marketing_consent', true)
    const [milestone, credits, log, suppressed, nextWindow] = await Promise.all([
      base().in('orders_completed', [3, 7]),
      supabase.from('reward_catchups').select('customer_id').is('used_at', null).is('dessert_used_at', null),
      supabase.from('reward_emails').select('customer_id, kind'),
      loadSuppressedEmails(supabase),
      supabase
        .from('menu_windows')
        .select('id')
        .gt('cutoff_datetime', new Date().toISOString())
        .order('cutoff_datetime', { ascending: true })
        .limit(1)
        .maybeSingle(),
    ])
    for (const r of [milestone, credits, log, nextWindow]) if (r.error) throw r.error

    const creditIds = (credits.data || []).map((c) => c.customer_id)
    const withCredit = creditIds.length ? await base().in('id', creditIds) : { data: [], error: null }
    if (withCredit.error) throw withCredit.error

    const dessert = pickFreeDessert(await fetchWindowItems(supabase, nextWindow.data?.id))
    const done = new Set((log.data || []).map((l) => `${l.customer_id}:${l.kind}`))
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' })

    const queue: { p: any; kind: RewardEmailKind }[] = (withCredit.data || []).map((p: any) => ({ p, kind: 'both' as const }))
    const inQueue = new Set(creditIds)
    for (const p of milestone.data || []) {
      if (inQueue.has(p.id)) continue
      queue.push({ p, kind: rewardForBox((p.orders_completed || 0) + 1) === 'dessert' ? 'dessert' : 'delivery' })
    }

    let sent = 0
    let failed = 0
    for (const { p, kind } of queue) {
      if (sent + failed >= MAX_PER_RUN) break
      const email = (p.email || '').trim()
      if (!email || suppressed.has(email.toLowerCase()) || done.has(`${p.id}:${kind}`)) continue
      // Never promise a dessert we can't name with its allergens.
      if (kind !== 'delivery' && !dessert?.name) continue

      // Wait until the box before it has been delivered.
      if (kind !== 'both') {
        const { data: pending, error } = await supabase
          .from('customer_window_orders')
          .select('id, menu_windows!inner(week_start_date)')
          .eq('customer_id', p.id)
          .not('cancelled', 'is', true)
          .gt('total_amount', 0)
          .gte('menu_windows.week_start_date', today)
          .limit(1)
        if (error || (pending && pending.length > 0)) continue
      }

      const { error: claimError } = await supabase.from('reward_emails').insert({ customer_id: p.id, kind })
      if (claimError) continue

      const unsubscribeUrl = buildUnsubscribeUrl(email)
      const { subject, html } = buildRewardEmail({
        kind,
        firstName: p.full_name,
        unsubscribeUrl,
        dessertName: shortDessertName(dessert?.name),
        dessertAllergens: allergenText(dessert?.allergens, dessert?.ingredients),
        normalDeliveryFee: isStokePostcode(p.postcode) ? LOCAL_DELIVERY_FEE : NATIONWIDE_DELIVERY_FEE,
      })
      try {
        await sendCampaignEmailStrict(email, subject, html, unsubscribeUrl)
        sent += 1
      } catch (err) {
        failed += 1
        if (isPermanentBounce(err)) await suppressBouncedEmail(supabase, email)
        else await supabase.from('reward_emails').delete().eq('customer_id', p.id).eq('kind', kind)
      }
      await sleep(600)
    }
    return NextResponse.json({ sent, failed })
  } catch (err: any) {
    console.error('Reward emails failed:', err)
    await sendAdminAlertEmail('Reward emails failed to run', err?.message || String(err)).catch(() => {})
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

// Vercel Cron sends GET.
export const GET = POST
