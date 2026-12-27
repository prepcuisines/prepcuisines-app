// "Reward unlocked" email. One design, three versions:
//   dessert  - their next box is box 4 (free dessert)
//   delivery - their next box is box 8 (free delivery)
//   both     - the one-off catch-up for customers already past box 8
// Free delivery goes on by itself. The dessert contains peanuts, so the customer
// ticks a box at checkout to add it, and its allergens are always shown.

export type RewardEmailKind = 'dessert' | 'delivery' | 'both'

const COPY: Record<RewardEmailKind, { subject: string; preheader: string; big: string; line: string; boxes: number }> = {
  dessert: {
    subject: 'Reward unlocked: Free dessert',
    preheader: "Tick the box at checkout to add it to your next order.",
    big: 'Free dessert',
    line: "Your next box is your 4th, so there's a dessert waiting for you, on us.",
    boxes: 4,
  },
  delivery: {
    subject: 'Reward unlocked: Free delivery',
    preheader: "Automatically added to your next order.",
    big: 'Free delivery',
    line: "Your next box is your 8th, so we're covering the delivery.",
    boxes: 8,
  },
  both: {
    subject: 'Rewards unlocked: Free dessert + Free delivery',
    preheader: "Both are waiting for your next order.",
    big: 'Free dessert + Free delivery',
    line: "You've had 8 or more boxes with us, so your next one comes with both, on us.",
    boxes: 8,
  },
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function buildRewardEmail(o: {
  kind: RewardEmailKind
  firstName?: string | null
  unsubscribeUrl: string
  dessertName?: string
  dessertAllergens?: string
  /** What this customer normally pays for delivery (£2.99 Stoke, £9.99 elsewhere). */
  normalDeliveryFee?: number
}) {
  const c = COPY[o.kind]
  const G = '#1a2e1a', C = '#f5f0e8', GOLD = '#c9a84c'
  const SERIF = "Georgia,'Times New Roman',serif", SANS = 'Helvetica,Arial,sans-serif'
  const SITE = 'https://www.prepcuisines.co.uk'
  const name = esc((o.firstName || '').trim().split(' ')[0] || 'there')
  const hasDessert = o.kind !== 'delivery'
  const cells = Array.from({ length: 8 }, (_, i) => {
    const n = i + 1
    const on = n <= c.boxes
    const prize = n === 4 || n === 8
    return `<td width="12.5%" style="padding:0 3px;"><table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td align="center" height="38" style="height:38px;background:${on ? (prize ? GOLD : C) : '#2f4a30'};border-radius:10px;font-family:${SANS};font-size:15px;font-weight:800;color:${on ? G : '#b9c7b4'};">${n}</td></tr></table></td>`
  }).join('')
  const row = (title: string, text: string) => `<tr><td style="padding:16px 0;border-bottom:1px solid #e8e0d0;font-family:${SANS};"><p style="margin:0 0 4px;font-size:17px;font-weight:800;line-height:1.35;color:${G};">${title}</p><p style="margin:0;font-size:15px;line-height:1.6;color:#444444;">${text}</p></td></tr>`

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>${c.subject}</title>
<style>@media only screen and (max-width:560px){.pad{padding-left:22px !important;padding-right:22px !important;}.big{font-size:42px !important;}}</style></head>
<body style="margin:0;padding:0;background:${C};">
<div style="display:none;max-height:0;overflow:hidden;">${c.preheader}</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:${C};"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">
  <tr><td align="center" style="background:${G};border-radius:14px 14px 0 0;padding:28px 30px 0;"><img alt="prepcuisines" src="${SITE}/logo-email.png" width="150" style="display:block;height:auto;margin:0 auto;border:0;"/></td></tr>
  <tr><td class="pad" align="center" style="background:${G};padding:34px 36px 36px;">
    <p style="margin:0 0 12px;font-family:${SANS};font-size:16px;font-weight:700;color:#ffffff;">${o.kind === 'both' ? 'Rewards' : 'Reward'} unlocked, ${name}</p>
    <h1 class="big" style="margin:0 0 16px;font-family:${SERIF};font-weight:bold;font-size:54px;line-height:1.08;color:#ffffff;">${c.big}</h1>
    <p style="margin:0 0 26px;font-family:${SANS};font-size:17px;line-height:1.55;color:${C};">${c.line}</p>
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:440px;"><tr>${cells}</tr></table>
    <p style="margin:12px 0 0;font-family:${SANS};font-size:14px;line-height:1.5;color:#d5dccf;">Box 4: Free dessert &nbsp;&middot;&nbsp; Box 8: Free delivery</p>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:18px 36px 32px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%">
      ${o.kind !== 'dessert' ? row('Your delivery: Free', `Automatically added to your order.${o.normalDeliveryFee ? ` Normally &pound;${o.normalDeliveryFee.toFixed(2)}.` : ''}`) : ''}
      ${hasDessert ? row(`Your dessert: ${esc(o.dessertName || '')}`, `Choose your own meals, then tick the box at checkout to add it. If you don't, we'll keep it for your next order.<br/><strong>${esc(o.dessertAllergens || '')}</strong>`) : ''}
    </table>
    <table border="0" cellpadding="0" cellspacing="0" align="center" style="margin-top:28px;"><tr><td align="center" style="background:${G};border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 42px;font-family:${SANS};font-size:17px;font-weight:800;color:#ffffff;text-decoration:none;">Choose my meals</a></td></tr></table>
    <p style="margin:18px 0 0;text-align:center;font-family:${SANS};font-size:14px;line-height:1.7;color:#555555;">Sunday delivery: order by Thursday 8pm<br/>Wednesday delivery: order by Sunday 8pm</p>
    <p style="margin:28px 0 0;font-family:${SANS};font-size:15px;line-height:1.7;color:#333333;">Thank you for sticking with us.<br/><strong>Bukr</strong>, prepcuisines</p>
  </td></tr>
  <tr><td align="center" style="background:${G};border-radius:0 0 14px 14px;padding:22px 30px;font-family:${SANS};font-size:12px;line-height:1.8;color:#c3cdbd;">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/><a href="${o.unsubscribeUrl}" style="color:#ffffff;">Unsubscribe</a>
  </td></tr>
</table></td></tr></table></body></html>`
  return { subject: c.subject, html }
}
