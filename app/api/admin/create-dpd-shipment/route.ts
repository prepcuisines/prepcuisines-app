import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createDomesticShipment, getNetworkCodeForDeliveryDay } from '@/lib/dpd'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

function isAuthorized(req: NextRequest) {
  const session = req.cookies.get('pc_admin_session')?.value
  return !!session && session === process.env.ADMIN_SESSION_SECRET
}

// prepcuisines' own kitchen — the collection address for every shipment.
const COLLECTION_ADDRESS = {
  countryCode: 'GB',
  street: 'Sun Street',
  town: 'Stoke-on-Trent',
  postcode: 'ST1 4JR',
  organisation: 'prepcuisines',
}

// Confirmed per-item weights (kg), packaged. Doesn't include box/ice pack
// packaging weight — flagged separately, not included here yet.
const WEIGHT_BY_CATEGORY: Record<string, number> = {
  meal: 0.35,
  dessert: 0.2,
  breakfast: 0.3,
}

async function calculateOrderWeight(
  items: { name: string; qty: number }[]
): Promise<number> {
  const { data: menuItems } = await supabase.from('menu_items').select('name, category')

  const categoryByName = new Map<string, string>()
  for (const mi of menuItems || []) {
    categoryByName.set(mi.name.toLowerCase(), mi.category)
  }

  let totalKg = 0
  for (const item of items) {
    if (!item.name || item.name === 'Delivery') continue
    const category = categoryByName.get(item.name.toLowerCase())
    const perItemKg = (category && WEIGHT_BY_CATEGORY[category]) || WEIGHT_BY_CATEGORY.meal
    totalKg += perItemKg * (item.qty || 1)
  }

  return Math.round(totalKg * 100) / 100
}

const FALLBACK_EMAIL = 'info@prepcuisines.co.uk'
const FALLBACK_PHONE = '07898730626'

const looksLikeEmail = (v: string | null | undefined) => !!v && /^\S+@\S+\.\S+$/.test(v.trim())

// UK numbers to 07... form: +44 7... / 44 7... / 7... (missing leading 0) all become 07...
function normalisePhone(raw: string | null | undefined): string {
  const digits = (raw || '').replace(/[^\d+]/g, '')
  if (!digits || looksLikeEmail(raw)) return ''
  if (digits.startsWith('+44')) return '0' + digits.slice(3)
  if (digits.startsWith('44') && digits.length >= 12) return '0' + digits.slice(2)
  if (/^[1-9]\d{9}$/.test(digits)) return '0' + digits
  return digits.slice(0, 15)
}

