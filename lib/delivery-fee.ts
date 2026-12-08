// Single source of truth for what customers are charged for delivery.
// (DPD's own cost to us is separate and lives in the admin cost panels.)
export const LOCAL_DELIVERY_FEE = 2.99 // ST postcodes
export const NATIONWIDE_DELIVERY_FEE = 9.99 // everywhere else

export function isStokePostcode(postcode: string | null | undefined): boolean {
  return (postcode || '').trim().toUpperCase().replace(/\s/g, '').startsWith('ST')
}

export function deliveryFeeFor(postcode: string | null | undefined): number {
  return isStokePostcode(postcode) ? LOCAL_DELIVERY_FEE : NATIONWIDE_DELIVERY_FEE
}
