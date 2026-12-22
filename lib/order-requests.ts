// Shared rules and wording for order problem requests (cancel / refund /
// dispute). Used by the customer API, the admin API and the pages.

export const REASONS = {
  cancel: 'I want to cancel this order',
  missing: 'Something was missing or wrong',
  damaged: 'My food arrived damaged or warm',
  late: "My delivery was late or didn't arrive",
  other: 'Something else',
} as const
export type Reason = keyof typeof REASONS
export const isReason = (v: unknown): v is Reason => typeof v === 'string' && v in REASONS

export type RequestStatus = 'open' | 'approved' | 'declined' | 'disputed' | 'closed'

export const STATUS_LABELS: Record<RequestStatus, string> = {
  open: 'Received',
  approved: 'Refund approved',
  declined: 'Declined',
  disputed: 'Dispute under review',
  closed: 'Closed',
}

// Requests that still need an answer from the team.
export const WAITING: RequestStatus[] = ['open', 'disputed']

// The last moment a customer can still cancel for free: 30 minutes after the
// delivery's real cutoff (the same rule the auto-fill cancel button uses).
// Falls back to 3 hours after the order was created if the window is missing.
export function graceDeadlineMs(order: {
  created_at: string
  menu_windows?: { cutoff_datetime: string | null } | { cutoff_datetime: string | null }[] | null
}): number {
  const mw = Array.isArray(order.menu_windows) ? order.menu_windows[0] : order.menu_windows
  const cutoff = mw?.cutoff_datetime
  return cutoff
    ? new Date(cutoff).getTime() + 30 * 60 * 1000
    : new Date(order.created_at).getTime() + 3 * 60 * 60 * 1000
}

export function deadlineText(ms: number): string {
  const d = new Date(ms)
  const day = d.toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long' })
  const time = d
    .toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(':00', '')
    .replace(' ', '')
  return `${day} at ${time}`
}

export const firstNameOf = (full: string | null | undefined) => (full || '').trim().split(/\s+/)[0] || 'there'

// One-click answer for a cancellation asked for after the grace period.
export function graceDeclineMessage(firstName: string, orderNumber: number | null, deadline: string) {
  const ref = orderNumber != null ? `#PC-${orderNumber}` : 'your order'
  return `Hi ${firstName}, thank you for getting in touch about ${ref}.

Unfortunately we can't cancel or refund this order. The free cancellation period for this delivery ended on ${deadline}. Your meals are cooked fresh to order, and by then preparation had already begun, which is covered in our terms.

If you think we've got this wrong, you can dispute this decision from this page and our team will review it within 48 hours.

Thank you,
prepcuisines`
}

export function finalDeclineMessage(firstName: string, orderNumber: number | null) {
  const ref = orderNumber != null ? `#PC-${orderNumber}` : 'your order'
  return `Hi ${firstName}, thank you for asking us to look at ${ref} again.

We've reviewed your dispute carefully, and unfortunately our decision stays the same, so we can't refund this order. We're sorry this isn't the answer you were hoping for.

Thank you,
prepcuisines`
}

export function approveMessage(firstName: string, orderNumber: number | null, amount: number) {
  const ref = orderNumber != null ? `#PC-${orderNumber}` : 'your order'
  return `Hi ${firstName}, thank you for your patience about ${ref}.

We've approved a refund of £${amount.toFixed(2)}. It goes back to the card you paid with and can take 5 to 10 working days to show in your account.

Thank you,
prepcuisines`
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function shell(inner: string) {
  const G = '#1a2e1a'
  const CREAM = '#f5f0e8'
  const SANS = "'Helvetica Neue',Helvetica,Arial,sans-serif"
  const SERIF = "Georgia,'Times New Roman',serif"
  return `<div style="background:${CREAM};padding:24px 12px;font-family:${SANS};color:${G}">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:12px;padding:28px 28px 24px">
    <p style="margin:0 0 18px;font-family:${SERIF};font-size:22px">prepcuisines</p>
    ${inner}
    <p style="margin:24px 0 0;font-size:12px;color:#6b7a6b">prepcuisines · 102A Sun Street, Stoke-on-Trent, ST1 4JR</p>
  </div>
</div>`
}

const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || 'https://prepcuisines.co.uk'

// Sent once, when a customer raises a request.
export function receivedEmail(firstName: string, requestNumber: number, requestId: string) {
  return {
    subject: `We've received your request #${requestNumber}`,
    html: shell(`<p style="font-size:16px;line-height:1.6">Hi ${esc(firstName)},</p>
    <p style="font-size:16px;line-height:1.6">Thank you for raising this. Our team will be on it shortly to get it resolved, and we'll reply within 48 hours.</p>
    <p style="font-size:16px;line-height:1.6">You can follow your request and add details any time here:</p>
    <p><a href="${siteUrl()}/order-history/request?id=${requestId}" style="display:inline-block;background:#1a2e1a;color:#f5f0e8;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">View request #${requestNumber}</a></p>`),
  }
}

// Sent when the team answers or replies. It only points them back to the page.
export function updateEmail(firstName: string, requestNumber: number, requestId: string) {
  return {
    subject: `An update on your request #${requestNumber}`,
    html: shell(`<p style="font-size:16px;line-height:1.6">Hi ${esc(firstName)},</p>
    <p style="font-size:16px;line-height:1.6">There's an update on your request. You can read it here:</p>
    <p><a href="${siteUrl()}/order-history/request?id=${requestId}" style="display:inline-block;background:#1a2e1a;color:#f5f0e8;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">View request #${requestNumber}</a></p>`),
  }
}

export const REQUEST_PHOTO_BUCKET = 'request-photos'
