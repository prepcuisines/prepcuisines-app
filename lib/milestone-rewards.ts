// Loyalty milestones for subscribers.
//   Box 4: a free dessert in the box.
//   Box 8: free delivery on that order.
//
// "Box number" = the customer's orders_completed + 1 at the moment the order
// is placed (orders_completed already goes up by one after each paid order).
//
// MONEY SAFETY: the charge is always food total + delivery fee. A free
// dessert is stored as a £0 line and is never part of the food total, so it
// can only ever add nothing. A free delivery just sets the delivery fee to
// £0 (and remembers the normal fee in `was` for display). Nothing here can
// raise what a customer pays.

export const DESSERT_BOX = 4
export const DELIVERY_BOX = 8

export type RewardKind = 'dessert' | 'free_delivery'

export type OrderLine = {
  name: string
  price: number
  qty: number
  /** Marks a line that is a loyalty reward (free). */
  reward?: RewardKind
  /** Set when the reward came from the one-off catch-up (see hasRewardCatchup). */
  catchup?: true
  /** On the Delivery line: a free dessert was earned but left out of this box, so it's still owed. */
  dessertOwed?: true
  /** Normal price before the reward made it free (for display only). */
  was?: number
}

export function rewardForBox(boxNumber: number): RewardKind | null {
  if (boxNumber === DESSERT_BOX) return 'dessert'
  if (boxNumber === DELIVERY_BOX) return 'free_delivery'
  return null
}

export type WindowItem = { id?: string; name?: string; price?: number; category?: string }

/** Cheapest dessert on the window's menu (ties: alphabetical). */
export function pickFreeDessert(windowItems: WindowItem[]): WindowItem | null {
  const desserts = windowItems
    .filter((i) => i && i.category === 'dessert' && i.name)
    .sort((a, b) => (a.price ?? 0) - (b.price ?? 0) || String(a.name).localeCompare(String(b.name)))
  return desserts[0] || null
}

export type MilestoneResult = {
  reward: RewardKind | null
  /** What the customer is charged for delivery (0 when free). */
  deliveryFee: number
  /** Lines to add to the order after the food lines, before Delivery. */
  extraLines: OrderLine[]
  /** The Delivery line to store. */
  deliveryLine: OrderLine
}

export function applyMilestoneReward(args: {
  ordersCompleted: number
  normalDeliveryFee: number
  windowItems: WindowItem[]
  /** One-off catch-up: free dessert AND free delivery on this box. */
  catchup?: boolean
  /**
   * False leaves the free dessert out and marks it as owed. The dessert
   * contains peanuts, so it must never go to someone who didn't choose it and
   * has never had it.
   */
  includeDessert?: boolean
}): MilestoneResult {
  const { ordersCompleted, normalDeliveryFee, windowItems } = args
  if (args.catchup) {
    const dessert = args.includeDessert === false ? null : pickFreeDessert(windowItems)
    return {
      reward: 'free_delivery',
      deliveryFee: 0,
      extraLines: dessert?.name
        ? [{ name: dessert.name, price: 0, qty: 1, reward: 'dessert', catchup: true }]
        : [],
      deliveryLine: { name: 'Delivery', price: 0, qty: 1, reward: 'free_delivery', catchup: true, was: normalDeliveryFee, ...(dessert ? {} : { dessertOwed: true as const }) },
    }
  }
  let reward = rewardForBox(Math.max(0, ordersCompleted) + 1)
  const extraLines: OrderLine[] = []

  const dessertOwed = reward === 'dessert' && args.includeDessert === false
  if (dessertOwed) reward = null

  if (reward === 'dessert') {
    const dessert = pickFreeDessert(windowItems)
    if (dessert?.name) {
      extraLines.push({ name: dessert.name, price: 0, qty: 1, reward: 'dessert' })
    } else {
      // No dessert on this window's menu: give free delivery instead so the
      // customer never misses their reward.
      reward = 'free_delivery'
    }
  }

  const free = reward === 'free_delivery'
  const deliveryFee = free ? 0 : normalDeliveryFee
  const deliveryLine: OrderLine = free
    ? { name: 'Delivery', price: 0, qty: 1, reward: 'free_delivery', was: normalDeliveryFee }
    : { name: 'Delivery', price: normalDeliveryFee, qty: 1, ...(dessertOwed ? { dessertOwed: true as const } : {}) }

  return { reward, deliveryFee, extraLines, deliveryLine }
}

/** Items on a menu window, shaped for applyMilestoneReward. */
export async function fetchWindowItems(supabase: any, windowId: string | null | undefined): Promise<WindowItem[]> {
  if (!windowId) return []
  const { data } = await supabase
    .from('menu_window_items')
    .select('menu_items(id, name, price, category, active)')
    .eq('menu_window_id', windowId)
  return (data || [])
    .map((r: any) => (Array.isArray(r.menu_items) ? r.menu_items[0] : r.menu_items))
    .filter((m: any) => m && m.active !== false)
}

/**
 * Does this customer have an unused one-off catch-up? (Loyal customers who
 * were already past box 8 when rewards launched.) Marking it used, and giving
 * it back if the order is cancelled, happens in the database - see
 * supabase/reward_catchups.sql. Any problem reading it means a normal order.
 */
export async function hasRewardCatchup(supabase: any, customerId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('reward_catchups')
    .select('customer_id')
    .eq('customer_id', customerId)
    .is('used_at', null)
    .maybeSingle()
  return !error && !!data
}

/**
 * Has this customer had the free dessert on this menu before? Used when a box
 * is auto-filled, so nobody is sent an allergen they've never ordered. Any
 * doubt or error counts as no.
 */
export async function hasHadFreeDessert(supabase: any, customerId: string, windowItems: WindowItem[]): Promise<boolean> {
  const name = pickFreeDessert(windowItems)?.name
  if (!name) return false
  const { data, error } = await supabase
    .from('customer_window_orders')
    .select('id')
    .eq('customer_id', customerId)
    .not('cancelled', 'is', true)
    .contains('items', JSON.stringify([{ name }]))
    .limit(1)
  return !error && !!data && data.length > 0
}

/** For the account-page progress bar. */
export function rewardProgress(ordersCompleted: number) {
  const boxes = Math.max(0, Math.floor(ordersCompleted || 0))
  let next: RewardKind | null = null
  let boxesToNext = 0
  // boxesToNext counts the rewarded box itself: 1 means "your next box".
  if (boxes < DESSERT_BOX) {
    next = 'dessert'
    boxesToNext = DESSERT_BOX - boxes
  } else if (boxes < DELIVERY_BOX) {
    next = 'free_delivery'
    boxesToNext = DELIVERY_BOX - boxes
  }
  return { boxes, target: DELIVERY_BOX, next, boxesToNext }
}
