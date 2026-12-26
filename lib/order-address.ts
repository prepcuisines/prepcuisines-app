import type { SupabaseClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'

// A UK postcode, with or without the space.
const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i

// Orders in these states are placeholders with no delivery details by design.
const NO_ADDRESS_NEEDED = new Set(['on_hold', 'skipped'])

type AddressFields = {
  status?: string | null
  cancelled?: boolean | null
  ship_house_number?: string | null
  ship_street?: string | null
  ship_postcode?: string | null
  cash_order?: boolean | null
}

const clean = (v: string | null | undefined) => (v || '').trim()
const num = (v: string | null | undefined) => clean(v).toLowerCase().replace(/\s+/g, '')

/**
 * Why this order can't be delivered as it stands, or null if the address is
 * fine. Shown as a red "!" in the admin so it gets chased before dispatch.
 */
export function addressIssue(o: AddressFields): string | null {
  if (o.cancelled || (o.status && NO_ADDRESS_NEEDED.has(o.status))) return null
  const pc = clean(o.ship_postcode)
  if (!pc) return 'No postcode on this order'
  if (!UK_POSTCODE.test(pc)) return `Postcode "${pc}" doesn't look right`
  if (!clean(o.ship_house_number) && !clean(o.ship_street)) return 'No house number or street on this order'
  return null
}

/** A Stripe session's address, only if it agrees with the house number we hold. */
export function postcodeFromStripeSession(
  session: Stripe.Checkout.Session,
  houseNumber: string | null | undefined
): string | null {
  const addr = session.collected_information?.shipping_details?.address ?? session.customer_details?.address
  const postcode = clean(addr?.postal_code)
  if (!postcode || !UK_POSTCODE.test(postcode)) return null
  const h = num(houseNumber)
  if (h) {
    const line = `${addr?.line1 || ''} ${addr?.line2 || ''}`.toLowerCase()
    // The house number has to appear as its own token in Stripe's address line.
    if (!new RegExp(`(^|[^a-z0-9])${h.replace(/[^a-z0-9]/g, '')}([^a-z0-9]|$)`).test(line)) return null
  }
  return postcode.toUpperCase()
}

/**
 * Best-effort repair of orders that lost their postcode (or address) when
 * they were created. Tries the customer's saved profile first, then the
 * Stripe checkout session, and only ever fills in a gap when the house number
 * agrees, so a genuinely different address is left alone to be flagged.
 * Mutates the rows passed in and writes the fixes back.
 */
export async function healOrderAddresses(
  supabase: SupabaseClient,
  orders: (AddressFields & { id: string; customer_id?: string | null; stripe_session_id?: string | null })[],
  stripe?: Stripe
) {
  const broken = orders.filter((o) => addressIssue(o) !== null)
  if (!broken.length) return

  const ids = [...new Set(broken.map((o) => o.customer_id).filter(Boolean))] as string[]
  const { data: profiles } = ids.length
    ? await supabase.from('customer_profiles').select('id, house_number, street, postcode').in('id', ids)
    : { data: [] as any[] }

  let stripeCalls = 0
  for (const o of broken) {
    const patch: Record<string, string> = {}
    const p = (profiles || []).find((x: any) => x.id === o.customer_id)

    if (p && clean(p.postcode) && UK_POSTCODE.test(clean(p.postcode))) {
      const sameHouse = !clean(o.ship_house_number) || num(o.ship_house_number) === num(p.house_number)
      if (sameHouse) {
        if (!clean(o.ship_postcode) || !UK_POSTCODE.test(clean(o.ship_postcode))) patch.ship_postcode = clean(p.postcode).toUpperCase()
        if (!clean(o.ship_house_number) && clean(p.house_number)) patch.ship_house_number = clean(p.house_number)
        if (!clean(o.ship_street) && clean(p.street)) patch.ship_street = clean(p.street)
      }
    }

    if (!patch.ship_postcode && !clean(o.ship_postcode) && stripe && o.stripe_session_id && stripeCalls < 5) {
      stripeCalls++
      try {
        const session = await stripe.checkout.sessions.retrieve(o.stripe_session_id)
        const pc = postcodeFromStripeSession(session, o.ship_house_number)
        if (pc) patch.ship_postcode = pc
      } catch {
        // Stripe unavailable: leave it flagged for a human.
      }
    }

    if (Object.keys(patch).length) {
      const { error } = await supabase.from('customer_window_orders').update(patch).eq('id', o.id)
      if (!error) Object.assign(o, patch)
    }
  }
}
