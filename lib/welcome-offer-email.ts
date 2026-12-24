import { firstOrderPercent, isNewYearSale } from './first-order-offer'
import { isPancakeOfferActive, PANCAKE_NEW_CUSTOMER_PRICE } from './new-customer-offer'

// The one email someone gets after giving their email in the website popup:
// their offer, what it saves them, what the food is and how it works.
//
// The percentage, prices and deadline follow the live offer, so this is right
// before, during and after the New Year Sale without being edited.

const money = (n: number) => `&pound;${n.toFixed(2)}`
const whole = (n: number) => (Number.isInteger(n) ? `&pound;${n}` : money(n))

// Worked example used for the savings: 6 meals at the standard £8.
const BOX_MEALS = 6
const MEAL_PRICE = 8
const NEXT_ORDERS = 5
const NEXT_ORDERS_PERCENT = 20

export function buildWelcomeOfferEmail(unsubscribeUrl: string, siteUrl: string, now: Date = new Date()) {
  const percent = firstOrderPercent(now)
  const sale = isNewYearSale(now)
  const pancakes = isPancakeOfferActive(now)
  const firstPrice = (price: number) => Math.round(price * (100 - percent)) / 100

  const box = BOX_MEALS * MEAL_PRICE
  const firstSaving = (box * percent) / 100
  const laterSaving = (box * NEXT_ORDERS_PERCENT * NEXT_ORDERS) / 100

  const G = '#1a2e1a'
  const GOLD = '#c9a84c'
  const CREAM = '#f5f0e8'
  const RED = '#c4161c'
  // During the sale the top of the email is red so it stands out in the inbox.
  const TOP = sale ? RED : G
  const SERIF = "Georgia,'Times New Roman',serif"
  const SANS = 'Helvetica,Arial,sans-serif'
  const menu = `${siteUrl}/menu`

  const button = (label: string) => `<table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:${GOLD};border-radius:40px;">
      <a href="${menu}" style="display:inline-block;padding:17px 38px;font-family:${SANS};font-size:16px;font-weight:800;color:${G};text-decoration:none;">${label}</a>
    </td></tr></table>`

  const dish = (img: string, name: string, line: string, was: number, price: number) => `<td class="dish" valign="top" width="50%" style="padding:0 7px 14px;">
        <a href="${menu}" style="text-decoration:none;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:12px;overflow:hidden;">
          <tr><td style="line-height:0;"><img alt="${name}" src="${siteUrl}/${img}" width="255" style="display:block;width:100%;height:auto;border:0;"/></td></tr>
          <tr><td style="padding:13px 14px 15px;font-family:${SANS};">
            <p style="margin:0 0 4px;font-size:15px;font-weight:700;line-height:1.3;color:${G};">${name}</p>
            <p style="margin:0 0 8px;font-size:13px;color:#666666;">${line}</p>
            <p style="margin:0;font-size:15px;color:${G};"><span style="text-decoration:line-through;color:#8a8a8a;">${money(was)}</span>&nbsp; <strong>${money(price)}</strong></p>
          </td></tr>
        </table></a>
      </td>`

  const reason = (title: string, text: string) => `<tr><td style="padding:0 0 20px;font-family:${SANS};">
        <p style="margin:0 0 5px;font-family:${SERIF};font-weight:bold;font-size:21px;line-height:1.25;color:${G};">${title}</p>
        <p style="margin:0;font-size:15px;line-height:1.6;color:#444444;">${text}</p>
      </td></tr>`

  const step = (n: number, text: string) => `<tr><td width="46" valign="top" style="padding:0 0 16px;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="32" height="32" style="width:32px;height:32px;background:${GOLD};border-radius:16px;font-family:${SANS};font-size:15px;font-weight:800;color:${G};">${n}</td></tr></table></td><td valign="top" style="padding:5px 0 16px;font-family:${SANS};font-size:15px;line-height:1.5;color:${CREAM};">${text}</td></tr>`

  const subject = sale
    ? `🔥 Our biggest sale ever: ${percent}% off your first order`
    : `Your ${percent}% off is saved. Here's what you'll save`

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>Your ${percent}% off is saved</title>
<style>
@media only screen and (max-width:560px){
  .pad{padding-left:22px !important;padding-right:22px !important;}
  .big{font-size:78px !important;}
  .dish{padding:0 5px 12px !important;}
}
</style></head>
<body style="margin:0;padding:0;background:${CREAM};">
<div style="display:none;max-height:0;overflow:hidden;">${sale ? 'Your 50% off is saved, but only until 8pm on Thursday 7 January. ' : ''}6 meals for ${whole(box - firstSaving)} instead of ${whole(box)}. No food shop, no cooking, no washing up.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:${CREAM};"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">

  <tr><td align="center" style="background:${TOP};border-radius:14px 14px 0 0;padding:26px 30px 8px;"><img alt="prepcuisines" src="${siteUrl}/logo-email.png" width="150" style="display:block;height:auto;margin:0 auto;border:0;"/></td></tr>

  ${sale ? `<tr><td class="pad" align="center" style="background:${TOP};padding:18px 36px 34px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td style="background:#ffffff;border-radius:30px;padding:8px 18px;font-family:${SANS};font-size:13px;font-weight:800;letter-spacing:.1em;color:${RED};">OUR BIGGEST SALE EVER</td></tr></table>
    <p class="big" style="margin:14px 0 0;font-family:${SERIF};font-weight:bold;font-size:110px;line-height:1;color:#ffffff;">${percent}%</p>
    <h1 style="margin:2px 0 12px;font-family:${SERIF};font-weight:normal;font-size:32px;line-height:1.2;color:#ffffff;">off your first order</h1>
    <p style="margin:0 0 24px;font-family:${SANS};font-size:16px;line-height:1.6;color:#ffe3e3;">Your discount is saved. Chef-made meals delivered to your door, from ${money(firstPrice(MEAL_PRICE))} each. Ends <strong style="color:#ffffff;">8pm on Thursday 7 January</strong>.</p>
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#ffffff;border-radius:40px;">
      <a href="${menu}" style="display:inline-block;padding:17px 38px;font-family:${SANS};font-size:16px;font-weight:800;color:${RED};text-decoration:none;">Get my ${percent}% off</a>
    </td></tr></table>
  </td></tr>` : `<tr><td class="pad" align="center" style="background:${G};padding:18px 36px 32px;">
    <p class="big" style="margin:0;font-family:${SERIF};font-weight:bold;font-size:96px;line-height:1;color:${GOLD};">${percent}%</p>
    <h1 style="margin:4px 0 12px;font-family:${SERIF};font-weight:normal;font-size:30px;line-height:1.2;color:${CREAM};">off your first box is saved.</h1>
    <p style="margin:0 0 22px;font-family:${SANS};font-size:16px;line-height:1.6;color:#e8dfc9;">A week of proper dinners, cooked by chefs and delivered to your door. All you do is heat them up.</p>
    ${button(`Get my ${percent}% off`)}
  </td></tr>`}

  <tr><td style="line-height:0;"><a href="${menu}"><img alt="Turkish beef pasta with garlic yoghurt and tomatoes" src="${siteUrl}/email-welcome-hero.jpg" width="600" style="display:block;width:100%;height:auto;border:0;"/></a></td></tr>

  <tr><td class="pad" align="center" style="background:${GOLD};padding:28px 36px 30px;">
    <p style="margin:0 0 14px;font-family:${SERIF};font-weight:bold;font-size:26px;line-height:1.2;color:${G};">Here's what you'll save</p>
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:440px;font-family:${SANS};font-size:16px;line-height:1.4;color:${G};">
      <tr><td style="padding:10px 0;border-bottom:1px solid rgba(26,46,26,0.25);">Your first 6 meals<br/><span style="font-size:14px;">${money(box - firstSaving)} instead of ${money(box)}</span></td><td align="right" valign="top" style="padding:10px 0;border-bottom:1px solid rgba(26,46,26,0.25);font-weight:800;">${money(firstSaving)}</td></tr>
      <tr><td style="padding:10px 0;border-bottom:1px solid rgba(26,46,26,0.25);">Your next 5 boxes<br/><span style="font-size:14px;">${NEXT_ORDERS_PERCENT}% off each one</span></td><td align="right" valign="top" style="padding:10px 0;border-bottom:1px solid rgba(26,46,26,0.25);font-weight:800;">${money(laterSaving)}</td></tr>
      <tr><td style="padding:14px 0 0;font-weight:800;font-size:18px;">Total saved</td><td align="right" style="padding:14px 0 0;font-family:${SERIF};font-weight:bold;font-size:32px;">${money(firstSaving + laterSaving)}</td></tr>
    </table>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:34px 36px 14px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%">
      ${reason('Get around 5 hours of your week back', "No food shop, no chopping, no cooking and no pans to wash. Dinner is ready in minutes.")}
      ${reason('Stop paying for takeaways', `When there's a proper meal in the fridge from ${money(firstPrice(MEAL_PRICE))}, you don't need to order in.`)}
      ${reason('Eat well without thinking about it', 'Big protein, real ingredients, halal, and the calories and macros on every meal. Up to 80g of protein in one meal.')}
      ${reason('No commitment', 'Skip a week, change your meals or cancel any time from your account. No phone calls.')}
    </table>
  </td></tr>

  <tr><td style="background:${CREAM};padding:32px 14px 14px;">
    <p style="margin:0 0 18px;text-align:center;font-family:${SERIF};font-weight:bold;font-size:26px;line-height:1.2;color:${G};">What you could be eating</p>
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      ${dish('email-welcome-rigatoni.jpg', 'Peri Rosa Chicken Rigatoni', '50g protein, 528 calories', 8, firstPrice(8))}
      ${dish('email-welcome-butter.jpg', 'Butter Chicken With Rice', '77g protein, 832 calories', 8, firstPrice(8))}
    </tr><tr>
      ${dish('email-welcome-cajun.jpg', 'Cajun Chicken Pasta', '59g protein, 541 calories', 8, firstPrice(8))}
      ${
        pancakes
          ? dish('email-pancakes.jpg', 'Protein Pancakes', 'New customers, until 7 January', 4.49, PANCAKE_NEW_CUSTOMER_PRICE)
          : dish('email-oats.jpg', 'Overnight Oats', '21g protein, three flavours', 4.99, firstPrice(4.99))
      }
    </tr></table>
    <p style="margin:2px 0 14px;text-align:center;font-family:${SANS};font-size:13px;color:#666666;">Prices are for your first box. The menu changes every week.</p>
  </td></tr>

  <tr><td class="pad" align="center" style="background:#ffffff;padding:30px 36px 30px;">
    <p style="margin:0 0 10px;font-family:${SERIF};font-style:italic;font-size:20px;line-height:1.45;color:${G};">&ldquo;It has been an absolute game changer for me and my family. Food and service is brilliant.&rdquo;</p>
    <p style="margin:0;font-family:${SANS};font-size:14px;color:#666666;">Jack Tomlinson, Google review</p>
  </td></tr>

  <tr><td class="pad" style="background:${G};padding:34px 36px 12px;">
    <p style="margin:0 0 20px;text-align:center;font-family:${SERIF};font-weight:bold;font-size:26px;line-height:1.2;color:${CREAM};">How to get your ${percent}% off</p>
    <table border="0" cellpadding="0" cellspacing="0" width="100%">
      ${step(1, '<strong>Pick your meals.</strong> Order by Thursday 8pm for Sunday, or Sunday 8pm for Wednesday.')}
      ${step(2, `<strong>Choose Subscribe and save at checkout.</strong> The ${percent}% comes off by itself, so there's no code to enter.`)}
      ${step(3, '<strong>We cook it fresh and bring it to you chilled.</strong> Never frozen, and delivered across the UK.')}
    </table>
  </td></tr>

  <tr><td class="pad" align="center" style="background:${G};padding:14px 36px 38px;">
    ${button(`Get my ${percent}% off`)}
    ${sale ? `<p style="margin:16px 0 0;font-family:${SANS};font-size:15px;font-weight:700;color:${GOLD};">Ends Thursday 7 January, 8pm</p>` : ''}
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:28px 36px 28px;font-family:${SANS};font-size:15px;line-height:1.7;color:#333333;">
    <p style="margin:0;">Hope to feed you soon,<br/><strong>Bukr</strong>, prepcuisines</p>
    <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#777777;">The ${percent}% is for new customers, off your first Subscribe and save order. It then renews weekly, with 20% off your next 5 orders, until you skip or cancel. Savings are worked out on 6 meals at &pound;8. Some meals cost a little more. Delivery is charged separately and isn't discounted.</p>
  </td></tr>

  <tr><td align="center" style="background:${G};border-radius:0 0 14px 14px;padding:22px 30px;font-family:${SANS};font-size:11px;line-height:1.8;color:rgba(245,240,232,0.6);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>You're getting this because you asked for the offer on our website. <a href="${unsubscribeUrl}" style="color:rgba(245,240,232,0.85);">Unsubscribe</a>
  </td></tr>

</table>
</td></tr></table>
</body></html>`

  return { subject, html }
}
