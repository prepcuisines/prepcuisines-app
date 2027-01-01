// A customer's subscription starts with the first delivery they chose.
// Nothing should be auto-filled (or promised) for a date before it: someone
// who signs up on Saturday for the Sunday after next must not be charged for
// a Wednesday box in between.
//
// For someone who cancelled and came back, only orders placed since they
// cancelled count, so their new first delivery is respected too.
export async function startsAfter(
  supabase: any,
  customerId: string,
  deliveryDate: string,
  cancelledAt?: string | null
): Promise<boolean> {
  let query = supabase
    .from('customer_window_orders')
    .select('cancelled, menu_windows!inner(week_start_date)')
    .eq('customer_id', customerId)
    .neq('status', 'reserved')
  if (cancelledAt) query = query.gt('created_at', cancelledAt)
  const { data, error } = await query
  if (error || !data) return false

  const dates = data
    .filter((o: any) => !o.cancelled)
    .map((o: any) => (Array.isArray(o.menu_windows) ? o.menu_windows[0] : o.menu_windows)?.week_start_date)
    .filter(Boolean)
    .sort()
  return dates.length > 0 && dates[0] > deliveryDate
}