// Deliberately a manual, per-order action — not automatic — since this
// creates a REAL shipment through Live DPD credentials, and DPD requires
// formal sign-off on label output before live shipping is fully approved.
export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Not authorized' }, { status: 401 })
  }

  const { orderId, forceNew } = await req.json()
  if (!orderId) {
    return NextResponse.json({ error: 'Missing orderId' }, { status: 400 })
  }

  const { data: order, error } = await supabase
    .from('customer_window_orders')
    .select(
      'id, customer_id, delivery_day, items, ship_full_name, ship_phone, ship_email, ship_house_number, ship_street, ship_postcode, delivery_instructions, dpd_shipment_id, dpd_consignment_number, menu_windows(delivery_day, week_start_date)'
    )
    .eq('id', orderId)
    .maybeSingle()

  if (error || !order) {
    return NextResponse.json({ error: error?.message || 'Order not found' }, { status: 404 })
  }

  if (order.dpd_shipment_id && !forceNew) {
    // Idempotent: the shipment already exists (a real, billable booking) —
    // never create a second one, just hand back the existing details so
    // callers can proceed straight to fetching its label.
    // forceNew is the one exception: used when DPD reports the stored
    // shipment no longer exists (expired/swept), so a fresh one is needed.
    return NextResponse.json({
      success: true,
      alreadyExisted: true,
      shipmentId: order.dpd_shipment_id,
      consignmentNumber: order.dpd_consignment_number,
    })
  }

  // Some orders (older manual entries) have no delivery_day stored —
  // fall back to the day from their linked menu window.
  const windowDay = (order as any).menu_windows?.delivery_day || ''
  const effectiveDay = order.delivery_day || windowDay

  const networkCode = getNetworkCodeForDeliveryDay(effectiveDay || '')
  if (!networkCode) {
    return NextResponse.json(
      { error: `No confirmed DPD service for delivery day: ${effectiveDay || 'null'}` },
      { status: 400 }
    )
  }

  if (!order.ship_postcode || !order.ship_full_name) {
    return NextResponse.json(
      { error: 'Order is missing a delivery name or postcode' },
      { status: 400 }
    )
  }

  // Email for DPD's tracking notifications: the order's own email, else the customer's
  // profile email, else the shop address. An email saved in the phone field counts too.
  let profile: { email?: string | null; phone?: string | null } | null = null
  if (order.customer_id) {
    const { data } = await supabase
      .from('customer_profiles')
      .select('email, phone')
      .eq('id', order.customer_id)
      .maybeSingle()
    profile = data
  }
  const deliveryEmail =
    [order.ship_email, order.ship_phone, profile?.email].find((v) => looksLikeEmail(v))?.trim() ||
    FALLBACK_EMAIL
  const deliveryPhone =
    normalisePhone(order.ship_phone) || normalisePhone(profile?.phone) || FALLBACK_PHONE

  const calculatedWeight = await calculateOrderWeight(order.items || [])
  // Minimum of 0.5kg so an empty/edge-case order doesn't get sent as
  // effectively weightless.
  const totalWeight = Math.max(calculatedWeight, 0.5)

  // Per DPD depot guidance: shipments/labels are only valid for 24 HOURS
  // from creation and must be redone if older. So the correct stamp is
  // simply "now", and labels must be printed on collection day (day-of),
  // never days in advance. Early-hours same-day creates (~3am) can be
  // rejected as "date unavailable"; daytime same-day is the working path.
  const shipmentDate = new Date()

  const result = await createDomesticShipment(
    {
      shipmentDate: shipmentDate.toISOString(),
      numberOfParcels: 1,
      totalWeight,
      networkCode,
      collectionAddress: COLLECTION_ADDRESS,
      deliveryAddress: {
        countryCode: 'GB',
        street: `${order.ship_house_number || ''} ${order.ship_street || ''}`.trim().slice(0, 35),
        town: (order.ship_street || '').slice(0, 35),
        postcode: order.ship_postcode,
      },
      deliveryContact: {
        contactName: (order.ship_full_name || '').slice(0, 35),
        // DPD only accepts digits with an optional leading + — strip
        // spaces, brackets, and dashes that are otherwise fine to store
        // normally.
        telephone: deliveryPhone,
      },
      deliveryEmail,
      deliveryMobile: /^07\d{9}$/.test(deliveryPhone) ? deliveryPhone : undefined,
      // DPD rejects this field past some undocumented length - no official
      // number found, but a 61-character instruction has failed with
      // "maximum length exceeded" before, so keeping this conservative.
      deliveryInstructions: order.delivery_instructions
        ? order.delivery_instructions.slice(0, 45)
        : undefined,
      shippingRef1: order.id.slice(0, 25),
    },
    'live'
  )

  if (!result.success) {
    return NextResponse.json(
      { error: `${result.error} (tried shipment date ${shipmentDate.toISOString().slice(0, 10)})` },
      { status: 500 }
    )
  }

  await supabase
    .from('customer_window_orders')
    .update({
      dpd_shipment_id: result.shipmentId,
      dpd_consignment_number: result.consignmentNumber,
      dpd_label_html: null, // new shipment → old saved label is stale
    })
    .eq('id', orderId)

  return NextResponse.json({
    success: true,
    shipmentId: result.shipmentId,
    consignmentNumber: result.consignmentNumber,
    parcelNumbers: result.parcelNumbers,
  })
}
