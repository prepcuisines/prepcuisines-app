import type { SupabaseClient } from '@supabase/supabase-js'
import { isStokePostcode } from '@/lib/delivery-fee'

// Some delivery windows run for Stoke-on-Trent (ST postcodes) only, e.g. when
// the courier is closed over Christmas. Switched on per window with
// menu_windows.local_only; off by default, so normal weeks are unaffected.
export const LOCAL_ONLY_MESSAGE =
  "This delivery is for Stoke-on-Trent (ST postcodes) only, as our courier is closed for Christmas. Please go back to the menu and choose another delivery day. You haven't been charged."

// Returns the message to show if this address can't have this delivery,
// or null if the order is fine to go ahead.
export async function localOnlyBlock(
  supabase: SupabaseClient,
  { windowId, deliveryDay, postcode }: { windowId?: string | null; deliveryDay?: string | null; postcode?: string | null }
): Promise<string | null> {
  if (isStokePostcode(postcode)) return null
  let window: { local_only: boolean | null } | null = null
  if (windowId) {
    const { data } = await supabase.from('menu_windows').select('local_only').eq('id', windowId).maybeSingle()
    window = data
  } else if (deliveryDay) {
    const { data } = await supabase
      .from('menu_windows')
      .select('local_only')
      .eq('delivery_day', deliveryDay)
      .gt('cutoff_datetime', new Date().toISOString())
      .order('cutoff_datetime', { ascending: true })
      .limit(1)
      .maybeSingle()
    window = data
  }
  return window?.local_only ? LOCAL_ONLY_MESSAGE : null
}
