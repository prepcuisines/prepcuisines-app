import { startsAfter } from './first-delivery'
import { deliveryFeeFor, isStokePostcode } from './delivery-fee'

export type SecondDelivery = {
  userId: string
  mainDay: string
  day: string
  startDate: string
  meals: number | null
  deliveryFee: number
}

// What a second weekly delivery would look like for the logged-in customer,
// or null if it doesn't apply to them (not logged in, not an active
// subscriber, or already on two). Never starts before the first delivery
// they chose - the same rule auto-fill follows.
export async function getSecondDelivery(supabase: any): Promise<SecondDelivery | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data: p } = await supabase
    .from('customer_profiles')
    .select(
      'subscription_status, subscription_cancelled_at, standing_delivery_day, second_delivery_day, deliveries_per_week, standing_plan_size, second_plan_size, postcode'
    )
    .eq('id', user.id)
    .maybeSingle()
  if (!p || p.subscription_status !== 'active' || !p.standing_delivery_day || !p.standing_plan_size) return null
  if (p.deliveries_per_week === 2 && p.second_delivery_day) return null

  const day = p.standing_delivery_day === 'Sunday' ? 'Wednesday' : 'Sunday'
  const isLocal = isStokePostcode(p.postcode)
  const { data: windows } = await supabase
    .from('menu_windows')
    .select('week_start_date, local_only')
    .eq('delivery_day', day)
    .eq('available', true)
    .gt('cutoff_datetime', new Date().toISOString())
    .order('cutoff_datetime', { ascending: true })
    .limit(4)

  for (const w of windows || []) {
    if (w.local_only && !isLocal) continue
    if (await startsAfter(supabase, user.id, w.week_start_date, p.subscription_cancelled_at)) continue
    return {
      userId: user.id,
      mainDay: p.standing_delivery_day,
      day,
      startDate: new Date(w.week_start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }),
      meals: p.second_plan_size || p.standing_plan_size,
      deliveryFee: deliveryFeeFor(p.postcode),
    }
  }
  return null
}
