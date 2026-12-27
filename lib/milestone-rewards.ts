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
  /** Set when the reward came from the one-off catch-up (see getRewardCredit). */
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

export type WindowItem = { id?: string; name?: string; price?: number; category?: string; allergens?: string | null; ingredients?: string | null }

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

/** Unused one-off rewards sitting on a customer's account. */
export type RewardCredit = { delivery: boolean; dessert: boolean }

export function earnsFreeDessert(ordersCompleted: number, credit?: RewardCredit | null): boolean {
  return rewardForBox(Math.max(0, ordersCompleted) + 1) === 'dessert' || !!credit?.dessert
}

export function earnsFreeDelivery(ordersCompleted: number, credit?: RewardCredit | null): boolean {
  return rewardForBox(Math.max(0, ordersCompleted) + 1) === 'free_delivery' || !!credit?.delivery
}

export function applyMilestoneReward(args: {
  ordersCompleted: number
  normalDeliveryFee: number
  windowItems: WindowItem[]
  credit?: RewardCredit | null
  /**
   * The free dessert contains peanuts, so it only goes in when this is true:
   * the customer ticked it at checkout or, for auto-filled boxes, has had it
   * before. Otherwise it stays on their account for a later order.
   */
  includeDessert: boolean
}): MilestoneResult {
  const { ordersCompleted, normalDeliveryFee, windowItems, credit } = args
  const box = rewardForBox(Math.max(0, ordersCompleted) + 1)
  const dessertEarned = earnsFreeDessert(ordersCompleted, credit)
  const freeDelivery = earnsFreeDelivery(ordersCompleted, credit)
  const dessert = dessertEarned && args.includeDessert ? pickFreeDessert(windowItems) : null

  const extraLines: OrderLine[] = dessert?.name
    ? [{ name: dessert.name, price: 0, qty: 1, reward: 'dessert', ...(credit?.dessert ? { catchup: true as const } : {}) }]
    : []
  // Box 4 without the dessert: the marker makes the database keep it for later.
  const owed = box === 'dessert' && !credit?.dessert && extraLines.length === 0 ? { dessertOwed: true as const } : {}
  const deliveryLine: OrderLine = freeDelivery
    ? {
        name: 'Delivery',
        price: 0,
        qty: 1,
        reward: 'free_delivery',
        ...(credit?.delivery ? { catchup: true as const } : {}),
        was: normalDeliveryFee,
        ...owed,
      }
    : { name: 'Delivery', price: normalDeliveryFee, qty: 1, ...owed }

  return {
    reward: freeDelivery ? 'free_delivery' : extraLines.length > 0 ? 'dessert' : null,
    deliveryFee: freeDelivery ? 0 : normalDeliveryFee,
    extraLines,
    deliveryLine,
  }
}

/** "Forté Cookie Dough - 2 per serving (...)" -> "Forté Cookie Dough" */
export function shortDessertName(name?: string | null): string {
  return (name || 'dessert').split(' - ')[0].trim()
}

/** "Contains ..." text. Names peanuts whenever they're in the ingredients. */
export function allergenText(allergens?: string | null, ingredients?: string | null): string {
  const list = (allergens || '')
    .split(/[;,]/)
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean)
    .map((a) => (a === 'soybeans' ? 'soya' : a))
  if (/peanut/i.test(ingredients || '') && !list.some((a) => a.includes('peanut'))) {
    const nuts = list.indexOf('nuts')
    if (nuts >= 0) list.splice(nuts, 1)
    list.unshift(nuts >= 0 ? 'nuts (peanuts)' : 'peanuts')
  }
  if (list.length === 0) return 'Ask us about allergens before adding this.'
  return `Contains ${list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0]}.`
}

/** Thank-you line for an order that used a one-off reward. Null if it didn't. */
export function creditHeadline(items: { reward?: string; catchup?: boolean }[]): string | null {
  const used = items.filter((i) => i.catchup)
  const dessert = used.some((i) => i.reward === 'dessert')
  const delivery = used.some((i) => i.reward === 'free_delivery')
  if (dessert && delivery) return 'Free dessert and free delivery on this box'
  if (dessert) return 'Free dessert in this box'
  if (delivery) return 'Free delivery on this box'
  return null
}

/** Items on a menu window, shaped for applyMilestoneReward. */
export async function fetchWindowItems(supabase: any, windowId: string | null | undefined): Promise<WindowItem[]> {
  if (!windowId) return []
  const { data } = await supabase
    .from('menu_window_items')
    .select('menu_items(id, name, price, category, active, allergens, ingredients)')
    .eq('menu_window_id', windowId)
  return (data || [])
    .map((r: any) => (Array.isArray(r.menu_items) ? r.menu_items[0] : r.menu_items))
    .filter((m: any) => m && m.active !== false)
}

/**
 * Unused one-off rewards: the catch-up for customers already past box 8 when
 * rewards launched, or a box 4 dessert they haven't had yet. Marking them used,
 * giving them back on a cancelled order and removing them when a subscription
 * is cancelled all happen in the database - see supabase/reward_choice.sql.
 * Any problem reading it means a normal order.
 */
export async function getRewardCredit(supabase: any, customerId: string): Promise<RewardCredit> {
  const { data, error } = await supabase
    .from('reward_catchups')
    .select('*')
    .eq('customer_id', customerId)
    .maybeSingle()
  if (error || !data) return { delivery: false, dessert: false }
  const delivery = !data.used_at
  return { delivery, dessert: 'dessert_used_at' in data ? !data.dessert_used_at : delivery }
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
