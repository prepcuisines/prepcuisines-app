// The discount on a new customer's first Subscribe & Save order: 40% normally,
// 50% while the New Year Sale is on. Everything that charges or shows this
// offer reads it from here, so the website and the checkout always agree.
//
// The sale starts and ends by itself at the times below. To change it, edit the
// times; after it ends this file just returns 40 again.
//
// It's for new customers only. Returning, cancelled and existing subscribers
// are priced by lib/discount-rate.ts and are not affected.

export const STANDARD_FIRST_ORDER_PERCENT = 40
export const SALE_FIRST_ORDER_PERCENT = 50

// UK time (GMT in winter, so the same as UTC).
export const SALE_STARTS_AT = '2026-12-26T00:00:00Z' // Sat 26 Dec 2026, midnight
export const SALE_ENDS_AT = '2027-01-07T20:00:00Z' // Thu 7 Jan 2027, 8pm
export const SALE_ENDS_LABEL = '7 January' // shown to customers; keep in step with SALE_ENDS_AT

export function isNewYearSale(now: Date = new Date()): boolean {
  const t = now.getTime()
  return t >= new Date(SALE_STARTS_AT).getTime() && t < new Date(SALE_ENDS_AT).getTime()
}

export function firstOrderPercent(now: Date = new Date()): number {
  return isNewYearSale(now) ? SALE_FIRST_ORDER_PERCENT : STANDARD_FIRST_ORDER_PERCENT
}

// What the customer pays as a fraction of the menu price (0.6 = 40% off).
export function firstOrderRate(isNewCustomer: boolean, now: Date = new Date()): number {
  return 1 - (isNewCustomer ? firstOrderPercent(now) : STANDARD_FIRST_ORDER_PERCENT) / 100
}
