// Marketing email templates for the batch sender. Each is a complete HTML
// email with two placeholders filled per recipient:
//   {{first_name}}      - recipient's first name, or "Me" if unknown
//   {{unsubscribe_url}} - signed one-click unsubscribe link
//   {{time_left}}       - "9 hours" / "1 hour" until the Wednesday cutoff (Sunday 8pm), at send time
//   {{time_left_headline}} - "Less than 9 hours left" (or the plain deadline if it isn't cutoff day)
// To add a new campaign, add an entry here.

import { timeLeftText } from './cutoff-time'

export type CampaignTemplate = {
  key: string
  name: string
  defaultSubject: string
  // Which audience this email is written for, so the admin can warn if
  // it's sent to the wrong group (e.g. a 40%-off email to past customers).
  intendedFor: 'not_subscribed' | 'leads_never_ordered' | 'past_customers' | 'subscribers' | 'cancelled_40' | 'cancelled_20' | 'cancelled_pre_nov_40' | 'cancelled_pre_nov_20' | 'any'
  // Used for {{first_name}} when we don't know someone's name.
  nameFallback?: string
  html: string
}

// Plain, personal-looking email (like a message from Bukr) - tends to land
// in the main inbox rather than Promotions.
const plain = (paragraphs: string[]) => `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#ffffff;">
<div style="font-family:-apple-system,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1a1a1a;max-width:480px;margin:0 auto;padding:24px 16px;">
${paragraphs.map((p) => `  <p style="margin:0 0 16px;">${p}</p>`).join('\n')}
  <p style="margin:24px 0 0;font-size:12px;color:#888888;">STOP: <a href="{{unsubscribe_url}}" style="color:#888888;">unsubscribe</a></p>
</div>
</body></html>`

const CUTOFFS = 'Sunday delivery: order by Thursday 8pm<br/>Wednesday delivery: order by Sunday 8pm'
const ORDER_LINK = 'Order here: <a href="https://prepcuisines.co.uk/menu" style="color:#1a2e1a;font-weight:600;">prepcuisines.co.uk/menu</a>'


// New Year Sale emails for leads (people who gave their email but never
// subscribed). Red top so they stand out in the inbox; 50% off the first order.
const saleLeads = (o: { preheader: string; kicker: string; headline: string; intro: string; hero: string; heroAlt: string; urgency: string; button: string }) => {
  const R = '#c4161c', G = '#1a2e1a', C = '#f5f0e8', GOLD = '#c9a84c'
  const SERIF = "Georgia,'Times New Roman',serif", SANS = 'Helvetica,Arial,sans-serif'
  const SITE = 'https://www.prepcuisines.co.uk', MENU = 'https://prepcuisines.co.uk/menu'
  const btn = (label: string, bg: string, fg: string) => `<table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:${bg};border-radius:40px;"><a href="${MENU}" style="display:inline-block;padding:18px 40px;font-family:${SANS};font-size:17px;font-weight:800;color:${fg};text-decoration:none;">${label}</a></td></tr></table>`
  const dish = (img: string, name: string, line: string, was: string, now: string) => `<td class="dish" valign="top" width="50%" style="padding:0 7px 14px;"><a href="${MENU}" style="text-decoration:none;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:12px;overflow:hidden;"><tr><td style="line-height:0;"><img alt="${name}" src="${SITE}/${img}" width="255" style="display:block;width:100%;height:auto;border:0;"/></td></tr><tr><td style="padding:13px 14px 15px;font-family:${SANS};"><p style="margin:0 0 4px;font-size:15px;font-weight:700;line-height:1.3;color:${G};">${name}</p><p style="margin:0 0 8px;font-size:13px;color:#666666;">${line}</p><p style="margin:0;font-size:15px;color:${G};"><span style="text-decoration:line-through;color:#8a8a8a;">${was}</span>&nbsp; <strong style="color:${R};">${now}</strong></p></td></tr></table></a></td>`
  const step = (n: number, t: string) => `<tr><td width="46" valign="top" style="padding:0 0 16px;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="32" height="32" style="width:32px;height:32px;background:${GOLD};border-radius:16px;font-family:${SANS};font-size:15px;font-weight:800;color:${G};">${n}</td></tr></table></td><td valign="top" style="padding:5px 0 16px;font-family:${SANS};font-size:15px;line-height:1.5;color:${C};">${t}</td></tr>`
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>50% off your first order</title>
<style>@media only screen and (max-width:560px){.pad{padding-left:22px !important;padding-right:22px !important;}.big{font-size:86px !important;}.dish{padding:0 5px 12px !important;}}</style></head>
<body style="margin:0;padding:0;background:${C};">
<div style="display:none;max-height:0;overflow:hidden;">${o.preheader}</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:${C};"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">
  <tr><td align="center" style="background:${R};border-radius:14px 14px 0 0;padding:26px 30px 6px;"><img alt="prepcuisines" src="${SITE}/logo-email.png" width="150" style="display:block;height:auto;margin:0 auto;border:0;"/></td></tr>
  <tr><td class="pad" align="center" style="background:${R};padding:18px 36px 36px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td style="background:#ffffff;border-radius:30px;padding:8px 18px;font-family:${SANS};font-size:13px;font-weight:800;letter-spacing:.1em;color:${R};">${o.kicker}</td></tr></table>
    <p class="big" style="margin:14px 0 0;font-family:${SERIF};font-weight:bold;font-size:110px;line-height:1;color:#ffffff;">50%</p>
    <h1 style="margin:2px 0 12px;font-family:${SERIF};font-weight:normal;font-size:32px;line-height:1.2;color:#ffffff;">${o.headline}</h1>
    <p style="margin:0 0 24px;font-family:${SANS};font-size:16px;line-height:1.6;color:#ffe3e3;">${o.intro}</p>
    ${btn(o.button, '#ffffff', R)}
    <p style="margin:14px 0 0;font-family:${SANS};font-size:14px;font-weight:700;color:#ffffff;">${o.urgency}</p>
  </td></tr>
  <tr><td style="line-height:0;"><a href="${MENU}"><img alt="${o.heroAlt}" src="${SITE}/${o.hero}" width="600" style="display:block;width:100%;height:auto;border:0;"/></a></td></tr>
  <tr><td class="pad" align="center" style="background:${GOLD};padding:28px 36px 30px;">
    <p style="margin:0 0 14px;font-family:${SERIF};font-weight:bold;font-size:26px;line-height:1.2;color:${G};">What 50% off looks like</p>
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:440px;font-family:${SANS};font-size:16px;line-height:1.4;color:${G};">
      <tr><td style="padding:10px 0;border-bottom:1px solid rgba(26,46,26,0.25);">6 meals<br/><span style="font-size:14px;">usually &pound;48.00</span></td><td align="right" valign="top" style="padding:10px 0;border-bottom:1px solid rgba(26,46,26,0.25);font-weight:800;">&pound;24.00</td></tr>
      <tr><td style="padding:10px 0;border-bottom:1px solid rgba(26,46,26,0.25);">10 meals<br/><span style="font-size:14px;">usually &pound;80.00</span></td><td align="right" valign="top" style="padding:10px 0;border-bottom:1px solid rgba(26,46,26,0.25);font-weight:800;">&pound;40.00</td></tr>
      <tr><td style="padding:14px 0 0;font-weight:800;font-size:18px;">Then 20% off</td><td align="right" style="padding:14px 0 0;font-weight:800;font-size:16px;">your next 5 orders</td></tr>
    </table>
  </td></tr>
  <tr><td style="background:${C};padding:32px 14px 14px;">
    <p style="margin:0 0 18px;text-align:center;font-family:${SERIF};font-weight:bold;font-size:26px;line-height:1.2;color:${G};">Meals from &pound;4</p>
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      ${dish('email-dish-rigatoni.jpg', 'Peri Rosa Chicken Rigatoni', '50g protein, 528 calories', '&pound;8.00', '&pound;4.00')}
      ${dish('email-dish-butterchicken.jpg', 'Butter Chicken With Rice', '77g protein, 832 calories', '&pound;8.00', '&pound;4.00')}
    </tr><tr>
      ${dish('email-dish-turkish.jpg', 'Turkish Beef Pasta', 'With garlic yoghurt', '&pound;9.00', '&pound;4.50')}
      ${dish('email-pancakes.jpg', 'Protein Pancakes', 'New customers, until 7 January', '&pound;4.49', '&pound;1.99')}
    </tr></table>
    <p style="margin:2px 0 14px;text-align:center;font-family:${SANS};font-size:13px;color:#666666;">25+ dishes to choose from. The menu changes every week.</p>
  </td></tr>
  <tr><td class="pad" align="center" style="background:#ffffff;padding:30px 36px;">
    <p style="margin:0 0 10px;font-family:${SERIF};font-style:italic;font-size:20px;line-height:1.45;color:${G};">&ldquo;It has been an absolute game changer for me and my family. Food and service is brilliant.&rdquo;</p>
    <p style="margin:0;font-family:${SANS};font-size:14px;color:#666666;">Jack Tomlinson, Google review &middot; Over 60,000 meals sold</p>
  </td></tr>
  <tr><td class="pad" style="background:${G};padding:34px 36px 12px;">
    <p style="margin:0 0 20px;text-align:center;font-family:${SERIF};font-weight:bold;font-size:26px;line-height:1.2;color:${C};">How to get your 50% off</p>
    <table border="0" cellpadding="0" cellspacing="0" width="100%">
      ${step(1, '<strong>Pick your meals.</strong> Order by Thursday 8pm for Sunday, or Sunday 8pm for Wednesday.')}
      ${step(2, "<strong>Choose Subscribe and save at checkout.</strong> The 50% comes off by itself, so there's no code to enter.")}
      ${step(3, '<strong>Heat, eat, done.</strong> Delivered chilled across the UK. Skip or cancel any week.')}
    </table>
  </td></tr>
  <tr><td class="pad" align="center" style="background:${G};padding:14px 36px 38px;">
    ${btn(o.button, R, '#ffffff')}
    <p style="margin:16px 0 0;font-family:${SANS};font-size:15px;font-weight:700;color:${GOLD};">${o.urgency}</p>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:26px 36px;font-family:${SANS};font-size:15px;line-height:1.7;color:#333333;">
    <p style="margin:0;">Hope to feed you soon,<br/><strong>Bukr</strong>, prepcuisines</p>
    <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#777777;">50% off is for new customers, off your first Subscribe and save order placed before 8pm on Thursday 7 January 2027. Your plan then renews weekly with 20% off your next 5 orders, until you skip or cancel. Delivery is charged separately and isn't discounted.</p>
  </td></tr>
  <tr><td align="center" style="background:${R};border-radius:0 0 14px 14px;padding:22px 30px;font-family:${SANS};font-size:11px;line-height:1.8;color:rgba(255,255,255,0.75);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/><a href="{{unsubscribe_url}}" style="color:#ffffff;">Unsubscribe</a>
  </td></tr>
</table></td></tr></table></body></html>`
}

// Cutoff-day emails (Sunday = last orders for Wednesday delivery). The clock
// line is filled in at send time, so sending at 11am says "Less than 9 hours
// left" and sending at 7pm says "Less than 1 hour left".
export const cutoffSale = (o: { audience: 'leads' | 'subscribers'; preheader: string; title: string; day?: string; closes?: string; fineLine?: string }) => {
  const leads = o.audience === 'leads'
  const day = o.day || 'Wednesday', closes = o.closes || 'tonight at 8pm'
  const G = '#1a2e1a', C = '#f5f0e8', R = '#c4161c', GOLD = '#c9a84c'
  const SERIF = "Georgia,'Times New Roman',serif", SANS = 'Helvetica,Arial,sans-serif'
  const SITE = 'https://www.prepcuisines.co.uk', MENU = 'https://prepcuisines.co.uk/menu'
  const btn = (label: string) => `<table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:${R};border-radius:40px;"><a href="${MENU}" style="display:inline-block;padding:18px 42px;font-family:${SANS};font-size:17px;font-weight:800;color:#ffffff;text-decoration:none;">${label}</a></td></tr></table>`
  const dish = (img: string, name: string, line: string) => `<td class="dish" valign="top" width="50%" style="padding:0 6px 12px;"><a href="${MENU}" style="text-decoration:none;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:30px;"><tr><td align="center" style="padding:18px 14px 18px;"><img alt="${name}" src="${SITE}/${img}" width="170" style="display:block;width:100%;max-width:170px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:12px 0 3px;font-family:${SANS};font-size:15px;font-weight:800;line-height:1.3;color:${G};">${name}</p><p style="margin:0;font-family:${SANS};font-size:13px;color:#666666;">${line}</p></td></tr></table></a></td>`
  const perk = (t: string) => `<tr><td style="padding:0 0 10px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#27432a;border-radius:26px;"><tr><td width="50" align="center" valign="middle" style="padding:14px 0 14px 14px;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="28" height="28" style="width:28px;height:28px;background:${GOLD};border-radius:14px;font-family:${SANS};font-size:15px;font-weight:800;color:${G};">&#10003;</td></tr></table></td><td valign="middle" style="padding:14px 20px 14px 10px;font-family:${SANS};font-size:15px;line-height:1.45;color:${C};">${t}</td></tr></table></td></tr>`
  const stat = (n: string, l: string) => `<td align="center" valign="top" width="33%" style="padding:0 4px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:${C};border-radius:26px;"><tr><td align="center" style="padding:16px 6px;"><p style="margin:0;font-family:${SERIF};font-weight:bold;font-size:24px;line-height:1.1;color:${G};">${n}</p><p style="margin:4px 0 0;font-family:${SANS};font-size:12px;line-height:1.35;color:#666666;">${l}</p></td></tr></table></td>`

  const offerBig = leads ? '50% off' : 'Last call'
  const offerLine = leads ? 'your first order' : `for ${day} delivery`
  const plusLine = leads ? 'Plus 20% off your next 5 orders' : ''
  const intro = leads
    ? 'Hey {{first_name}}, our biggest sale ever is still on, but this week&rsquo;s Wednesday delivery closes tonight. Miss the cut-off and your first box won&rsquo;t arrive until the following Sunday.'
    : `Hey {{first_name}}, the cut-off for ${day} delivery is ${closes}. Select your meals before then.`
  const button = leads ? 'Get 50% off now' : 'Select your meals'
  const W = (t: string) => `<strong style="color:#ffffff;">${t}</strong>`
  const perks = leads
    ? [
        `${W('50% off your first order.')} No code. It comes off at checkout.`,
        `${W('20% off your next 5 orders')} once you subscribe.`,
        `${W('Chef-made, delivered chilled')} anywhere in the UK.`,
        `${W('Skip or cancel any week.')} No contract.`,
      ]
    : [
        `${W('New dishes every week.')} 25+ to choose from.`,
        `${W('Chef-made, delivered chilled')} anywhere in the UK.`,
      ]
  const fine = leads
    ? '50% off is for new customers, off your first Subscribe and save order placed before 8pm on Thursday 7 January 2027. Your plan then renews weekly with 20% off your next 5 orders, until you skip or cancel. Wednesday delivery: order by Sunday 8pm.'
    : (o.fineLine || 'Wednesday delivery: order by Sunday 8pm.')

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>${o.title}</title>
<style>@media only screen and (max-width:560px){.pad{padding-left:20px !important;padding-right:20px !important;}.big{font-size:60px !important;}.clock{font-size:14px !important;}.dish{padding:0 5px 12px !important;}.h1{font-size:28px !important;}}</style></head>
<body style="margin:0;padding:0;background:${C};">
<div style="display:none;max-height:0;overflow:hidden;">${o.preheader}</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:${C};"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">
  <tr><td align="center" style="background:${G};border-radius:34px 34px 0 0;padding:28px 30px 4px;"><img alt="prepcuisines" src="${SITE}/logo-email.png" width="150" style="display:block;height:auto;margin:0 auto;border:0;"/></td></tr>
  <tr><td class="pad" align="center" style="background:${G};padding:20px 36px 36px;border-radius:0 0 34px 34px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td class="clock" style="background:${R};border-radius:30px;padding:9px 20px;font-family:${SANS};font-size:15px;font-weight:800;letter-spacing:.03em;color:#ffffff;">{{time_left_headline}} to order for ${day}</td></tr></table>
    <p class="big" style="margin:22px 0 0;font-family:${SERIF};font-weight:bold;font-size:78px;line-height:1;color:${C};">${offerBig}</p>
    <h1 class="h1" style="margin:4px 0 8px;font-family:${SERIF};font-weight:normal;font-size:32px;line-height:1.2;color:${C};">${offerLine}</h1>
    ${plusLine ? `<p style="margin:0 0 20px;font-family:${SANS};font-size:16px;font-weight:700;line-height:1.5;color:${GOLD};">${plusLine}</p>` : ''}
    <p style="margin:${leads ? 0 : 14}px 0 26px;font-family:${SANS};font-size:16px;line-height:1.6;color:#dfe6d8;">${intro}</p>
    ${btn(button)}
    <p style="margin:14px 0 0;font-family:${SANS};font-size:14px;font-weight:700;color:${C};">Orders close ${closes}</p>
  </td></tr>
  <tr><td style="padding:12px 0 0;"><a href="${MENU}"><img alt="A prepcuisines bang bang chicken bowl" src="${SITE}/email-sale-bangbang.jpg" width="600" style="display:block;width:100%;height:auto;border:0;border-radius:34px;"/></a></td></tr>
  <tr><td style="height:12px;line-height:12px;font-size:0;">&nbsp;</td></tr>
  <tr><td class="pad" style="background:${G};padding:30px 22px 20px;border-radius:34px;">
    <p style="margin:0 0 18px;padding:0 10px;font-family:${SERIF};font-weight:bold;font-size:25px;line-height:1.25;color:${C};">${leads ? 'What you get' : 'Before it closes'}</p>
    <table border="0" cellpadding="0" cellspacing="0" width="100%">${perks.map(perk).join('')}</table>
  </td></tr>
  <tr><td style="background:${C};padding:30px 0 10px;">
    <p style="margin:0 0 18px;text-align:center;font-family:${SERIF};font-weight:bold;font-size:25px;line-height:1.2;color:${G};">On the menu this week</p>
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      ${dish('email-dish-rigatoni.jpg', 'Peri Rosa Chicken Rigatoni', '50g protein, 528 calories')}
      ${dish('email-dish-butterchicken.jpg', 'Butter Chicken With Rice', '77g protein, 832 calories')}
    </tr><tr>
      ${dish('email-dish-cajun.jpg', 'Cajun Chicken Pasta with Broccoli', '59g protein, 541 calories')}
      ${dish('email-pancakes.jpg', 'Protein Pancakes', 'Breakfast, ready in 2 minutes')}
    </tr></table>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;border-radius:34px;padding:22px 14px 22px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      ${stat('60,000+', 'meals sold')}
      ${stat('2 years', 'family run in Stoke-on-Trent')}
      ${stat('UK-wide', 'chilled delivery')}
    </tr></table>
  </td></tr>
  <tr><td style="height:12px;line-height:12px;font-size:0;">&nbsp;</td></tr>
  <tr><td class="pad" align="center" style="background:${G};padding:34px 36px 38px;border-radius:34px;">
    <p style="margin:0 0 16px;font-family:${SERIF};font-weight:bold;font-size:24px;line-height:1.25;color:${C};">{{time_left_headline}}</p>
    ${btn(button)}
    ${leads ? `<p style="margin:14px 0 0;font-family:${SANS};font-size:14px;line-height:1.6;color:#dfe6d8;">After 8pm tonight, the next delivery is Sunday&rsquo;s (order by Thursday 8pm).</p>` : ''}
  </td></tr>
  <tr><td style="height:12px;line-height:12px;font-size:0;">&nbsp;</td></tr>
  <tr><td class="pad" style="background:#ffffff;border-radius:34px 34px 0 0;padding:26px 36px;font-family:${SANS};font-size:15px;line-height:1.7;color:#333333;">
    <p style="margin:0;">Hope to feed you soon,<br/><strong>Bukr</strong>, prepcuisines</p>
    <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#777777;">${fine}</p>
  </td></tr>
  <tr><td align="center" style="background:${G};border-radius:0 0 34px 34px;padding:22px 30px;font-family:${SANS};font-size:11px;line-height:1.8;color:rgba(255,255,255,0.75);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/><a href="{{unsubscribe_url}}" style="color:#ffffff;">Unsubscribe</a>
  </td></tr>
</table></td></tr></table></body></html>`
}

// "Welcome back" email for past customers. Two offers: the one-off 40% that is
// waiting on their next order, or 20% off every order until 31 Dec.
const winBackSale = (o: { offer: 'forty' | 'twenty' | 'leads'; preheader: string; title: string }) => {
  const forty = o.offer === 'forty'
  const leads = o.offer === 'leads'
  // One colourway per audience so the three emails don't look alike.
  const T = { G: '#4a1d2c', L: '#62303f', R: '#f08a24', A: '#f4cfa6', soft: '#f1dde2', btnText: '#2a1208' }
  const G = T.G, C = '#f5f0e8', R = T.R, GOLD = T.A
  const SERIF = "Georgia,'Times New Roman',serif", SANS = 'Helvetica,Arial,sans-serif'
  const SITE = 'https://www.prepcuisines.co.uk', MENU = 'https://prepcuisines.co.uk/menu'
  const btn = (label: string) => `<table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:${R};border-radius:40px;"><a href="${MENU}" style="display:inline-block;padding:18px 40px;font-family:${SANS};font-size:17px;font-weight:800;color:${T.btnText};text-decoration:none;">${label}</a></td></tr></table>`
  const gap = '<tr><td style="height:12px;line-height:12px;font-size:0;">&nbsp;</td></tr>'
  const round = (img: string, name: string) => `<td class="dish" valign="top" width="33%" align="center" style="padding:0 5px;"><a href="${MENU}" style="text-decoration:none;"><img alt="${name}" src="${SITE}/${img}" width="150" style="display:block;width:100%;max-width:150px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:10px 0 0;font-family:${SANS};font-size:14px;font-weight:800;line-height:1.3;color:${G};">${name}</p></a></td>`
  const miss = (t: string, d: string) => `<tr><td style="padding:0 0 10px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:${T.L};border-radius:26px;"><tr><td width="50" align="center" valign="middle" style="padding:14px 0 14px 14px;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="28" height="28" style="width:28px;height:28px;background:${GOLD};border-radius:14px;font-family:${SANS};font-size:15px;font-weight:800;color:${G};">&#10003;</td></tr></table></td><td valign="middle" style="padding:14px 20px 14px 10px;font-family:${SANS};font-size:15px;line-height:1.45;color:${C};"><strong style="color:#ffffff;">${t}</strong> ${d}</td></tr></table></td></tr>`
  const stat = (n: string, l: string) => `<td align="center" valign="top" width="33%" style="padding:0 4px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:${C};border-radius:26px;"><tr><td align="center" style="padding:16px 6px;"><p style="margin:0;font-family:${SERIF};font-weight:bold;font-size:24px;line-height:1.1;color:${G};">${n}</p><p style="margin:4px 0 0;font-family:${SANS};font-size:12px;line-height:1.35;color:#666666;">${l}</p></td></tr></table></td>`

  const strip = leads ? 'Limited time New Year offer' : forty ? 'Welcome back, we saved this for you' : 'Welcome back, we missed you'
  const big = leads ? '50% off' : forty ? '40% off' : '20% off'
  const line = leads ? 'your first order' : forty ? 'your next box' : 'every order'
  const intro = leads
    ? 'Hey {{first_name}}, our biggest sale ever is on. Take 50% off your first order, then 20% off your next 5. It comes off automatically at checkout, no code needed.'
    : forty
    ? 'Hey {{first_name}}, it&rsquo;s been a while. Your one-off 40% off is still waiting. It comes off automatically at checkout, no code needed.'
    : 'Hey {{first_name}}, it&rsquo;s been a while. Come back and take 20% off every order. It comes off automatically at checkout, no code needed.'
  const urgency = leads ? 'Order by Thursday 8pm for Sunday delivery. Sale ends 7 January' : 'Order by Thursday 8pm for Sunday delivery'
  const fine = leads
    ? '50% off is for new customers, off your first Subscribe and save order placed before 8pm on Thursday 7 January 2027, then 20% off your next 5 orders. Sunday delivery: order by Thursday 8pm. Wednesday delivery: order by Sunday 8pm.'
    : forty
    ? 'Your one-off 40% off applies to your next order and replaces other discounts on that order. Sunday delivery: order by Thursday 8pm. Wednesday delivery: order by Sunday 8pm.'
    : 'Sunday delivery: order by Thursday 8pm. Wednesday delivery: order by Sunday 8pm.'

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>${o.title}</title>
<style>@media only screen and (max-width:560px){.pad{padding-left:20px !important;padding-right:20px !important;}.big{font-size:62px !important;}.dish{padding:0 3px !important;}.h1{font-size:28px !important;}}</style></head>
<body style="margin:0;padding:0;background:${C};">
<div style="display:none;max-height:0;overflow:hidden;">${o.preheader}</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:${C};"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">
  <tr><td align="center" style="background:${G};border-radius:34px 34px 0 0;padding:28px 30px 4px;"><img alt="prepcuisines" src="${SITE}/logo-email.png" width="150" style="display:block;height:auto;margin:0 auto;border:0;"/></td></tr>
  <tr><td class="pad" align="center" style="background:${G};padding:20px 36px 36px;border-radius:0 0 34px 34px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td style="background:${T.L};border-radius:30px;padding:9px 20px;font-family:${SANS};font-size:14px;font-weight:800;letter-spacing:.03em;color:${C};">${strip}</td></tr></table>
    <p class="big" style="margin:22px 0 0;font-family:${SERIF};font-weight:bold;font-size:78px;line-height:1;color:${C};">${big}</p>
    <h1 class="h1" style="margin:4px 0 ${leads ? 8 : 18}px;font-family:${SERIF};font-weight:normal;font-size:32px;line-height:1.2;color:${C};">${line}</h1>
    ${leads ? `<p style="margin:0 0 18px;font-family:${SANS};font-size:16px;font-weight:700;line-height:1.5;color:${GOLD};">Plus 20% off your next 5 orders</p>` : ''}
    <p style="margin:0 0 26px;font-family:${SANS};font-size:16px;line-height:1.6;color:${T.soft};">${intro}</p>
    ${btn('Claim my ' + (leads ? '50' : forty ? '40' : '20') + '% off')}
    <p style="margin:14px 0 0;font-family:${SANS};font-size:14px;font-weight:700;color:${C};">${urgency}</p>
  </td></tr>
  ${gap}
  <tr><td style="line-height:0;"><a href="${MENU}"><img alt="${leads ? 'prepcuisines meals in their pots' : forty ? 'A prepcuisines butter chicken bowl' : 'A prepcuisines bang bang chicken bowl'}" src="${SITE}/${leads ? 'email-leads-bowls.jpg' : forty ? 'email-winback-bowl-plum.jpg' : 'email-sale-bangbang.jpg'}" width="600" style="display:block;width:100%;height:auto;border:0;border-radius:34px;"/></a></td></tr>
  ${gap}
  <tr><td class="pad" style="background:${G};padding:30px 22px 20px;border-radius:34px;">
    <p style="margin:0 0 18px;padding:0 10px;font-family:${SERIF};font-weight:bold;font-size:25px;line-height:1.25;color:${C};">${leads ? 'What you get' : 'Still the food you remember'}</p>
    <table border="0" cellpadding="0" cellspacing="0" width="100%">
      ${miss('Chef-made, fresh.', 'Cooked in our Stoke-on-Trent kitchen, never frozen.')}
      ${miss('High protein.', 'Full portions with the macros on every dish.')}
      ${miss('Ready in 2 minutes.', 'Open, heat, eat. No shopping, no washing up.')}
      ${miss('Delivered chilled.', 'Anywhere in the UK.')}
    </table>
  </td></tr>
  <tr><td style="background:${C};padding:30px 10px 14px;">
    <p style="margin:0 0 18px;text-align:center;font-family:${SERIF};font-weight:bold;font-size:25px;line-height:1.2;color:${G};">${leads ? 'On the menu' : 'Dishes you&rsquo;ll want back'}</p>
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      ${leads ? round('email-dish-butterchicken.jpg', 'Butter Chicken With Rice') : round('email-dish-turkish.jpg', 'Turkish Beef Pasta')}
      ${round('email-dish-cajun.jpg', 'Cajun Chicken Pasta')}
      ${leads ? round('email-pancakes.jpg', 'Protein Pancakes') : round('email-dish-rigatoni.jpg', 'Peri Rosa Chicken Rigatoni')}
    </tr></table>
    <div style="height:22px;line-height:22px;font-size:0;">&nbsp;</div>
    ${btn('Pick my meals')}
    <div style="height:18px;line-height:18px;font-size:0;">&nbsp;</div>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;border-radius:34px;padding:22px 14px 22px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      ${stat('60,000+', 'meals sold')}
      ${stat('2 years', 'family run in Stoke-on-Trent')}
      ${stat('UK-wide', 'chilled delivery')}
    </tr></table>
  </td></tr>
  ${gap}
  <tr><td class="pad" style="background:#ffffff;border-radius:34px 34px 0 0;padding:26px 36px;font-family:${SANS};font-size:15px;line-height:1.7;color:#333333;">
    <p style="margin:0;">${leads ? 'Hope to feed you soon,' : 'Hope to feed you again soon,'}<br/><strong>Bukr</strong>, prepcuisines</p>
    <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#777777;">${fine}</p>
  </td></tr>
  <tr><td align="center" style="background:${G};border-radius:0 0 34px 34px;padding:22px 30px;font-family:${SANS};font-size:11px;line-height:1.8;color:rgba(255,255,255,0.75);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/><a href="{{unsubscribe_url}}" style="color:#ffffff;">Unsubscribe</a>
  </td></tr>
</table></td></tr></table></body></html>`
}


// Plain, text-message-style email (no images or boxes) with an unsubscribe link.
function plainTextStyleEmail(paragraphs: string[], preheader: string) {
  const body = paragraphs.map(t => `<p style="margin:0 0 16px;">${t}</p>`).join('\n')
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#ffffff;">
<div style="display:none;max-height:0;overflow:hidden;">${preheader}</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td align="center" style="padding:24px 16px;">
<table border="0" cellpadding="0" cellspacing="0" width="520" style="max-width:520px;width:100%;"><tr><td style="font-family:Helvetica,Arial,sans-serif;font-size:17px;line-height:1.55;color:#222222;">
${body}
<table border="0" cellpadding="0" cellspacing="0" style="margin:28px 0 14px;"><tr><td align="center" style="border:1px solid #999999;border-radius:6px;"><a href="{{unsubscribe_url}}" style="display:inline-block;padding:10px 22px;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:bold;color:#555555;text-decoration:none;">Unsubscribe</a></td></tr></table>
<p style="margin:0;font-size:12px;line-height:1.6;color:#888888;">prepcuisines, 102A Sun Street, Stoke-on-Trent, ST1 4JR</p>
</td></tr></table>
</td></tr></table>
</body></html>`
}

export const CAMPAIGN_TEMPLATES: CampaignTemplate[] = [
  {
    key: 'nye-last-call-text-leads',
    name: 'New Year\'s Eve last call: text-style, 50% off + 20% next 5 (leads)',
    defaultSubject: 'Last call for Sunday delivery: order by 8pm tonight',
    intendedFor: 'leads_never_ordered',
    nameFallback: 'there',
    html: plainTextStyleEmail([
      'Big night or sofa night, enjoy it. No resolutions lecture from us \u{1F49A}',
      'But if you want Sunday sorted, your offer is waiting: <strong>50% off your first box + 20% off your next 5 orders.</strong>',
      'Chef-made meals, ready in 3 minutes. <strong>Order by 8pm TONIGHT for Sunday delivery.</strong>',
      '<a href="https://prepcuisines.co.uk/menu" style="color:#1a2e1a;font-weight:bold;">Sort my Sunday dinners</a>',
      'Happy New Year!',
    ], '50% off your first box + 20% off your next 5. Order by 8pm tonight for Sunday delivery.'),
  },

  {
    key: 'new-year-sale-leads-simple',
    name: 'New Year Sale: 50% off your first order + 20% next 5 (leads)',
    defaultSubject: '{{first_name}}, 50% off your first order ends 7 January',
    intendedFor: 'leads_never_ordered',
    nameFallback: 'there',
    html: winBackSale({ offer: 'leads', title: '50% off your first order', preheader: '50% off your first order, plus 20% off your next 5. Order by Thursday 8pm for Sunday delivery.' }),
  },
  {
    key: 'welcome-back-40-new-year',
    name: 'Welcome back: your 40% off is waiting (cancelled, 40% waiting)',
    defaultSubject: '{{first_name}}, your 40% off is still waiting',
    intendedFor: 'cancelled_40',
    nameFallback: 'there',
    html: winBackSale({ offer: 'forty', title: 'Your 40% off is waiting', preheader: 'Your one-off 40% off is still here. Order by Thursday 8pm for Sunday delivery.' }),
  },
  {
    key: 'welcome-back-20-new-year',
    name: 'Welcome back: 20% off every order (cancelled / past customers)',
    defaultSubject: '{{first_name}}, 20% off every order is waiting',
    intendedFor: 'cancelled_20',
    nameFallback: 'there',
    html: winBackSale({ offer: 'twenty', title: '20% off every order', preheader: 'Come back and take 20% off every order, automatically at checkout.' }),
  },
  {
    key: 'new-year-sale-cutoff-leads',
    name: 'New Year Sale cut-off day: hours left for Wednesday, 50% off (leads)',
    defaultSubject: '{{first_name}}, {{time_left_headline}} for 50% off + Wednesday delivery',
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: cutoffSale({ audience: 'leads', title: '50% off, Wednesday orders close tonight', preheader: '50% off your first order. Wednesday delivery closes at 8pm tonight.' }),
  },
  {
    key: 'new-year-sale-cutoff-subscribers',
    name: 'Cut-off day: hours left for Wednesday delivery (subscribers)',
    defaultSubject: '{{first_name}}, less than 5 hours left to order for Wednesday',
    intendedFor: 'subscribers',
    nameFallback: 'there',
    // Fixed at "Less than 5 hours left" for the 27 Dec send. Put {{time_left_headline}} back to make it automatic again.
    html: cutoffSale({ audience: 'subscribers', title: 'Wednesday orders close tonight', preheader: 'Wednesday delivery closes at 8pm tonight. After that, your next box is Sunday.' }).split('{{time_left_headline}}').join('Less than 5 hours left'),
  },
  {
    key: 'new-year-sale-launch-leads',
    name: 'New Year Sale starts: 50% off first order (leads)',
    defaultSubject: '{{first_name}}, our biggest sale ever: 50% off your first order',
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: saleLeads({
      preheader: 'Meals from £4. Only until 8pm on Thursday 7 January.',
      kicker: 'OUR BIGGEST SALE EVER',
      headline: 'off your first order',
      intro: 'Hey {{first_name}}, the New Year Sale is on. Chef-made meals delivered to your door, from &pound;4 each. No shopping, no cooking, no washing up.',
      hero: 'email-wed-bowls.jpg',
      heroAlt: 'prepcuisines meal prep pots',
      urgency: 'Ends Thursday 7 January, 8pm',
      button: 'Get 50% off now',
    }),
  },
  {
    key: 'new-year-sale-last-day-leads',
    name: 'New Year Sale last day: 50% ends 8pm tonight (leads)',
    defaultSubject: '{{first_name}}, last chance: 50% off ends at 8pm tonight',
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: saleLeads({
      preheader: "After 8pm it goes back to 40%. This is the lowest price we've ever done.",
      kicker: 'LAST DAY · ENDS 8PM TONIGHT',
      headline: 'off your first order ends tonight',
      intro: "Hey {{first_name}}, this is your last chance. At 8pm tonight our biggest sale ever ends and the price goes back up. Meals from &pound;4 until then.",
      hero: 'meals-flatlay.jpg',
      heroAlt: 'A spread of prepcuisines meals',
      urgency: 'Ends tonight at 8pm',
      button: 'Get 50% off before 8pm',
    }),
  },
  {
    key: 'first-box-40',
    name: 'First box - 40% off, then 20% for 5 orders',
    defaultSubject: '{{first_name}}, 40% off your first box',
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>40% off your first box</title>
<style>
@media only screen and (max-width:520px){
  .pad{padding-left:20px !important;padding-right:20px !important;}
  .h1{font-size:28px !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 14px !important;}
  .mealimg{width:120px !important;}
  .mealimg img{width:120px !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">40% off your first box, then 20% off your next 5 orders when you subscribe.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;padding:20px 10px;">
<tr><td align="center">
<table border="0" cellpadding="0" cellspacing="0" width="560" style="max-width:560px;width:100%;">

  <tr><td class="pad" style="background:#1a2e1a;padding:30px 30px 34px;text-align:center;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="400" style="display:block;width:400px;max-width:100%;height:auto;margin:0 auto 26px;border:0;"/>
    <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.12em;color:#c9a84c;">YOUR FIRST BOX</p>
    <h1 class="h1" style="margin:10px 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:32px;line-height:1.15;color:#f5f0e8;">40% off your first box.</h1>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:34px 36px 8px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.7;color:#333333;">
    <p style="margin:0 0 14px;">Hey {{first_name}},</p>
    <p style="margin:0 0 14px;">Chef-made, high protein meals, delivered fresh to your door. Here's your welcome offer:</p>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:20px 36px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      <td class="stack" valign="top" width="50%" style="padding:0 8px 0 0;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:12px;">
          <tr><td align="center" style="padding:26px 14px;">
            <p style="margin:0;font-family:Georgia,serif;font-size:50px;line-height:1;color:#1a2e1a;">40%</p>
            <p style="margin:6px 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;color:#1a2e1a;">off your first box</p>
            <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#1a2e1a;">applied automatically at checkout</p>
          </td></tr>
        </table>
      </td>
      <td class="stack" valign="top" width="50%" style="padding:0 0 0 8px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:12px;">
          <tr><td align="center" style="padding:26px 14px;">
            <p style="margin:0;font-family:Georgia,serif;font-size:50px;line-height:1;color:#c9a84c;">20%</p>
            <p style="margin:6px 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;color:#f5f0e8;">off your next 5 orders</p>
            <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#f5f0e8;">when you subscribe</p>
          </td></tr>
        </table>
      </td>
    </tr></table>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:30px 36px 14px;text-align:center;">
    <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.12em;color:#c9a84c;">THIS WEEK'S FAVOURITES</p>
    <h2 style="margin:8px 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:26px;line-height:1.2;color:#1a2e1a;">Pick from chef-made meals like these</h2>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:0 36px 14px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:12px;overflow:hidden;">
      <tr>
        <td class="mealimg" width="170" valign="middle" style="width:170px;background:#e8e0d0;"><img alt="Bang Bang Chicken" src="https://www.prepcuisines.co.uk/bang-bang-chicken.jpg" width="170" style="display:block;width:170px;height:auto;border:0;"/></td>
        <td valign="middle" style="padding:14px 16px;font-family:Helvetica,Arial,sans-serif;">
          <p style="margin:0 0 6px;font-size:15px;font-weight:700;line-height:1.3;color:#1a2e1a;">Bang Bang Chicken with Rice and Cucumber Slaw</p>
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#555555;">525 kcal &middot; 35g protein</p>
          <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong>&pound;4.80</strong> on your first box</p>
        </td>
      </tr>
    </table>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:0 36px 14px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:12px;overflow:hidden;">
      <tr>
        <td class="mealimg" width="170" valign="middle" style="width:170px;background:#e8e0d0;"><img alt="Peri Rosa Chicken Rigatoni" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/54E9D387-545B-4D9B-AA99-3F93705571BF.png" width="170" style="display:block;width:170px;height:auto;border:0;"/></td>
        <td valign="middle" style="padding:14px 16px;font-family:Helvetica,Arial,sans-serif;">
          <p style="margin:0 0 6px;font-size:15px;font-weight:700;line-height:1.3;color:#1a2e1a;">Peri Rosa Chicken Rigatoni with Peas</p>
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#555555;">528 kcal &middot; 50g protein</p>
          <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong>&pound;4.80</strong> on your first box</p>
        </td>
      </tr>
    </table>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:0 36px 14px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:12px;overflow:hidden;">
      <tr>
        <td class="mealimg" width="170" valign="middle" style="width:170px;background:#e8e0d0;"><img alt="Lebanese Garlic Herb Chicken Bowl" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/IMG_0466.jpeg" width="170" style="display:block;width:170px;height:auto;border:0;"/></td>
        <td valign="middle" style="padding:14px 16px;font-family:Helvetica,Arial,sans-serif;">
          <p style="margin:0 0 6px;font-size:15px;font-weight:700;line-height:1.3;color:#1a2e1a;">Lebanese Garlic Herb Chicken Bowl</p>
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#555555;">555 kcal &middot; 46g protein</p>
          <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong>&pound;4.80</strong> on your first box</p>
        </td>
      </tr>
    </table>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:0 36px 14px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:12px;overflow:hidden;">
      <tr>
        <td class="mealimg" width="170" valign="middle" style="width:170px;background:#e8e0d0;"><img alt="Turkish Beef Pasta" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/ChatGPT%20Image%20Sep%201,%202026,%2006_09_24%20PM.png" width="170" style="display:block;width:170px;height:auto;border:0;"/></td>
        <td valign="middle" style="padding:14px 16px;font-family:Helvetica,Arial,sans-serif;">
          <p style="margin:0 0 6px;font-size:15px;font-weight:700;line-height:1.3;color:#1a2e1a;">Turkish Beef Pasta with Garlic Yoghurt</p>
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#555555;">503 kcal &middot; 51g protein</p>
          <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong>&pound;4.80</strong> on your first box</p>
        </td>
      </tr>
    </table>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:30px 36px 14px;text-align:center;">
    <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.12em;color:#c9a84c;">WHAT YOU GET</p>
    <h2 style="margin:8px 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:26px;line-height:1.2;color:#1a2e1a;">Healthy eating, without the effort</h2>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:0 36px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:12px;">
      <tr><td style="padding:22px 24px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#f5f0e8;">
        <p style="margin:0;padding:10px 0;border-bottom:1px solid rgba(245,240,232,0.15);"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; <strong>Chef-made from fresh</strong>, cooked by our chefs in Stoke-on-Trent</p>
        <p style="margin:0;padding:10px 0;border-bottom:1px solid rgba(245,240,232,0.15);"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; <strong>High protein</strong>, macros on every single meal</p>
        <p style="margin:0;padding:10px 0;border-bottom:1px solid rgba(245,240,232,0.15);"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; <strong>Heat, eat, done</strong>, no cooking, no washing up</p>
        <p style="margin:0;padding:10px 0;border-bottom:1px solid rgba(245,240,232,0.15);"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; <strong>You choose the meals</strong>, from a rotating weekly menu</p>
        <p style="margin:0;padding:10px 0 0;"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; <strong>Skip or change any week</strong>, no lock-in</p>
      </td></tr>
    </table>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:30px 36px 14px;text-align:center;">
    <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.12em;color:#c9a84c;">HOW MUCH YOU'LL SAVE</p>
    <h2 style="margin:8px 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:26px;line-height:1.2;color:#1a2e1a;">Your first 6 boxes, side by side</h2>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:0 36px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="border:2px solid #1a2e1a;border-radius:12px;">
      <tr><td style="padding:20px 24px 4px;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:700;color:#6b7a6b;">A box of 6 meals</td></tr>
      <tr><td style="padding:0 24px;font-family:Helvetica,Arial,sans-serif;font-size:15px;color:#1a2e1a;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%">
          <tr><td style="padding:11px 0;border-bottom:1px solid #e8e0d0;">Normal price</td><td align="right" style="padding:11px 0;border-bottom:1px solid #e8e0d0;font-weight:400;"><span style="text-decoration:line-through;color:#999999;">&pound;48.00</span></td></tr>
          <tr><td style="padding:11px 0;border-bottom:1px solid #e8e0d0;">Your first box (40% off)</td><td align="right" style="padding:11px 0;border-bottom:1px solid #e8e0d0;font-weight:700;">&pound;28.80</td></tr>
          <tr><td style="padding:11px 0;">Orders 2 to 6 (20% off)</td><td align="right" style="padding:11px 0;font-weight:400;">&pound;38.40 each</td></tr>
        </table>
      </td></tr>
      <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 10px 10px;padding:18px 24px;">
        <p style="margin:0;font-family:Georgia,serif;font-size:28px;line-height:1.1;color:#c9a84c;">Save &pound;67.20</p>
        <p style="margin:4px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#f5f0e8;">across your first 6 boxes</p>
      </td></tr>
    </table>
    <p style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.5;color:#999999;text-align:center;">Based on 6 meals at &pound;8.00 each. Delivery is charged separately and isn't discounted.</p>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:30px 36px 14px;text-align:center;">
    <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.12em;color:#c9a84c;">YOUR TIME</p>
    <h2 style="margin:8px 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:26px;line-height:1.2;color:#1a2e1a;">Get your week back</h2>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:0 36px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="border:2px solid #1a2e1a;border-radius:12px;">
      <tr><td style="padding:20px 24px 4px;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:700;color:#6b7a6b;">Where your week goes</td></tr>
      <tr><td style="padding:0 24px;font-family:Helvetica,Arial,sans-serif;font-size:15px;color:#1a2e1a;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%">
          <tr><td style="padding:11px 0;border-bottom:1px solid #e8e0d0;">Food shop</td><td align="right" style="padding:11px 0;border-bottom:1px solid #e8e0d0;font-weight:700;">1 hr</td></tr>
          <tr><td style="padding:11px 0;border-bottom:1px solid #e8e0d0;">Prep and cooking</td><td align="right" style="padding:11px 0;border-bottom:1px solid #e8e0d0;font-weight:700;">3 hrs</td></tr>
          <tr><td style="padding:11px 0;">Cleaning and washing up</td><td align="right" style="padding:11px 0;font-weight:700;">1 hr</td></tr>
        </table>
      </td></tr>
      <tr><td align="center" style="background:#c9a84c;border-radius:0 0 10px 10px;padding:18px 24px;">
        <p style="margin:0;font-family:Georgia,serif;font-size:28px;line-height:1.1;color:#1a2e1a;">5 hours back</p>
        <p style="margin:4px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#1a2e1a;">every single week</p>
      </td></tr>
    </table>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:20px 36px 40px;text-align:center;font-family:Helvetica,Arial,sans-serif;">
    <p style="margin:0 0 20px;font-size:14px;line-height:1.7;color:#555555;">Chef-made, high protein, from £4.80 a meal. Heat, eat, done.</p>
    <table border="0" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;">
      <tr><td align="center" style="background:#1a2e1a;border-radius:40px;">
        <a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:16px 36px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.06em;color:#f5f0e8;text-decoration:none;">PICK MY MEALS</a>
      </td></tr>
    </table>
    <p style="margin:20px 0 0;font-size:13px;line-height:1.7;color:#777777;">Sunday delivery: order by Thursday 8pm<br/>Wednesday delivery: order by Sunday 8pm</p>
    <p style="margin:18px 0 0;font-size:15px;color:#333333;">Hope to feed you soon,<br/><strong>Bukr</strong></p>
    <p style="margin:22px 0 0;font-size:12px;line-height:1.6;color:#888888;">P.S. New customers can add protein pancakes for just £1.99 until 7 January.</p>
  </td></tr>

  <tr><td align="center" style="background:#1a2e1a;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>

</table>
</td></tr>
</table>
</body></html>
`,
  },
  {
    key: 'december-time-money',
    name: 'December - save 5 hours and £67.20 before Christmas',
    defaultSubject: '{{first_name}}, save 5 hours a week and £67.20 this December',
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Save time and money this December</title>
<style>
@media only screen and (max-width:560px){
  .outer{padding:10px 8px !important;}
  .inner{padding:22px 16px !important;}
  .h1{font-size:32px !important;line-height:1.08 !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 14px !important;}
  .col{display:block !important;width:100% !important;padding:0 0 12px !important;}
  .navpills{display:none !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#ffffff;">
<div style="display:none;max-height:0;overflow:hidden;">December is busy. Get 5 hours a week back and save £67.20 across your first 6 boxes.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;"><tr><td align="center" class="outer" style="padding:20px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;background:#ece3d0;border-radius:36px;"><tr><td style="padding:16px;">

<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:28px;"><tr><td class="inner" style="padding:28px 28px 32px;">

  <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
    <td valign="middle"><img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="190" style="display:block;width:190px;max-width:100%;height:auto;border:0;"/></td>
    <td class="navpills" align="right" valign="middle" style="font-family:Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.06em;">
      <a href="https://prepcuisines.co.uk/menu" style="display:inline-block;background:#f5f0e8;color:#1a2e1a;text-decoration:none;border-radius:20px;padding:9px 16px;">MENU</a>
      <a href="https://prepcuisines.co.uk/" style="display:inline-block;background:#f5f0e8;color:#1a2e1a;text-decoration:none;border-radius:20px;padding:9px 16px;margin-left:6px;">HOW IT WORKS</a>
    </td>
  </tr></table>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top:22px;"><tr><td style="font-size:0;line-height:0;"><img alt="Chef-made, high protein meal prep bowls" src="https://www.prepcuisines.co.uk/december-hero.jpg" width="500" style="display:block;width:100%;height:auto;border:0;border-radius:90px;"/></td></tr></table>

  <h1 class="h1" style="margin:30px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:42px;line-height:1.05;font-weight:800;letter-spacing:-1.5px;text-align:center;color:#f5f0e8;">Get 5 hours a week back and save <span style="color:#c9a84c;">&pound;67.20</span> this December.</h1>
  <p style="margin:18px 8px 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;text-align:center;color:#dfe6dc;">Hey {{first_name}}, December gets busy and it gets expensive. Chef-made, high protein meals, delivered fresh to your door, take the food shop, the cooking and the washing up off your plate.</p>
  <div style="margin:26px 0 0;"><table border="0" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;"><tr><td align="center" style="background:#f5f0e8;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:16px 34px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.04em;color:#1a2e1a;text-decoration:none;">GET MY 40% OFF FIRST BOX</a></td></tr></table></div>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top:34px;background:#f5f0e8;border-radius:24px;"><tr><td style="padding:16px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      <td class="stack" valign="middle" width="56%" style="padding:6px 14px 6px 8px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1a2e1a;">
        <p style="margin:0 0 12px;font-size:17px;font-weight:800;">Whether you're:</p>
        <p style="margin:0 0 8px;"><span style="color:#c9a84c;font-weight:800;">&#10003;</span>&nbsp; Working late</p>
        <p style="margin:0 0 8px;"><span style="color:#c9a84c;font-weight:800;">&#10003;</span>&nbsp; Out doing the Christmas shop</p>
        <p style="margin:0 0 8px;"><span style="color:#c9a84c;font-weight:800;">&#10003;</span>&nbsp; Hosting, travelling or both</p>
        <p style="margin:0 0 14px;"><span style="color:#c9a84c;font-weight:800;">&#10003;</span>&nbsp; Just done with cooking every night</p>
        <p style="margin:0;font-weight:700;">Heat it, eat it, done. Chef-cooked fresh in Stoke-on-Trent, macros on every meal.</p>
      </td>
      <td class="stack" valign="middle" width="44%" style="font-size:0;line-height:0;"><img alt="Our chef at work" src="https://www.prepcuisines.co.uk/december-chef.jpg" width="210" style="display:block;width:100%;height:auto;border:0;border-radius:18px;"/></td>
    </tr></table>
  </td></tr></table>

  <p style="margin:38px 0 14px;font-family:Helvetica,Arial,sans-serif;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-1px;text-align:center;color:#f5f0e8;">Where your week goes</p>
  <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
    <td class="stack" valign="top" width="50%" style="padding:0 6px 0 0;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:22px;"><tr><td align="center" style="padding:26px 18px;font-family:Helvetica,Arial,sans-serif;color:#1a2e1a;">
        <p style="margin:0;font-size:56px;line-height:1;font-weight:800;letter-spacing:-2px;">5 hrs</p>
        <p style="margin:6px 0 12px;font-size:15px;font-weight:800;">back every week</p>
        <p style="margin:0;font-size:12px;line-height:1.6;">Food shop 1 hr<br/>Cooking 3 hrs<br/>Washing up 1 hr</p>
      </td></tr></table>
    </td>
    <td class="stack" valign="top" width="50%" style="padding:0 0 0 6px;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:22px;"><tr><td align="center" style="padding:26px 18px;font-family:Helvetica,Arial,sans-serif;color:#1a2e1a;">
        <p style="margin:0;font-size:56px;line-height:1;font-weight:800;letter-spacing:-2px;">&pound;67.20</p>
        <p style="margin:6px 0 12px;font-size:15px;font-weight:800;">saved on your first 6 boxes</p>
        <p style="margin:0;font-size:12px;line-height:1.6;">Box 1: 40% off<br/>Boxes 2 to 6: 20% off<br/>Based on 6 meals at &pound;8.00</p>
      </td></tr></table>
    </td>
  </tr></table>
  <p style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.5;text-align:center;color:rgba(245,240,232,0.55);">Delivery is charged separately and isn't discounted.</p>

  <p style="margin:38px 0 14px;font-family:Helvetica,Arial,sans-serif;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-1px;text-align:center;color:#f5f0e8;">On this week's menu</p>
  <table border="0" cellpadding="0" cellspacing="0" width="100%">
    <tr>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Bang Bang Chicken" src="https://www.prepcuisines.co.uk/bang-bang-chicken.jpg" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Bang Bang Chicken with Rice and Cucumber Slaw</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">525 kcal &middot; 35g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;4.80</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">on your first box</p>
          </td></tr>
        </table>
      </td>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Peri Rosa Chicken Rigatoni" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/54E9D387-545B-4D9B-AA99-3F93705571BF.png" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Peri Rosa Chicken Rigatoni with Peas</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">528 kcal &middot; 50g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;4.80</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">on your first box</p>
          </td></tr>
        </table>
      </td>
    </tr>
    <tr>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Turkish Beef Pasta" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/ChatGPT%20Image%20Sep%201,%202026,%2006_09_24%20PM.png" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Turkish Beef Pasta with Garlic Yoghurt</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">503 kcal &middot; 51g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;4.80</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">on your first box</p>
          </td></tr>
        </table>
      </td>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Protein Pancakes with Strawberries" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/CB1E6F27-C090-4571-A6FC-4BF56089FA02.png" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Protein Pancakes with Strawberries</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">374 kcal &middot; 25g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;4.49</span>&nbsp; <strong style="font-size:15px;">&pound;1.99</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">new customers, until 31 December</p>
          </td></tr>
        </table>
      </td>
    </tr>
  </table>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top:22px;"><tr><td style="font-size:0;line-height:0;"><img alt="Fresh meals delivered to your door" src="https://www.prepcuisines.co.uk/december-delivery.jpg" width="500" style="display:block;width:100%;height:auto;border:0;border-radius:24px;"/></td></tr></table>
  <p style="margin:26px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-1px;text-align:center;color:#f5f0e8;">Order by Thursday 8pm<br/>for Sunday delivery</p>
  <p style="margin:12px 0 22px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;text-align:center;color:#dfe6dc;">Or order by Sunday 8pm for Wednesday delivery.</p>
  <table border="0" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;"><tr><td align="center" style="background:#c9a84c;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:16px 34px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.04em;color:#1a2e1a;text-decoration:none;">PICK MY MEALS</a></td></tr></table>
  <p style="margin:28px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;text-align:center;color:#f5f0e8;">Hope to take some of the load off,<br/><strong>Bukr</strong></p>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top:30px;background:#f5f0e8;border-radius:22px;"><tr><td align="center" style="padding:22px 20px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:#666666;">
    <span style="font-size:16px;font-weight:800;color:#1a2e1a;letter-spacing:-0.5px;">prepcuisines</span><br/>
    102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:#666666;">Unsubscribe</a>
  </td></tr></table>

</td></tr></table>
</td></tr></table>
</td></tr></table>
</body></html>
`,
  },
  {
    key: 'deadline-tonight',
    name: 'Deadline - order by 8pm tonight (Sunday delivery), 40% then 20%',
    defaultSubject: '{{first_name}}, order by 8pm tonight for Sunday delivery',
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Order by 8pm tonight</title>
<style>
@media only screen and (max-width:560px){
  .outer{padding:10px 8px !important;}
  .inner{padding:22px 16px !important;}
  .h1{font-size:32px !important;line-height:1.08 !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 14px !important;}
  .col{display:block !important;width:100% !important;padding:0 0 12px !important;}
  .navpills{display:none !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#ffffff;">
<div style="display:none;max-height:0;overflow:hidden;">Order by 8pm tonight for Sunday delivery. 40% off your first box, then 20% off your next 5 orders. DPD is more reliable than ever.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;"><tr><td align="center" class="outer" style="padding:20px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;background:#ece3d0;border-radius:36px;"><tr><td style="padding:16px;">
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:28px;"><tr><td class="inner" style="padding:28px 28px 32px;">

  <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
    <td valign="middle"><img alt="prepcuisines" src="https://prepcuisines.co.uk/logo-email.png" width="190" style="display:block;width:190px;max-width:100%;height:auto;border:0;"/></td>
    <td class="navpills" align="right" valign="middle" style="font-family:Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.06em;">
      <a href="https://prepcuisines.co.uk/menu" style="display:inline-block;background:#f5f0e8;color:#1a2e1a;text-decoration:none;border-radius:20px;padding:9px 16px;">MENU</a>
    </td>
  </tr></table>

  <p style="margin:30px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.12em;text-align:center;color:#c9a84c;">SUNDAY DELIVERY &middot; CLOSES TONIGHT</p>
  <h1 class="h1" style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:44px;line-height:1.05;font-weight:800;letter-spacing:-1.5px;text-align:center;color:#f5f0e8;">Order by <span style="color:#c9a84c;">8pm tonight</span> to get your box on Sunday.</h1>
  <p style="margin:18px 8px 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;text-align:center;color:#dfe6dc;">Hey {{first_name}}, today's the last day to order for this Sunday. Pick your meals now and your discount is applied automatically at checkout.</p>
  <div style="margin:26px 0 0;"><table border="0" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;"><tr><td align="center" style="background:#f5f0e8;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:16px 34px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.04em;color:#1a2e1a;text-decoration:none;">PICK MY MEALS</a></td></tr></table></div>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top:34px;"><tr>
    <td class="stack" valign="top" width="50%" style="padding:0 6px 0 0;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:22px;"><tr><td align="center" style="padding:26px 18px;font-family:Helvetica,Arial,sans-serif;color:#1a2e1a;">
        <p style="margin:0;font-size:56px;line-height:1;font-weight:800;letter-spacing:-2px;">40%</p>
        <p style="margin:6px 0 12px;font-size:15px;font-weight:800;">off your first box</p>
        <p style="margin:0;font-size:12px;line-height:1.6;">From &pound;4.80 a meal<br/>No code needed</p>
      </td></tr></table>
    </td>
    <td class="stack" valign="top" width="50%" style="padding:0 0 0 6px;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:22px;"><tr><td align="center" style="padding:26px 18px;font-family:Helvetica,Arial,sans-serif;color:#1a2e1a;">
        <p style="margin:0;font-size:56px;line-height:1;font-weight:800;letter-spacing:-2px;">20%</p>
        <p style="margin:6px 0 12px;font-size:15px;font-weight:800;">off your next 5 orders</p>
        <p style="margin:0;font-size:12px;line-height:1.6;">When you subscribe<br/>From &pound;6.40 a meal</p>
      </td></tr></table>
    </td>
  </tr></table>
  <p style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.5;text-align:center;color:rgba(245,240,232,0.55);">Delivery is charged separately and isn't discounted.</p>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top:26px;background:#f5f0e8;border-radius:22px;"><tr><td style="padding:20px 22px;font-family:Helvetica,Arial,sans-serif;color:#1a2e1a;">
    <p style="margin:0 0 6px;font-size:15px;font-weight:800;">DPD is now more reliable than ever.</p>
    <p style="margin:0;font-size:13px;line-height:1.6;color:#444444;">We deliver nationwide with DPD, and they're back up and running and more reliable than ever, so your meals arrive fresh and on time.</p>
  </td></tr></table>

  <p style="margin:38px 0 14px;font-family:Helvetica,Arial,sans-serif;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-1px;text-align:center;color:#f5f0e8;">On this week's menu</p>
  <table border="0" cellpadding="0" cellspacing="0" width="100%">
    <tr>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Bang Bang Chicken" src="https://prepcuisines.co.uk/bang-bang-chicken.jpg" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Bang Bang Chicken with Rice and Cucumber Slaw</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">525 kcal &middot; 35g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;4.80</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">on your first box</p>
          </td></tr>
        </table>
      </td>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Peri Rosa Chicken Rigatoni" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/54E9D387-545B-4D9B-AA99-3F93705571BF.png" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Peri Rosa Chicken Rigatoni with Peas</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">528 kcal &middot; 50g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;4.80</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">on your first box</p>
          </td></tr>
        </table>
      </td>
    </tr>
    <tr>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Turkish Beef Pasta" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/ChatGPT%20Image%20Sep%201,%202026,%2006_09_24%20PM.png" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Turkish Beef Pasta with Garlic Yoghurt</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">503 kcal &middot; 51g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;4.80</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">on your first box</p>
          </td></tr>
        </table>
      </td>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Protein Pancakes with Strawberries" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/CB1E6F27-C090-4571-A6FC-4BF56089FA02.png" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Protein Pancakes with Strawberries</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">374 kcal &middot; 25g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;4.49</span>&nbsp; <strong style="font-size:15px;">&pound;1.99</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">new customers, until 31 December</p>
          </td></tr>
        </table>
      </td>
    </tr>
  </table>

  <p style="margin:26px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-1px;text-align:center;color:#f5f0e8;">Miss tonight? Order by Sunday 8pm<br/>for Wednesday delivery.</p>
  <div style="margin:22px 0 0;"><table border="0" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;"><tr><td align="center" style="background:#c9a84c;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:16px 34px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.04em;color:#1a2e1a;text-decoration:none;">ORDER NOW</a></td></tr></table></div>
  <p style="margin:28px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;text-align:center;color:#f5f0e8;">Hope to feed you soon,<br/><strong>Bukr</strong></p>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top:30px;background:#f5f0e8;border-radius:22px;"><tr><td align="center" style="padding:22px 20px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:#666666;">
    <span style="font-size:16px;font-weight:800;color:#1a2e1a;letter-spacing:-0.5px;">prepcuisines</span><br/>
    102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:#666666;">Unsubscribe</a>
  </td></tr></table>

</td></tr></table>
</td></tr></table>
</td></tr></table>
</body></html>
`,
  },
  {
    key: 'winback-deadline-40',
    name: 'Win-back deadline - 40% waiting, then 20% to 31 Dec (cancelled before Nov)',
    defaultSubject: '{{first_name}}, your 40% off is waiting - order by 8pm tonight',
    intendedFor: 'cancelled_pre_nov_40',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Welcome back</title>
<style>
@media only screen and (max-width:560px){
  .outer{padding:10px 8px !important;}
  .inner{padding:22px 16px !important;}
  .h1{font-size:32px !important;line-height:1.08 !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 14px !important;}
  .col{display:block !important;width:100% !important;padding:0 0 12px !important;}
  .navpills{display:none !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#ffffff;">
<div style="display:none;max-height:0;overflow:hidden;">Your 40% off is waiting. December gets busy, so get around 5 hours a week back. Order by 8pm tonight for Sunday delivery, then 20% off every order until 31 December.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;"><tr><td align="center" class="outer" style="padding:20px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;background:#ece3d0;border-radius:36px;"><tr><td style="padding:16px;">
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:28px;"><tr><td class="inner" style="padding:28px 28px 32px;">

  <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
    <td valign="middle"><img alt="prepcuisines" src="https://prepcuisines.co.uk/logo-email.png" width="190" style="display:block;width:190px;max-width:100%;height:auto;border:0;"/></td>
    <td class="navpills" align="right" valign="middle" style="font-family:Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.06em;">
      <a href="https://prepcuisines.co.uk/menu" style="display:inline-block;background:#f5f0e8;color:#1a2e1a;text-decoration:none;border-radius:20px;padding:9px 16px;">MENU</a>
    </td>
  </tr></table>

  <p style="margin:30px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.12em;text-align:center;color:#c9a84c;">WELCOME BACK &middot; CLOSES TONIGHT</p>
  <h1 class="h1" style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:44px;line-height:1.05;font-weight:800;letter-spacing:-1.5px;text-align:center;color:#f5f0e8;">Your <span style="color:#c9a84c;">40% off</span> is waiting. Order by 8pm tonight.</h1>
  <p style="margin:18px 8px 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;text-align:center;color:#dfe6dc;">Hey {{first_name}}, we've kept 40% off your next order on your account. Order by 8pm tonight and it lands this Sunday. After that, you get 20% off every order until 31 December.</p>
  <div style="margin:26px 0 0;"><table border="0" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;"><tr><td align="center" style="background:#f5f0e8;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:16px 34px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.04em;color:#1a2e1a;text-decoration:none;">USE MY 40% OFF</a></td></tr></table></div>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top:34px;"><tr>
    <td class="stack" valign="top" width="50%" style="padding:0 6px 0 0;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:22px;"><tr><td align="center" style="padding:26px 18px;font-family:Helvetica,Arial,sans-serif;color:#1a2e1a;">
        <p style="margin:0;font-size:56px;line-height:1;font-weight:800;letter-spacing:-2px;">40%</p>
        <p style="margin:6px 0 12px;font-size:15px;font-weight:800;">off your next order</p>
        <p style="margin:0;font-size:12px;line-height:1.6;">From &pound;4.80 a meal<br/>Applied automatically</p>
      </td></tr></table>
    </td>
    <td class="stack" valign="top" width="50%" style="padding:0 0 0 6px;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:22px;"><tr><td align="center" style="padding:26px 18px;font-family:Helvetica,Arial,sans-serif;color:#1a2e1a;">
        <p style="margin:0;font-size:56px;line-height:1;font-weight:800;letter-spacing:-2px;">20%</p>
        <p style="margin:6px 0 12px;font-size:15px;font-weight:800;">off every order after</p>
        <p style="margin:0;font-size:12px;line-height:1.6;">Until 31 December<br/>From &pound;6.40 a meal</p>
      </td></tr></table>
    </td>
  </tr></table>
  <p style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.5;text-align:center;color:rgba(245,240,232,0.55);">Delivery is charged separately and isn't discounted. Protein pancakes stay at full price.</p>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top:26px;background:#f5f0e8;border-radius:22px;"><tr><td style="padding:20px 22px;font-family:Helvetica,Arial,sans-serif;color:#1a2e1a;">
    <p style="margin:0 0 6px;font-size:15px;font-weight:800;">December gets busy. Your meals shouldn't.</p>
    <p style="margin:0;font-size:13px;line-height:1.6;color:#444444;">Work, plans and the shops take over the month. Let us take the shopping, cooking and washing up off your list, and give you back around 5 hours a week.</p>
  </td></tr></table>

  <p style="margin:38px 0 14px;font-family:Helvetica,Arial,sans-serif;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-1px;text-align:center;color:#f5f0e8;">On this week's menu</p>
  <table border="0" cellpadding="0" cellspacing="0" width="100%">
    <tr>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Bang Bang Chicken" src="https://prepcuisines.co.uk/bang-bang-chicken.jpg" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Bang Bang Chicken with Rice and Cucumber Slaw</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">525 kcal &middot; 35g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;4.80</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">on your next order</p>
          </td></tr>
        </table>
      </td>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Peri Rosa Chicken Rigatoni" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/54E9D387-545B-4D9B-AA99-3F93705571BF.png" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Peri Rosa Chicken Rigatoni with Peas</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">528 kcal &middot; 50g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;4.80</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">on your next order</p>
          </td></tr>
        </table>
      </td>
    </tr>
    <tr>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Turkish Beef Pasta" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/ChatGPT%20Image%20Sep%201,%202026,%2006_09_24%20PM.png" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Turkish Beef Pasta with Garlic Yoghurt</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">503 kcal &middot; 51g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;4.80</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">on your next order</p>
          </td></tr>
        </table>
      </td>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Chicken Alfredo Pasta" src="https://cdn.shopify.com/s/files/1/0962/3348/8716/files/4F210A0B-E7ED-4F60-8C07-FEE9812887DB.jpg?v=1766849087" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Chicken Alfredo Pasta with Broccoli</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">555 kcal &middot; 49g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;4.80</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">on your next order</p>
          </td></tr>
        </table>
      </td>
    </tr>
  </table>

  <p style="margin:26px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-1px;text-align:center;color:#f5f0e8;">Miss tonight? Order by Sunday 8pm<br/>for Wednesday delivery.</p>
  <div style="margin:22px 0 0;"><table border="0" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;"><tr><td align="center" style="background:#c9a84c;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:16px 34px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.04em;color:#1a2e1a;text-decoration:none;">ORDER NOW</a></td></tr></table></div>
  <p style="margin:28px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;text-align:center;color:#f5f0e8;">Hope to feed you again soon,<br/><strong>Bukr</strong></p>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top:30px;background:#f5f0e8;border-radius:22px;"><tr><td align="center" style="padding:22px 20px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:#666666;">
    <span style="font-size:16px;font-weight:800;color:#1a2e1a;letter-spacing:-0.5px;">prepcuisines</span><br/>
    102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:#666666;">Unsubscribe</a>
  </td></tr></table>

</td></tr></table>
</td></tr></table>
</td></tr></table>
</body></html>
`,
  },
  {
    key: 'winback-deadline-20',
    name: 'Win-back deadline - 20% to 31 Dec (cancelled before Nov)',
    defaultSubject: '{{first_name}}, 20% off every order until 31 Dec - order by 8pm tonight',
    intendedFor: 'cancelled_pre_nov_20',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Welcome back</title>
<style>
@media only screen and (max-width:560px){
  .outer{padding:10px 8px !important;}
  .inner{padding:22px 16px !important;}
  .h1{font-size:32px !important;line-height:1.08 !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 14px !important;}
  .col{display:block !important;width:100% !important;padding:0 0 12px !important;}
  .navpills{display:none !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#ffffff;">
<div style="display:none;max-height:0;overflow:hidden;">20% off every order until 31 December, and DPD is more reliable than ever. Order by 8pm tonight for Sunday delivery.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;"><tr><td align="center" class="outer" style="padding:20px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;background:#ece3d0;border-radius:36px;"><tr><td style="padding:16px;">
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:28px;"><tr><td class="inner" style="padding:28px 28px 32px;">

  <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
    <td valign="middle"><img alt="prepcuisines" src="https://prepcuisines.co.uk/logo-email.png" width="190" style="display:block;width:190px;max-width:100%;height:auto;border:0;"/></td>
    <td class="navpills" align="right" valign="middle" style="font-family:Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.06em;">
      <a href="https://prepcuisines.co.uk/menu" style="display:inline-block;background:#f5f0e8;color:#1a2e1a;text-decoration:none;border-radius:20px;padding:9px 16px;">MENU</a>
    </td>
  </tr></table>

  <p style="margin:30px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.12em;text-align:center;color:#c9a84c;">WELCOME BACK &middot; CLOSES TONIGHT</p>
  <h1 class="h1" style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:44px;line-height:1.05;font-weight:800;letter-spacing:-1.5px;text-align:center;color:#f5f0e8;"><span style="color:#c9a84c;">20% off</span> every order until 31 December.</h1>
  <p style="margin:18px 8px 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;text-align:center;color:#dfe6dc;">Hey {{first_name}}, we'd love to feed you again, so we've put 20% off on your account. Order by 8pm tonight and your box lands this Sunday.</p>
  <div style="margin:26px 0 0;"><table border="0" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;"><tr><td align="center" style="background:#f5f0e8;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:16px 34px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.04em;color:#1a2e1a;text-decoration:none;">PICK MY MEALS</a></td></tr></table></div>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top:34px;"><tr>
    <td class="stack" valign="top" width="50%" style="padding:0 6px 0 0;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:22px;"><tr><td align="center" style="padding:26px 18px;font-family:Helvetica,Arial,sans-serif;color:#1a2e1a;">
        <p style="margin:0;font-size:56px;line-height:1;font-weight:800;letter-spacing:-2px;">20%</p>
        <p style="margin:6px 0 12px;font-size:15px;font-weight:800;">off every order</p>
        <p style="margin:0;font-size:12px;line-height:1.6;">Until 31 December<br/>Applied automatically</p>
      </td></tr></table>
    </td>
    <td class="stack" valign="top" width="50%" style="padding:0 0 0 6px;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:22px;"><tr><td align="center" style="padding:26px 18px;font-family:Helvetica,Arial,sans-serif;color:#1a2e1a;">
        <p style="margin:0;font-size:56px;line-height:1;font-weight:800;letter-spacing:-2px;">&pound;6.40</p>
        <p style="margin:6px 0 12px;font-size:15px;font-weight:800;">a meal</p>
        <p style="margin:0;font-size:12px;line-height:1.6;">Instead of &pound;8.00<br/>Chef-made, high protein</p>
      </td></tr></table>
    </td>
  </tr></table>
  <p style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.5;text-align:center;color:rgba(245,240,232,0.55);">Delivery is charged separately and isn't discounted. Protein pancakes stay at full price.</p>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top:26px;background:#f5f0e8;border-radius:22px;"><tr><td style="padding:20px 22px;font-family:Helvetica,Arial,sans-serif;color:#1a2e1a;">
    <p style="margin:0 0 6px;font-size:15px;font-weight:800;">DPD is now more reliable than ever.</p>
    <p style="margin:0;font-size:13px;line-height:1.6;color:#444444;">If you ever had an issue with a delivery, we're sorry. DPD is back up and running and more reliable than ever, so your meals arrive fresh and on time.</p>
  </td></tr></table>

  <p style="margin:38px 0 14px;font-family:Helvetica,Arial,sans-serif;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-1px;text-align:center;color:#f5f0e8;">On this week's menu</p>
  <table border="0" cellpadding="0" cellspacing="0" width="100%">
    <tr>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Bang Bang Chicken" src="https://prepcuisines.co.uk/bang-bang-chicken.jpg" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Bang Bang Chicken with Rice and Cucumber Slaw</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">525 kcal &middot; 35g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;6.40</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">with your 20% off</p>
          </td></tr>
        </table>
      </td>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Peri Rosa Chicken Rigatoni" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/54E9D387-545B-4D9B-AA99-3F93705571BF.png" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Peri Rosa Chicken Rigatoni with Peas</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">528 kcal &middot; 50g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;6.40</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">with your 20% off</p>
          </td></tr>
        </table>
      </td>
    </tr>
    <tr>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Turkish Beef Pasta" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/ChatGPT%20Image%20Sep%201,%202026,%2006_09_24%20PM.png" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Turkish Beef Pasta with Garlic Yoghurt</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">503 kcal &middot; 51g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;6.40</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">with your 20% off</p>
          </td></tr>
        </table>
      </td>
      <td class="col" valign="top" width="50%" style="padding:0 6px 12px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:20px;overflow:hidden;">
          <tr><td style="font-size:0;line-height:0;"><img alt="Chicken Alfredo Pasta" src="https://cdn.shopify.com/s/files/1/0962/3348/8716/files/4F210A0B-E7ED-4F60-8C07-FEE9812887DB.jpg?v=1766849087" width="236" style="display:block;width:100%;height:auto;border:0;border-radius:20px 20px 0 0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 6px;font-size:14px;font-weight:700;line-height:1.3;color:#1a2e1a;">Chicken Alfredo Pasta with Broccoli</p>
            <p style="margin:0 0 4px;font-size:12px;color:#555555;">555 kcal &middot; 49g protein</p>
            <p style="margin:0;font-size:13px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong style="font-size:15px;">&pound;6.40</strong></p>
            <p style="margin:3px 0 0;font-size:11px;color:#666666;">with your 20% off</p>
          </td></tr>
        </table>
      </td>
    </tr>
  </table>

  <p style="margin:26px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-1px;text-align:center;color:#f5f0e8;">Miss tonight? Order by Sunday 8pm<br/>for Wednesday delivery.</p>
  <div style="margin:22px 0 0;"><table border="0" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;"><tr><td align="center" style="background:#c9a84c;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:16px 34px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.04em;color:#1a2e1a;text-decoration:none;">ORDER NOW</a></td></tr></table></div>
  <p style="margin:28px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;text-align:center;color:#f5f0e8;">Hope to feed you again soon,<br/><strong>Bukr</strong></p>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top:30px;background:#f5f0e8;border-radius:22px;"><tr><td align="center" style="padding:22px 20px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:#666666;">
    <span style="font-size:16px;font-weight:800;color:#1a2e1a;letter-spacing:-0.5px;">prepcuisines</span><br/>
    102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:#666666;">Unsubscribe</a>
  </td></tr></table>

</td></tr></table>
</td></tr></table>
</td></tr></table>
</body></html>
`,
  },
  {
    key: 'weekly-menu',
    name: "This week's menu - fresh meals, order by Thursday",
    defaultSubject: "{{first_name}}, this week's menu is live",
    intendedFor: 'any',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>This week's menu</title>
<style>
@media only screen and (max-width:520px){
  .pad{padding-left:20px !important;padding-right:20px !important;}
  .h1{font-size:28px !important;}
  .mealimg{width:120px !important;}
  .mealimg img{width:120px !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">Fresh chef-made meals, macros on every one. Order by Thursday 8pm for Sunday delivery.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;padding:20px 10px;">
<tr><td align="center">
<table border="0" cellpadding="0" cellspacing="0" width="560" style="max-width:560px;width:100%;">

  <tr><td class="pad" style="background:#1a2e1a;padding:30px 30px 34px;text-align:center;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="400" style="display:block;width:400px;max-width:100%;height:auto;margin:0 auto 26px;border:0;"/>
    <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.12em;color:#c9a84c;">THIS WEEK'S MENU</p>
    <h1 class="h1" style="margin:10px 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:32px;line-height:1.15;color:#f5f0e8;">This week's menu is live.</h1>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:34px 36px 20px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.7;color:#333333;">
    <p style="margin:0 0 14px;">Hey {{first_name}},</p>
    <p style="margin:0;">Chef-made, high protein meals, cooked fresh in Stoke-on-Trent and delivered to your door. Here's some of what's on this week, with the macros on every one:</p>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:0 36px 14px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:12px;overflow:hidden;">
      <tr>
        <td class="mealimg" width="170" valign="middle" style="width:170px;background:#e8e0d0;"><img alt="Bang Bang Chicken" src="https://www.prepcuisines.co.uk/bang-bang-chicken.jpg" width="170" style="display:block;width:170px;height:auto;border:0;"/></td>
        <td valign="middle" style="padding:14px 16px;font-family:Helvetica,Arial,sans-serif;">
          <p style="margin:0 0 6px;font-size:15px;font-weight:700;line-height:1.3;color:#1a2e1a;">Bang Bang Chicken with Rice and Cucumber Slaw</p>
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#555555;">525 kcal &middot; 35g protein</p>
          <p style="margin:0;font-size:13px;color:#1a2e1a;"><strong>&pound;8.00</strong></p>
        </td>
      </tr>
    </table>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:0 36px 14px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:12px;overflow:hidden;">
      <tr>
        <td class="mealimg" width="170" valign="middle" style="width:170px;background:#e8e0d0;"><img alt="Peri Rosa Chicken Rigatoni" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/54E9D387-545B-4D9B-AA99-3F93705571BF.png" width="170" style="display:block;width:170px;height:auto;border:0;"/></td>
        <td valign="middle" style="padding:14px 16px;font-family:Helvetica,Arial,sans-serif;">
          <p style="margin:0 0 6px;font-size:15px;font-weight:700;line-height:1.3;color:#1a2e1a;">Peri Rosa Chicken Rigatoni with Peas</p>
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#555555;">528 kcal &middot; 50g protein</p>
          <p style="margin:0;font-size:13px;color:#1a2e1a;"><strong>&pound;8.00</strong></p>
        </td>
      </tr>
    </table>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:0 36px 14px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:12px;overflow:hidden;">
      <tr>
        <td class="mealimg" width="170" valign="middle" style="width:170px;background:#e8e0d0;"><img alt="Turkish Beef Pasta" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/ChatGPT%20Image%20Sep%201,%202026,%2006_09_24%20PM.png" width="170" style="display:block;width:170px;height:auto;border:0;"/></td>
        <td valign="middle" style="padding:14px 16px;font-family:Helvetica,Arial,sans-serif;">
          <p style="margin:0 0 6px;font-size:15px;font-weight:700;line-height:1.3;color:#1a2e1a;">Turkish Beef Pasta with Garlic Yoghurt</p>
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#555555;">503 kcal &middot; 51g protein</p>
          <p style="margin:0;font-size:13px;color:#1a2e1a;"><strong>&pound;8.00</strong></p>
        </td>
      </tr>
    </table>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:0 36px 14px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;border-radius:12px;overflow:hidden;">
      <tr>
        <td class="mealimg" width="170" valign="middle" style="width:170px;background:#e8e0d0;"><img alt="Protein Pancakes with Strawberries" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/CB1E6F27-C090-4571-A6FC-4BF56089FA02.png" width="170" style="display:block;width:170px;height:auto;border:0;"/></td>
        <td valign="middle" style="padding:14px 16px;font-family:Helvetica,Arial,sans-serif;">
          <p style="margin:0 0 6px;font-size:15px;font-weight:700;line-height:1.3;color:#1a2e1a;">Protein Pancakes with Strawberries</p>
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#555555;">374 kcal &middot; 25g protein</p>
          <p style="margin:0;font-size:13px;color:#1a2e1a;"><strong>&pound;4.49</strong></p>
        </td>
      </tr>
    </table>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:16px 36px 8px;text-align:center;">
    <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.12em;color:#c9a84c;">ALSO ON THIS WEEK</p>
  </td></tr>
  <tr><td class="pad" style="background:#ffffff;padding:8px 36px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:12px;">
      <tr><td style="padding:18px 24px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#f5f0e8;">
        <p style="margin:0;padding:9px 0;border-bottom:1px solid rgba(245,240,232,0.15);"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; Chicken Alfredo Pasta with Broccoli</p><p style="margin:0;padding:9px 0;border-bottom:1px solid rgba(245,240,232,0.15);"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; Chicken Burrito Bowl</p><p style="margin:0;padding:9px 0;border-bottom:1px solid rgba(245,240,232,0.15);"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; Creamy Cajun Chicken with Rice and Peas</p><p style="margin:0;padding:9px 0;border-bottom:1px solid rgba(245,240,232,0.15);"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; Crispy Chickpeas &amp; Hot Honey Halloumi</p><p style="margin:0;padding:9px 0;border-bottom:1px solid rgba(245,240,232,0.15);"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; Garlic Herb Cajun Chicken with Mash and Green Beans</p><p style="margin:0;padding:9px 0;border-bottom:1px solid rgba(245,240,232,0.15);"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; Jerk Chicken with Rice, Kidney Beans and Carrots</p><p style="margin:0;padding:9px 0;border-bottom:1px solid rgba(245,240,232,0.15);"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; Mexican Chicken Rice Cazuela with Peppers</p><p style="margin:0;padding:9px 0;border-bottom:1px solid rgba(245,240,232,0.15);"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; Mexicano Burrito</p><p style="margin:0;padding:9px 0 0;"><span style="color:#c9a84c;font-weight:700;">&#10003;</span>&nbsp; Sweet Chilli Chicken with Rice, Peppers and Green Beans</p>
      </td></tr>
    </table>
    <p style="margin:12px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:#555555;text-align:center;">Plus overnight oats and protein cookie dough, to make it a full week.</p>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:26px 36px 40px;text-align:center;font-family:Helvetica,Arial,sans-serif;">
    <table border="0" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;">
      <tr><td align="center" style="background:#1a2e1a;border-radius:40px;">
        <a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:16px 36px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.06em;color:#f5f0e8;text-decoration:none;">SEE THE FULL MENU</a>
      </td></tr>
    </table>
    <p style="margin:20px 0 0;font-size:14px;line-height:1.7;color:#555555;">If you have a discount waiting on your account, it's applied automatically at checkout.</p>
    <p style="margin:14px 0 0;font-size:13px;line-height:1.7;color:#777777;">Sunday delivery: order by Thursday 8pm<br/>Wednesday delivery: order by Sunday 8pm</p>
    <p style="margin:18px 0 0;font-size:15px;color:#333333;">Hope to feed you soon,<br/><strong>Bukr</strong></p>
  </td></tr>

  <tr><td align="center" style="background:#1a2e1a;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>

</table>
</td></tr>
</table>
</body></html>
`,
  },
  {
    key: 'winback-20-dpd',
    name: 'Win-back - DPD fixed, 20% to 31 Dec',
    defaultSubject: '{{first_name}}, 20% off every order until 31 December',
    intendedFor: 'cancelled_20',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>20% off until 31 December</title>
<style>
@media only screen and (max-width:520px){
  .pad{padding-left:20px !important;padding-right:20px !important;}
  .h1{font-size:28px !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 14px !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">20% off every order until 31 December, and DPD is more reliable than ever.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;padding:20px 10px;">
<tr><td align="center">
<table border="0" cellpadding="0" cellspacing="0" width="560" style="max-width:560px;width:100%;">

  <tr><td class="pad" style="background:#1a2e1a;padding:30px 30px 34px;text-align:center;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="400" style="display:block;width:400px;max-width:100%;height:auto;margin:0 auto 26px;border:0;"/>
    <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.12em;color:#c9a84c;">WE'D LOVE TO FEED YOU AGAIN</p>
    <h1 class="h1" style="margin:10px 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:32px;line-height:1.15;color:#f5f0e8;">20% off every order until 31 December.</h1>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:34px 36px 8px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.7;color:#333333;">
    <p style="margin:0 0 14px;">Hey {{first_name}},</p>
    <p style="margin:0 0 14px;">We'd love to feed you again, so we've put 20% off on your account:</p>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:20px 36px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:12px;">
      <tr><td align="center" style="padding:28px 16px;">
        <p style="margin:0;font-family:Georgia,serif;font-size:56px;line-height:1;color:#1a2e1a;">20%</p>
        <p style="margin:6px 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;color:#1a2e1a;">off every order</p>
        <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.5;color:#1a2e1a;">until 31 December, applied automatically</p>
      </td></tr>
    </table>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:20px 36px 40px;text-align:center;font-family:Helvetica,Arial,sans-serif;">
    <p style="margin:0 0 20px;font-size:14px;line-height:1.7;color:#555555;">Chef-made, high protein, from £4.80 a meal. Heat, eat, done.</p>
    <table border="0" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;">
      <tr><td align="center" style="background:#1a2e1a;border-radius:40px;">
        <a href="https://prepcuisines.co.uk/login" style="display:inline-block;padding:16px 36px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.06em;color:#f5f0e8;text-decoration:none;">LOG IN AND ORDER</a>
      </td></tr>
    </table>
    <p style="margin:20px 0 0;font-size:13px;line-height:1.7;color:#777777;">Sunday delivery: order by Thursday 8pm<br/>Wednesday delivery: order by Sunday 8pm</p>
    <p style="margin:18px 0 0;font-size:15px;color:#333333;">Hope to feed you again soon,<br/><strong>Bukr</strong></p>
    <p style="margin:22px 0 0;font-size:12px;line-height:1.6;color:#888888;">P.S. If you ever had an issue with a delivery, we're sorry. DPD is back up and running and more reliable than ever.</p>
  </td></tr>

  <tr><td align="center" style="background:#1a2e1a;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>

</table>
</td></tr>
</table>
</body></html>
`,
  },
  {
    key: 'winback-40-dpd',
    name: 'Win-back - DPD fixed, 40% then 20% to 31 Dec',
    defaultSubject: '{{first_name}}, your 40% off is waiting (DPD is more reliable than ever)',
    intendedFor: 'cancelled_40',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>your 40% off is waiting</title>
<style>
@media only screen and (max-width:520px){
  .pad{padding-left:20px !important;padding-right:20px !important;}
  .h1{font-size:28px !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 14px !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">DPD is more reliable than ever, your 40% off is still waiting, then 20% off until 31 December.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;padding:20px 10px;">
<tr><td align="center">
<table border="0" cellpadding="0" cellspacing="0" width="560" style="max-width:560px;width:100%;">

  <tr><td class="pad" style="background:#1a2e1a;padding:30px 30px 34px;text-align:center;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="400" style="display:block;width:400px;max-width:100%;height:auto;margin:0 auto 26px;border:0;"/>
    <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.12em;color:#c9a84c;">WE'D LOVE TO FEED YOU AGAIN</p>
    <h1 class="h1" style="margin:10px 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:32px;line-height:1.15;color:#f5f0e8;">Your 40% off is still waiting.</h1>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:34px 36px 8px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.7;color:#333333;">
    <p style="margin:0 0 14px;">Hey {{first_name}},</p>
    <p style="margin:0 0 14px;">We've kept your discount safe for you, and there's a bit more on top:</p>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:20px 36px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      <td class="stack" valign="top" width="50%" style="padding:0 8px 0 0;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:12px;">
          <tr><td align="center" style="padding:26px 14px;">
            <p style="margin:0;font-family:Georgia,serif;font-size:50px;line-height:1;color:#1a2e1a;">40%</p>
            <p style="margin:6px 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;color:#1a2e1a;">off your next order</p>
            <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#1a2e1a;">applied automatically</p>
          </td></tr>
        </table>
      </td>
      <td class="stack" valign="top" width="50%" style="padding:0 0 0 8px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:12px;">
          <tr><td align="center" style="padding:26px 14px;">
            <p style="margin:0;font-family:Georgia,serif;font-size:50px;line-height:1;color:#c9a84c;">20%</p>
            <p style="margin:6px 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;color:#f5f0e8;">off every order after</p>
            <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#f5f0e8;">until 31 December</p>
          </td></tr>
        </table>
      </td>
    </tr></table>
  </td></tr>

  <tr><td class="pad" style="background:#ffffff;padding:20px 36px 40px;text-align:center;font-family:Helvetica,Arial,sans-serif;">
    <p style="margin:0 0 20px;font-size:14px;line-height:1.7;color:#555555;">Chef-made, high protein, from £4.80 a meal. Heat, eat, done.</p>
    <table border="0" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;">
      <tr><td align="center" style="background:#1a2e1a;border-radius:40px;">
        <a href="https://prepcuisines.co.uk/login" style="display:inline-block;padding:16px 36px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.06em;color:#f5f0e8;text-decoration:none;">LOG IN AND ORDER</a>
      </td></tr>
    </table>
    <p style="margin:20px 0 0;font-size:13px;line-height:1.7;color:#777777;">Sunday delivery: order by Thursday 8pm<br/>Wednesday delivery: order by Sunday 8pm</p>
    <p style="margin:18px 0 0;font-size:15px;color:#333333;">Hope to feed you again soon,<br/><strong>Bukr</strong></p>
    <p style="margin:22px 0 0;font-size:12px;line-height:1.6;color:#888888;">P.S. If you ever had an issue with a delivery, we're sorry. DPD is back up and running and more reliable than ever.</p>
  </td></tr>

  <tr><td align="center" style="background:#1a2e1a;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>

</table>
</td></tr>
</table>
</body></html>
`,
  },
  {
    key: 'winback-40',
    name: 'Win-back - your 40% is waiting',
    defaultSubject: '{{first_name}}, your 40% off is waiting',
    intendedFor: 'cancelled_40',
    nameFallback: 'there',
    html: plain([
      'Hey {{first_name}},',
      'Quick one. Your <strong>40% off your next order</strong> is still waiting on your account. No code needed, it comes off automatically when you come back.',
      'Chef-made, high protein, from £4.80 a meal. Heat, eat, done.',
      'Log in to restart your subscription: <a href="https://prepcuisines.co.uk/login" style="color:#1a2e1a;font-weight:600;">prepcuisines.co.uk/login</a>',
      CUTOFFS,
      '— Bukr',
    ]),
  },
  {
    key: 'payday',
    name: 'Payday deal',
    defaultSubject: '{{first_name}}, payday = 40% off your first box',
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: plain([
      'Hey {{first_name}},',
      "Payday's here, so here's the deal:",
      '<strong>40% off your first box.</strong> No code needed.<br/>Chef-made, high protein, from £4.80 a meal.',
      '<strong>New:</strong> add protein pancakes for just <strong>£1.99</strong>. Breakfast sorted too.',
      'Treat yourself properly this month. No cooking, no washing up, no takeaway guilt.',
      ORDER_LINK,
      CUTOFFS,
      '— Bukr',
    ]),
  },
  {
    key: 'payday-last-call',
    name: 'Payday deal - last reminder',
    defaultSubject: '{{first_name}}, last payday reminder: 40% off',
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: plain([
      'Hey {{first_name}},',
      'Quick one. If payday has landed, your <strong>40% off your first box</strong> is still waiting. No code needed.',
      '<strong>New:</strong> add protein pancakes for just <strong>£1.99</strong>. Breakfast sorted too.',
      'Chef-made, high protein, from £4.80 a meal. Heat, eat, done.',
      ORDER_LINK,
      CUTOFFS,
      '— Bukr',
    ]),
  },
  {
    key: 'fired-whats-for-dinner',
    name: "You're fired - What's for dinner?",
    defaultSubject: "you're fired",
    intendedFor: 'not_subscribed',
    html: "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>you're fired \u2014 what's for dinner</title>\n<style>\n@media only screen and (max-width:520px){\n  .pad{padding-left:20px !important;padding-right:20px !important;}\n  .h1{font-size:30px !important;}\n  .stack{display:block !important;width:100% !important;padding:0 0 16px !important;}\n}\n</style></head>\n<body style=\"margin:0;padding:0;background:#f5f0e8;\">\n<!-- Preheader -->\n<div style=\"display:none;max-height:0;overflow:hidden;\">Every night, the same question. Consider this your notice.</div>\n<table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"background:#f5f0e8;padding:20px 10px;\">\n<tr><td align=\"center\">\n<table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"560\" style=\"max-width:560px;width:100%;\">\n\n  <!-- Top: green with logo + mail window -->\n  <tr><td class=\"pad\" style=\"background:#1a2e1a;padding:30px 30px 40px;\">\n    <img alt=\"prepcuisines\" src=\"https://www.prepcuisines.co.uk/logo-email.png\" width=\"170\" style=\"display:block;height:auto;margin:0 auto 28px;\"/>\n\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"background:#ffffff;border-radius:10px;\">\n      <tr><td style=\"background:#ece6da;border-radius:10px 10px 0 0;padding:11px 14px;\">\n        <span style=\"display:inline-block;width:11px;height:11px;border-radius:6px;background:#e05b4f;margin-right:5px;\"></span><span style=\"display:inline-block;width:11px;height:11px;border-radius:6px;background:#e7b53c;margin-right:5px;\"></span><span style=\"display:inline-block;width:11px;height:11px;border-radius:6px;background:#5bb35a;\"></span>\n      </td></tr>\n      <tr><td style=\"padding:4px 20px 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#8a8a8a;\">\n        <p style=\"margin:0;padding:10px 0;border-bottom:1px solid #eee;\">To: <strong style=\"color:#1a2e1a;\">What's for dinner?</strong></p>\n        <p style=\"margin:0;padding:10px 0;border-bottom:1px solid #eee;\">Cc: <strong style=\"color:#1a2e1a;\">\"I don't mind, what do you fancy?\"</strong></p>\n        <p style=\"margin:0;padding:10px 0;border-bottom:1px solid #eee;\">Subject: <strong style=\"color:#1a2e1a;\">you're fired</strong></p>\n      </td></tr>\n      <tr><td style=\"padding:18px 20px 24px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.65;color:#222222;\">\n        <p style=\"margin:0 0 14px;\">Consider this your notice, effective immediately.</p>\n        <p style=\"margin:0 0 6px;\">I'm off to:</p>\n        <p style=\"margin:0 0 14px;\">\n          - skip the food shop and the cooking<br/>\n          - save hours every single week<br/>\n          - have my meals prepped for the whole week before Monday<br/>\n          - eat healthy without even thinking about it<br/>\n          - actually feel good for once\n        </p>\n        <p style=\"margin:0 0 14px;\">If you need me, I'll be eating. Pls don't reach out\u2026</p>\n        <p style=\"margin:0;font-weight:700;\">{{first_name}} x</p>\n      </td></tr>\n    </table>\n\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" align=\"center\" style=\"margin:28px auto 0;\">\n      <tr><td align=\"center\" style=\"background:#c9a84c;border-radius:40px;\">\n        <a href=\"https://prepcuisines.co.uk/menu\" style=\"display:inline-block;padding:16px 36px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;text-decoration:none;\">SORT MY DINNERS</a>\n      </td></tr>\n    </table>\n  </td></tr>\n\n  <!-- Middle: the case -->\n  <tr><td class=\"pad\" style=\"background:#ffffff;padding:44px 36px 16px;text-align:center;\">\n    <h1 class=\"h1\" style=\"margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:34px;line-height:1.15;color:#1a2e1a;\">Honestly? \"What's for dinner?\" has been doing your head in for ages.</h1>\n    <p style=\"margin:0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.7;color:#444444;\">\n      Every night, the same question. Nothing in, nothing sounds good, and it ends in a takeaway you didn't really want. So sack it.\n      <strong style=\"color:#1a2e1a;\">Pick your meals once, we cook them fresh, they arrive chilled.</strong> Every dinner, already decided x\n    </p>\n  </td></tr>\n\n  <!-- Week decided -->\n  <tr><td class=\"pad\" style=\"background:#ffffff;padding:32px 36px 0;\">\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"border:2px solid #1a2e1a;border-radius:12px;\">\n      <tr><td style=\"padding:22px 24px 6px;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:700;color:#6b7a6b;\">What's for dinner this week?</td></tr>\n      <tr><td style=\"padding:0 24px;font-family:Helvetica,Arial,sans-serif;font-size:15px;color:#1a2e1a;\">\n        <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\"><tr><td style=\"padding:10px 0;border-bottom:1px solid #e8e0d0;\">Monday</td><td align=\"right\" style=\"padding:10px 0;border-bottom:1px solid #e8e0d0;font-weight:700;color:#1a2e1a;\"><span style=\"color:#c9a84c;\">\u2713</span> Decided</td></tr><tr><td style=\"padding:10px 0;border-bottom:1px solid #e8e0d0;\">Tuesday</td><td align=\"right\" style=\"padding:10px 0;border-bottom:1px solid #e8e0d0;font-weight:700;color:#1a2e1a;\"><span style=\"color:#c9a84c;\">\u2713</span> Decided</td></tr><tr><td style=\"padding:10px 0;border-bottom:1px solid #e8e0d0;\">Wednesday</td><td align=\"right\" style=\"padding:10px 0;border-bottom:1px solid #e8e0d0;font-weight:700;color:#1a2e1a;\"><span style=\"color:#c9a84c;\">\u2713</span> Decided</td></tr><tr><td style=\"padding:10px 0;border-bottom:1px solid #e8e0d0;\">Thursday</td><td align=\"right\" style=\"padding:10px 0;border-bottom:1px solid #e8e0d0;font-weight:700;color:#1a2e1a;\"><span style=\"color:#c9a84c;\">\u2713</span> Decided</td></tr><tr><td style=\"padding:10px 0;\">Friday</td><td align=\"right\" style=\"padding:10px 0;font-weight:700;color:#1a2e1a;\"><span style=\"color:#c9a84c;\">\u2713</span> Decided</td></tr></table>\n      </td></tr>\n      <tr><td align=\"center\" style=\"background:#1a2e1a;border-radius:0 0 10px 10px;padding:20px 24px;\">\n        <p style=\"margin:0;font-family:Georgia,serif;font-size:30px;line-height:1.1;color:#c9a84c;\">Asked and answered</p>\n        <p style=\"margin:4px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#f5f0e8;\">in about two minutes, once a week</p>\n      </td></tr>\n    </table>\n  </td></tr>\n\n  <!-- Checklist card + offer -->\n  <tr><td class=\"pad\" style=\"background:#ffffff;padding:28px 36px 44px;\">\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\"><tr>\n      <td class=\"stack\" valign=\"top\" width=\"58%\" style=\"padding:0 10px 16px 0;\">\n        <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"background:#1a2e1a;border-radius:12px;\">\n          <tr><td style=\"padding:22px 22px 8px;font-family:Georgia,serif;font-size:22px;color:#c9a84c;\">prepcuisines</td></tr>\n          <tr><td style=\"padding:0 22px 20px;font-family:Helvetica,Arial,sans-serif;font-size:14px;color:#f5f0e8;line-height:1.4;\">\n            <p style=\"margin:0;padding:12px 0;border-bottom:1px solid rgba(245,240,232,0.15);\"><span style=\"color:#c9a84c;font-weight:700;\">\u2713</span>&nbsp; No 7pm fridge stare</p>\n            <p style=\"margin:0;padding:12px 0;border-bottom:1px solid rgba(245,240,232,0.15);\"><span style=\"color:#c9a84c;font-weight:700;\">\u2713</span>&nbsp; No \"what do you fancy?\"</p>\n            <p style=\"margin:0;padding:12px 0;border-bottom:1px solid rgba(245,240,232,0.15);\"><span style=\"color:#c9a84c;font-weight:700;\">\u2713</span>&nbsp; No last-minute takeaway</p>\n            <p style=\"margin:0;padding:12px 0;border-bottom:1px solid rgba(245,240,232,0.15);\"><span style=\"color:#c9a84c;font-weight:700;\">\u2713</span>&nbsp; Chef-made from fresh</p>\n            <p style=\"margin:0;padding:12px 0 0;\"><span style=\"color:#c9a84c;font-weight:700;\">\u2713</span>&nbsp; Every dinner decided</p>\n          </td></tr>\n        </table>\n      </td>\n      <td class=\"stack\" valign=\"middle\" width=\"42%\" style=\"padding:0 0 16px 10px;\">\n        <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"background:#c9a84c;border-radius:12px;\">\n          <tr><td align=\"center\" style=\"padding:30px 16px;\">\n            <p style=\"margin:0;font-family:Georgia,serif;font-size:52px;line-height:1;color:#1a2e1a;\">40%</p>\n            <p style=\"margin:6px 0 14px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;color:#1a2e1a;\">off your first box</p>\n            <p style=\"margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#1a2e1a;\">then 20% off your next 5 when you subscribe</p>\n          </td></tr>\n        </table>\n      </td>\n    </tr></table>\n\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" align=\"center\" style=\"margin:18px auto 0;\">\n      <tr><td align=\"center\" style=\"background:#1a2e1a;border-radius:40px;\">\n        <a href=\"https://prepcuisines.co.uk/menu\" style=\"display:inline-block;padding:16px 36px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.06em;color:#f5f0e8;text-decoration:none;\">PICK THIS WEEK'S MEALS</a>\n      </td></tr>\n    </table>\n  </td></tr>\n\n  <!-- Footer -->\n  <tr><td align=\"center\" style=\"background:#1a2e1a;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);\">\n    prepcuisines \u00b7 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>\n    <a href=\"{{unsubscribe_url}}\" style=\"color:rgba(245,240,232,0.5);\">Unsubscribe</a>\n  </td></tr>\n\n</table>\n</td></tr>\n</table>\n</body></html>\n",
  },
  {
    key: 'fired-week-back',
    name: "You're fired - Get your week back",
    defaultSubject: "you're fired",
    intendedFor: 'not_subscribed',
    html: "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>you're fired</title>\n<style>\n@media only screen and (max-width:520px){\n  .pad{padding-left:20px !important;padding-right:20px !important;}\n  .h1{font-size:30px !important;}\n  .stack{display:block !important;width:100% !important;padding:0 0 16px !important;}\n}\n</style></head>\n<body style=\"margin:0;padding:0;background:#f5f0e8;\">\n<!-- Preheader -->\n<div style=\"display:none;max-height:0;overflow:hidden;\">5 hours a week. Consider this your notice.</div>\n<table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"background:#f5f0e8;padding:20px 10px;\">\n<tr><td align=\"center\">\n<table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"560\" style=\"max-width:560px;width:100%;\">\n\n  <!-- Top: green with logo + mail window -->\n  <tr><td class=\"pad\" style=\"background:#1a2e1a;padding:30px 30px 40px;\">\n    <img alt=\"prepcuisines\" src=\"https://www.prepcuisines.co.uk/logo-email.png\" width=\"170\" style=\"display:block;height:auto;margin:0 auto 28px;\"/>\n\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"background:#ffffff;border-radius:10px;\">\n      <tr><td style=\"background:#ece6da;border-radius:10px 10px 0 0;padding:11px 14px;\">\n        <span style=\"display:inline-block;width:11px;height:11px;border-radius:6px;background:#e05b4f;margin-right:5px;\"></span><span style=\"display:inline-block;width:11px;height:11px;border-radius:6px;background:#e7b53c;margin-right:5px;\"></span><span style=\"display:inline-block;width:11px;height:11px;border-radius:6px;background:#5bb35a;\"></span>\n      </td></tr>\n      <tr><td style=\"padding:4px 20px 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#8a8a8a;\">\n        <p style=\"margin:0;padding:10px 0;border-bottom:1px solid #eee;\">To: <strong style=\"color:#1a2e1a;\">Cooking</strong></p>\n        <p style=\"margin:0;padding:10px 0;border-bottom:1px solid #eee;\">Cc: <strong style=\"color:#1a2e1a;\">the washing up</strong></p>\n        <p style=\"margin:0;padding:10px 0;border-bottom:1px solid #eee;\">Subject: <strong style=\"color:#1a2e1a;\">you're fired</strong></p>\n      </td></tr>\n      <tr><td style=\"padding:18px 20px 24px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.65;color:#222222;\">\n        <p style=\"margin:0 0 14px;\">Consider this your notice, effective immediately.</p>\n        <p style=\"margin:0 0 6px;\">I'm off to:</p>\n        <p style=\"margin:0 0 14px;\">\n          - get my week back (5 hours of it, to be exact)<br/>\n          - never cook after a long day again<br/>\n          - leave the kitchen clean for once<br/>\n          - say goodbye to the washing-up pile forever\n        </p>\n        <p style=\"margin:0 0 14px;\">If you need me, I'll be on the sofa. Pls don't reach out\u2026</p>\n        <p style=\"margin:0;font-weight:700;\">{{first_name}} x</p>\n      </td></tr>\n    </table>\n\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" align=\"center\" style=\"margin:28px auto 0;\">\n      <tr><td align=\"center\" style=\"background:#c9a84c;border-radius:40px;\">\n        <a href=\"https://prepcuisines.co.uk/menu\" style=\"display:inline-block;padding:16px 36px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;text-decoration:none;\">GET YOUR WEEK BACK</a>\n      </td></tr>\n    </table>\n  </td></tr>\n\n  <!-- Middle: the case -->\n  <tr><td class=\"pad\" style=\"background:#ffffff;padding:44px 36px 16px;text-align:center;\">\n    <h1 class=\"h1\" style=\"margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:34px;line-height:1.15;color:#1a2e1a;\">Honestly? Cooking's been stealing your week for ages.</h1>\n    <p style=\"margin:0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.7;color:#444444;\">\n      The food shop, the prep, the cooking, the cleaning, the washing up. It all adds up. So sack it.\n      <strong style=\"color:#1a2e1a;\">Pick your meals, we cook them fresh, they arrive chilled.</strong> Heat, eat, done x\n    </p>\n  </td></tr>\n\n  <!-- Hours back -->\n  <tr><td class=\"pad\" style=\"background:#ffffff;padding:32px 36px 0;\">\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"border:2px solid #1a2e1a;border-radius:12px;\">\n      <tr><td style=\"padding:22px 24px 6px;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:700;color:#6b7a6b;\">Where your week goes</td></tr>\n      <tr><td style=\"padding:0 24px;font-family:Helvetica,Arial,sans-serif;font-size:15px;color:#1a2e1a;\">\n        <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\">\n          <tr><td style=\"padding:10px 0;border-bottom:1px solid #e8e0d0;\">Food shop</td><td align=\"right\" style=\"padding:10px 0;border-bottom:1px solid #e8e0d0;font-weight:700;\">1 hr</td></tr>\n          <tr><td style=\"padding:10px 0;border-bottom:1px solid #e8e0d0;\">Prep and cooking</td><td align=\"right\" style=\"padding:10px 0;border-bottom:1px solid #e8e0d0;font-weight:700;\">3 hrs</td></tr>\n          <tr><td style=\"padding:10px 0;\">Cleaning and washing up</td><td align=\"right\" style=\"padding:10px 0;font-weight:700;\">1 hr</td></tr>\n        </table>\n      </td></tr>\n      <tr><td align=\"center\" style=\"background:#1a2e1a;border-radius:0 0 10px 10px;padding:20px 24px;\">\n        <p style=\"margin:0;font-family:Georgia,serif;font-size:30px;line-height:1.1;color:#c9a84c;\">5 hours back</p>\n        <p style=\"margin:4px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#f5f0e8;\">every single week</p>\n      </td></tr>\n    </table>\n  </td></tr>\n\n  <!-- Checklist card + offer -->\n  <tr><td class=\"pad\" style=\"background:#ffffff;padding:28px 36px 44px;\">\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\"><tr>\n      <td class=\"stack\" valign=\"top\" width=\"58%\" style=\"padding:0 10px 16px 0;\">\n        <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"background:#1a2e1a;border-radius:12px;\">\n          <tr><td style=\"padding:22px 22px 8px;font-family:Georgia,serif;font-size:22px;color:#c9a84c;\">prepcuisines</td></tr>\n          <tr><td style=\"padding:0 22px 20px;font-family:Helvetica,Arial,sans-serif;font-size:14px;color:#f5f0e8;line-height:1.4;\">\n            <p style=\"margin:0;padding:12px 0;border-bottom:1px solid rgba(245,240,232,0.15);\"><span style=\"color:#c9a84c;font-weight:700;\">\u2713</span>&nbsp; No cooking</p>\n            <p style=\"margin:0;padding:12px 0;border-bottom:1px solid rgba(245,240,232,0.15);\"><span style=\"color:#c9a84c;font-weight:700;\">\u2713</span>&nbsp; No cleaning</p>\n            <p style=\"margin:0;padding:12px 0;border-bottom:1px solid rgba(245,240,232,0.15);\"><span style=\"color:#c9a84c;font-weight:700;\">\u2713</span>&nbsp; No washing up</p>\n            <p style=\"margin:0;padding:12px 0;border-bottom:1px solid rgba(245,240,232,0.15);\"><span style=\"color:#c9a84c;font-weight:700;\">\u2713</span>&nbsp; Chef-made from fresh</p>\n            <p style=\"margin:0;padding:12px 0 0;\"><span style=\"color:#c9a84c;font-weight:700;\">\u2713</span>&nbsp; Your week back</p>\n          </td></tr>\n        </table>\n      </td>\n      <td class=\"stack\" valign=\"middle\" width=\"42%\" style=\"padding:0 0 16px 10px;\">\n        <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"background:#c9a84c;border-radius:12px;\">\n          <tr><td align=\"center\" style=\"padding:30px 16px;\">\n            <p style=\"margin:0;font-family:Georgia,serif;font-size:52px;line-height:1;color:#1a2e1a;\">40%</p>\n            <p style=\"margin:6px 0 14px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;color:#1a2e1a;\">off your first box</p>\n            <p style=\"margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#1a2e1a;\">then 20% off your next 5 when you subscribe</p>\n          </td></tr>\n        </table>\n      </td>\n    </tr></table>\n\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" align=\"center\" style=\"margin:18px auto 0;\">\n      <tr><td align=\"center\" style=\"background:#1a2e1a;border-radius:40px;\">\n        <a href=\"https://prepcuisines.co.uk/menu\" style=\"display:inline-block;padding:16px 36px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.06em;color:#f5f0e8;text-decoration:none;\">SEE THIS WEEK'S MENU</a>\n      </td></tr>\n    </table>\n  </td></tr>\n\n  <!-- Footer -->\n  <tr><td align=\"center\" style=\"background:#1a2e1a;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);\">\n    prepcuisines \u00b7 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>\n    <a href=\"{{unsubscribe_url}}\" style=\"color:rgba(245,240,232,0.5);\">Unsubscribe</a>\n  </td></tr>\n\n</table>\n</td></tr>\n</table>\n</body></html>\n",
  },
  {
    key: 'welcome-offer-leads',
    name: "Welcome offer - 40% off first order, then 20% for 5 (leads)",
    defaultSubject: "{{first_name}}, 40% off your first order",
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>40% off your first order</title>\n<style>\n@media only screen and (max-width:520px){\n  .pad{padding-left:20px !important;padding-right:20px !important;}\n  .h1{font-size:34px !important;}\n  .stack{display:block !important;width:100% !important;padding:0 0 12px !important;}\n  .then{display:block !important;width:100% !important;padding:6px 0 !important;}\n}\n</style></head>\n<body style=\"margin:0;padding:0;background:#f5f0e8;\">\n<div style=\"display:none;max-height:0;overflow:hidden;\">40% off your first order, then 20% off your next 5.</div>\n<table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"background:#f5f0e8;padding:20px 10px;\">\n<tr><td align=\"center\">\n<table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"560\" style=\"max-width:560px;width:100%;\">\n\n  <!-- Offer bar -->\n  <tr><td class=\"pad\" align=\"center\" style=\"background:#1a2e1a;padding:18px 24px;\">\n    <p style=\"margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:22px;color:#f5f0e8;\"><span style=\"color:#c9a84c;\">Welcome offer:</span> 40% off your first order</p>\n    <p style=\"margin:4px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;color:#e8d5b0;\">then 20% off your next 5 orders</p>\n  </td></tr>\n\n  <!-- Headline -->\n  <tr><td class=\"pad\" align=\"center\" style=\"background:#e8d5b0;padding:34px 28px 30px;\">\n    <h1 class=\"h1\" style=\"margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:42px;line-height:1.08;color:#1a2e1a;\">Dinner, sorted<br/>for the week.</h1>\n  </td></tr>\n\n  <!-- Hero -->\n  <tr><td style=\"background:#e8d5b0;padding:0 24px 0;\">\n    <img alt=\"Chef-made prepcuisines meals\" src=\"https://www.prepcuisines.co.uk/meals-flatlay.jpg\" width=\"512\" style=\"display:block;width:100%;max-width:512px;height:auto;margin:0 auto;border:0;border-radius:14px 14px 0 0;\"/>\n  </td></tr>\n  <tr><td align=\"center\" style=\"background:#c9a84c;padding:20px 24px;\">\n    <a href=\"https://prepcuisines.co.uk/menu\" style=\"display:inline-block;background:#1a2e1a;color:#f5f0e8;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;letter-spacing:0.03em;text-decoration:none;padding:16px 36px;border-radius:999px;\">CLAIM 40% OFF</a>\n  </td></tr>\n\n  <!-- Story -->\n  <tr><td class=\"pad\" style=\"background:#f5f0e8;padding:38px 36px 10px;font-family:Helvetica,Arial,sans-serif;font-size:17px;line-height:1.6;color:#1a2e1a;\">\n    <p style=\"margin:0 0 14px;\">Hey {{first_name}},</p>\n    <p style=\"margin:0 0 14px;\">Long days, dark evenings and a fridge that somehow never has dinner in it.</p>\n    <p style=\"margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:22px;line-height:1.3;color:#9a7c45;\">prepcuisines takes dinner off your list: chef-made, high protein meals, delivered fresh to your door.</p>\n  </td></tr>\n\n  <!-- Photos -->\n  <tr><td class=\"pad\" style=\"background:#f5f0e8;padding:10px 36px 30px;\">\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\"><tr>\n      <td class=\"stack\" valign=\"top\" width=\"50%\" style=\"padding:0 6px 0 0;\"><img alt=\"High protein meals\" src=\"https://www.prepcuisines.co.uk/embrace-the-gains.jpg\" width=\"244\" style=\"display:block;width:100%;height:auto;border-radius:12px;border:0;\"/></td>\n      <td class=\"stack\" valign=\"top\" width=\"50%\" style=\"padding:0 0 0 6px;\"><img alt=\"Our chef at work\" src=\"https://www.prepcuisines.co.uk/cheffing-cooking.jpg\" width=\"244\" style=\"display:block;width:100%;height:auto;border-radius:12px;border:0;\"/></td>\n    </tr></table>\n  </td></tr>\n\n  <!-- Offer block -->\n  <tr><td class=\"pad\" align=\"center\" style=\"background:#1a2e1a;padding:38px 28px 10px;\">\n    <p style=\"margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;color:#c9a84c;\">Your welcome offer</p>\n  </td></tr>\n  <tr><td class=\"pad\" style=\"background:#1a2e1a;padding:22px 24px 10px;\">\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\"><tr>\n      <td class=\"stack\" valign=\"middle\" width=\"44%\" align=\"center\" style=\"border:2px solid #c9a84c;border-radius:14px;padding:20px 8px;\">\n        <p style=\"margin:0;font-family:Georgia,serif;font-weight:bold;font-size:34px;line-height:1;color:#f5f0e8;\">40% OFF</p>\n        <p style=\"margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;color:#e8d5b0;\">your first order</p>\n      </td>\n      <td class=\"then\" valign=\"middle\" width=\"12%\" align=\"center\" style=\"font-family:Georgia,serif;font-style:italic;font-size:18px;color:#e8d5b0;\">then</td>\n      <td class=\"stack\" valign=\"middle\" width=\"44%\" align=\"center\" style=\"border:2px solid #c9a84c;border-radius:14px;padding:20px 8px;\">\n        <p style=\"margin:0;font-family:Georgia,serif;font-weight:bold;font-size:34px;line-height:1;color:#f5f0e8;\">20% OFF</p>\n        <p style=\"margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;color:#e8d5b0;\">your next 5 orders</p>\n      </td>\n    </tr></table>\n  </td></tr>\n  <tr><td class=\"pad\" align=\"center\" style=\"background:#1a2e1a;padding:18px 28px 6px;\">\n    <p style=\"margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:22px;line-height:1.3;color:#f5f0e8;\">Applied automatically at checkout.<br/>Skip or cancel any week.</p>\n  </td></tr>\n  <tr><td align=\"center\" style=\"background:#1a2e1a;padding:24px 28px 14px;\">\n    <a href=\"https://prepcuisines.co.uk/menu\" style=\"display:inline-block;background:#c9a84c;color:#1a2e1a;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;letter-spacing:0.03em;text-decoration:none;padding:17px 38px;border-radius:999px;\">SEE THIS WEEK'S MENU</a>\n  </td></tr>\n  <tr><td class=\"pad\" align=\"center\" style=\"background:#1a2e1a;padding:10px 32px 34px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#e8d5b0;\">\n    Sunday delivery: order by Thursday 8pm<br/>Wednesday delivery: order by Sunday 8pm\n  </td></tr>\n\n  <!-- Features -->\n  <tr><td class=\"pad\" style=\"background:#e8d5b0;padding:26px 24px;\">\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\"><tr>\n      <td align=\"center\" width=\"33%\" style=\"font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;\">CHEF-MADE</td>\n      <td align=\"center\" width=\"34%\" style=\"font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;\">HIGH PROTEIN</td>\n      <td align=\"center\" width=\"33%\" style=\"font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;\">SKIP ANY WEEK</td>\n    </tr></table>\n  </td></tr>\n\n  <!-- Footer -->\n  <tr><td align=\"center\" style=\"background:#1a2e1a;padding:24px 30px;\">\n    <p style=\"margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#e8d5b0;\">prepcuisines, 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/><a href=\"{{unsubscribe_url}}\" style=\"color:#e8d5b0;\">Unsubscribe</a></p>\n  </td></tr>\n\n</table>\n</td></tr>\n</table>\n</body></html>",
  },
  {
    key: 'winter-shortlist',
    name: "Winter, sorted - picks and 40% off",
    defaultSubject: "Winter, sorted. 40% off your first box",
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>Winter, sorted.</title>\n<style>\n@media only screen and (max-width:520px){\n  .pad{padding-left:20px !important;padding-right:20px !important;}\n  .h1{font-size:34px !important;}\n  .stack{display:block !important;width:100% !important;}\n  .pic{width:100% !important;padding:0 0 14px !important;}\n  .pic img{width:100% !important;height:auto !important;}\n  .feat{display:block !important;width:100% !important;padding:0 0 14px !important;}\n}\n</style></head>\n<body style=\"margin:0;padding:0;background:#f5f0e8;\">\n<div style=\"display:none;max-height:0;overflow:hidden;\">Warm, hearty, chef-made meals for colder evenings. 40% off your first box.</div>\n<table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"background:#f5f0e8;padding:20px 10px;\">\n<tr><td align=\"center\">\n<table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"560\" style=\"max-width:560px;width:100%;\">\n\n  <!-- Header -->\n  <tr><td class=\"pad\" style=\"background:#1a2e1a;padding:30px 30px 6px;text-align:center;\">\n    <img alt=\"prepcuisines\" src=\"https://www.prepcuisines.co.uk/logo-email.png\" width=\"360\" style=\"display:block;width:360px;max-width:100%;height:auto;margin:0 auto 30px;border:0;\"/>\n    <h1 class=\"h1\" style=\"margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:46px;line-height:1.05;color:#f5f0e8;\">Winter,<br/><span style=\"color:#c9a84c;\">sorted.</span></h1>\n    <p style=\"margin:16px auto 26px;max-width:340px;font-family:Helvetica,Arial,sans-serif;font-size:17px;line-height:1.5;color:#e8d5b0;\">Colder evenings call for something warm and hearty.</p>\n  </td></tr>\n  <tr><td style=\"background:#1a2e1a;padding:0 30px;\">\n    <img alt=\"Chef-made prepcuisines meals\" src=\"https://www.prepcuisines.co.uk/meals-flatlay.jpg\" width=\"500\" style=\"display:block;width:100%;max-width:500px;height:auto;margin:0 auto;border:0;border-radius:14px;\"/>\n  </td></tr>\n  <tr><td align=\"center\" style=\"background:#1a2e1a;padding:26px 30px 36px;\">\n    <a href=\"https://prepcuisines.co.uk/menu\" style=\"display:inline-block;background:#c9a84c;color:#1a2e1a;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.04em;text-decoration:none;padding:16px 34px;border-radius:999px;\">GET 40% OFF YOUR FIRST BOX</a>\n  </td></tr>\n\n  <!-- Picks heading -->\n  <tr><td align=\"center\" style=\"background:#f5f0e8;padding:38px 20px 14px;\">\n    <p style=\"margin:0;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:34px;color:#1a2e1a;\">Our picks</p>\n  </td></tr>\n\n  <!-- Pick 1: green card, image left -->\n  <tr><td style=\"background:#f5f0e8;padding:10px 0;\">\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"background:#1a2e1a;border-radius:16px;\">\n      <tr>\n        <td class=\"stack pic\" valign=\"middle\" width=\"46%\" style=\"padding:18px 8px 18px 18px;\">\n          <img alt=\"Fuel for your week\" src=\"https://www.prepcuisines.co.uk/embrace-the-gains.jpg\" width=\"240\" style=\"display:block;width:100%;max-width:240px;height:auto;border-radius:12px;border:0;\"/>\n        </td>\n        <td class=\"stack\" valign=\"middle\" style=\"padding:18px 22px 18px 12px;\">\n          <p style=\"margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:24px;line-height:1.15;color:#c9a84c;\">Fuel for your week</p>\n          <p style=\"margin:0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#f5f0e8;\">High protein meals to keep you going, from the gym to the evening.</p>\n        </td>\n      </tr>\n    </table>\n  </td></tr>\n\n  <!-- Pick 2: gold card, image right -->\n  <tr><td style=\"background:#f5f0e8;padding:10px 0;\">\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"background:#e8d5b0;border-radius:16px;\">\n      <tr>\n        <td class=\"stack\" valign=\"middle\" style=\"padding:18px 12px 18px 22px;\">\n          <p style=\"margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:24px;line-height:1.15;color:#1a2e1a;\">Cooked by real chefs</p>\n          <p style=\"margin:0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a2e1a;\">Made fresh in our Stoke-on-Trent kitchen, never frozen.</p>\n        </td>\n        <td class=\"stack pic\" valign=\"middle\" width=\"46%\" style=\"padding:18px 18px 18px 8px;\">\n          <img alt=\"Our chef at work\" src=\"https://www.prepcuisines.co.uk/cheffing-cooking.jpg\" width=\"240\" style=\"display:block;width:100%;max-width:240px;height:auto;border-radius:12px;border:0;\"/>\n        </td>\n      </tr>\n    </table>\n  </td></tr>\n\n  <!-- Pick 3: green card, image left -->\n  <tr><td style=\"background:#f5f0e8;padding:10px 0;\">\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\" style=\"background:#2d3510;border-radius:16px;\">\n      <tr>\n        <td class=\"stack pic\" valign=\"middle\" width=\"46%\" style=\"padding:18px 8px 18px 18px;\">\n          <img alt=\"Your prepcuisines box at the door\" src=\"https://www.prepcuisines.co.uk/december-delivery.jpg\" width=\"240\" style=\"display:block;width:100%;max-width:240px;height:auto;border-radius:12px;border:0;\"/>\n        </td>\n        <td class=\"stack\" valign=\"middle\" style=\"padding:18px 22px 18px 12px;\">\n          <p style=\"margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:24px;line-height:1.15;color:#c9a84c;\">At your door</p>\n          <p style=\"margin:0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#f5f0e8;\">Delivered fresh on Sunday or Wednesday, ready for your fridge.</p>\n        </td>\n      </tr>\n    </table>\n  </td></tr>\n\n  <!-- Tagline -->\n  <tr><td align=\"center\" class=\"pad\" style=\"background:#f5f0e8;padding:34px 30px 8px;\">\n    <p style=\"margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:26px;line-height:1.2;color:#1a2e1a;\">Chef-made, high protein, ready when you are.</p>\n    <p style=\"margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:16px;color:#9a7c45;font-weight:bold;\">The hardest part is choosing.</p>\n  </td></tr>\n\n  <!-- Second CTA -->\n  <tr><td align=\"center\" style=\"background:#f5f0e8;padding:22px 30px 34px;\">\n    <a href=\"https://prepcuisines.co.uk/menu\" style=\"display:inline-block;background:#1a2e1a;color:#f5f0e8;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:0.04em;text-decoration:none;padding:16px 34px;border-radius:999px;\">SEE THIS WEEK'S MENU</a>\n    <p style=\"margin:14px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#666666;\">Sunday delivery: order by Thursday 8pm. Wednesday delivery: order by Sunday 8pm.</p>\n  </td></tr>\n\n  <!-- Features -->\n  <tr><td class=\"pad\" style=\"background:#e8d5b0;padding:26px 24px;\">\n    <table border=\"0\" cellpadding=\"0\" cellspacing=\"0\" width=\"100%\"><tr>\n      <td class=\"feat\" align=\"center\" width=\"33%\" style=\"font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;\">CHEF-MADE</td>\n      <td class=\"feat\" align=\"center\" width=\"34%\" style=\"font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;\">HIGH PROTEIN</td>\n      <td class=\"feat\" align=\"center\" width=\"33%\" style=\"font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;\">SKIP ANY WEEK</td>\n    </tr></table>\n  </td></tr>\n\n  <!-- Footer -->\n  <tr><td align=\"center\" style=\"background:#1a2e1a;padding:24px 30px;\">\n    <p style=\"margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#e8d5b0;\">prepcuisines, 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/><a href=\"{{unsubscribe_url}}\" style=\"color:#e8d5b0;\">Unsubscribe</a></p>\n  </td></tr>\n\n</table>\n</td></tr>\n</table>\n</body></html>",
  },
  {
    key: 'cutoff-day-wednesday-leads',
    name: 'Cut-off day - closes 8pm tonight, Wednesday box, 40% off (leads)',
    defaultSubject: '{{first_name}}, orders close at 8pm tonight',
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>Orders close at 8pm tonight</title>
<style>
@media only screen and (max-width:560px){
  .pad{padding-left:20px !important;padding-right:20px !important;}
  .h1{font-size:34px !important;line-height:1.08 !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 12px !important;}
  .half{display:block !important;width:100% !important;padding:0 0 14px !important;}
  .bignum{font-size:44px !important;}
  .mealimg{width:120px !important;}
  .mealimg img{width:120px !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">Orders close at 8pm tonight. Get 40% off your first box, delivered Wednesday. Meals from &pound;4.80.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">

  <!-- Deadline bar -->
  <tr><td align="center" style="background:#c9a84c;border-radius:14px 14px 0 0;padding:11px 16px;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:800;color:#1a2e1a;">
    Orders close tonight at 8pm &middot; delivered Wednesday
  </td></tr>

  <!-- Logo -->
  <tr><td align="center" style="background:#1a2e1a;padding:26px 20px 24px;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="230" style="display:block;width:230px;max-width:100%;height:auto;margin:0 auto;border:0;"/>
  </td></tr>

  <!-- Hero photo -->
  <tr><td style="background:#1a2e1a;padding:0;line-height:0;">
    <a href="https://prepcuisines.co.uk/menu"><img alt="Turkish beef pasta with garlic yoghurt, packed and ready to go" src="https://www.prepcuisines.co.uk/email-wed-bowls.jpg" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;"/></a>
  </td></tr>
  <tr><td align="center" style="background:#1a2e1a;padding:12px 20px 14px;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#e8d5b0;">
    Turkish beef pasta with garlic yoghurt &middot; 503 kcal &middot; 51g protein
  </td></tr>

  <!-- Headline -->
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:40px 40px 8px;">
    <h1 class="h1" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:42px;line-height:1.08;color:#1a2e1a;">December costs enough.<br/>Dinner doesn't have to.</h1>
    <p style="margin:18px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:#333333;">Hey {{first_name}}, chef-made, high protein meals, cooked fresh and delivered chilled to your door. Order by <strong>8pm tonight</strong> and your first box arrives on <strong>Wednesday</strong>.</p>
  </td></tr>
  <tr><td align="center" style="background:#f5f0e8;padding:22px 20px 38px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#1a2e1a;border-radius:40px;">
      <a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 40px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;letter-spacing:0.03em;color:#f5f0e8;text-decoration:none;">Get 40% off my first box</a>
    </td></tr></table>
  </td></tr>

  <!-- Offer -->
  <tr><td class="pad" style="background:#1a2e1a;padding:34px 30px 30px;">
    <p style="margin:0 0 20px;text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.2;color:#f5f0e8;">Your welcome offer</p>
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      <td class="stack" valign="top" width="33%" style="padding:0 5px 0 0;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:12px;"><tr><td align="center" style="padding:22px 8px;">
          <p class="bignum" style="margin:0;font-family:Georgia,serif;font-size:42px;line-height:1;color:#1a2e1a;">40%</p>
          <p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;color:#1a2e1a;">off your first box</p>
        </td></tr></table>
      </td>
      <td class="stack" valign="top" width="34%" style="padding:0 5px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="border:2px solid #c9a84c;border-radius:12px;"><tr><td align="center" style="padding:20px 8px;">
          <p class="bignum" style="margin:0;font-family:Georgia,serif;font-size:42px;line-height:1;color:#c9a84c;">&pound;4.80</p>
          <p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#f5f0e8;">a meal, was <span style="text-decoration:line-through;">&pound;8.00</span></p>
        </td></tr></table>
      </td>
      <td class="stack" valign="top" width="33%" style="padding:0 0 0 5px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="border:2px solid #c9a84c;border-radius:12px;"><tr><td align="center" style="padding:20px 8px;">
          <p class="bignum" style="margin:0;font-family:Georgia,serif;font-size:42px;line-height:1;color:#c9a84c;">20%</p>
          <p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#f5f0e8;">off your next 5 orders</p>
        </td></tr></table>
      </td>
    </tr></table>
    <p style="margin:18px 0 0;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#e8d5b0;">A box of 6 meals is <strong style="color:#f5f0e8;">&pound;28.80</strong> instead of &pound;48.00. Subscribe and orders 2 to 6 are 20% off too, which saves <strong style="color:#f5f0e8;">&pound;67.20</strong> across your first six boxes.</p>
  </td></tr>

  <!-- Dishes -->
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:40px 36px 6px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:28px;line-height:1.15;color:#1a2e1a;">On Wednesday's menu</h2>
    <p style="margin:8px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#555555;">Choose from 25+ dishes. Here are two to start with.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:18px 36px 6px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;overflow:hidden;">
      <tr>
        <td class="mealimg" width="170" valign="middle" style="width:170px;background:#e8e0d0;line-height:0;"><img alt="Lebanese garlic herb chicken bowl" src="https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/IMG_0466.jpeg" width="170" style="display:block;width:170px;height:auto;border:0;"/></td>
        <td valign="middle" style="padding:14px 18px;font-family:Helvetica,Arial,sans-serif;">
          <p style="margin:0 0 6px;font-size:16px;font-weight:700;line-height:1.3;color:#1a2e1a;">Lebanese Garlic Herb Chicken Bowl</p>
          <p style="margin:0 0 8px;font-size:12px;color:#666666;">555 kcal &middot; 46g protein</p>
          <p style="margin:0;font-size:14px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong>&pound;4.80</strong> on your first box</p>
        </td>
      </tr>
    </table>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:12px 36px 10px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;overflow:hidden;">
      <tr>
        <td class="mealimg" width="170" valign="middle" style="width:170px;background:#e8e0d0;line-height:0;"><img alt="Bang bang chicken with rice and cucumber slaw" src="https://www.prepcuisines.co.uk/bang-bang-chicken.jpg" width="170" style="display:block;width:170px;height:auto;border:0;"/></td>
        <td valign="middle" style="padding:14px 18px;font-family:Helvetica,Arial,sans-serif;">
          <p style="margin:0 0 6px;font-size:16px;font-weight:700;line-height:1.3;color:#1a2e1a;">Bang Bang Chicken with Rice and Cucumber Slaw</p>
          <p style="margin:0 0 8px;font-size:12px;color:#666666;">525 kcal &middot; 35g protein</p>
          <p style="margin:0;font-size:14px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;8.00</span>&nbsp; <strong>&pound;4.80</strong> on your first box</p>
        </td>
      </tr>
    </table>
  </td></tr>

  <!-- Breakfast -->
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:30px 36px 6px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:28px;line-height:1.15;color:#1a2e1a;">Breakfast, done the night before</h2>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:18px 36px 14px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      <td class="half" valign="top" width="50%" style="padding:0 7px 0 0;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;overflow:hidden;">
          <tr><td style="line-height:0;"><img alt="Protein pancakes with strawberries and chocolate drizzle" src="https://www.prepcuisines.co.uk/email-pancakes.jpg" width="260" style="display:block;width:100%;height:auto;border:0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 5px;font-size:15px;font-weight:700;line-height:1.3;color:#1a2e1a;">Protein Pancakes with Strawberries</p>
            <p style="margin:0 0 8px;font-size:12px;color:#666666;">374 kcal</p>
            <p style="margin:0;font-size:14px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;4.49</span>&nbsp; <strong>&pound;1.99</strong> for new customers</p>
          </td></tr>
        </table>
      </td>
      <td class="half" valign="top" width="50%" style="padding:0 0 0 7px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;overflow:hidden;">
          <tr><td style="line-height:0;"><img alt="Overnight oats with raspberries, banana, walnuts and peanut butter" src="https://www.prepcuisines.co.uk/email-oats.jpg" width="260" style="display:block;width:100%;height:auto;border:0;"/></td></tr>
          <tr><td style="padding:14px 16px 16px;font-family:Helvetica,Arial,sans-serif;">
            <p style="margin:0 0 5px;font-size:15px;font-weight:700;line-height:1.3;color:#1a2e1a;">Overnight Oats</p>
            <p style="margin:0 0 8px;font-size:12px;color:#666666;">Banana, blueberry or raspberry</p>
            <p style="margin:0;font-size:14px;color:#1a2e1a;"><span style="text-decoration:line-through;color:#999999;">&pound;4.99</span>&nbsp; <strong>&pound;2.99</strong> on your first box</p>
          </td></tr>
        </table>
      </td>
    </tr></table>
    <p style="margin:6px 0 0;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#888888;">Pancake price is for new customers until 7 January.</p>
  </td></tr>

  <!-- Time back -->
  <tr><td class="pad" style="background:#f5f0e8;padding:20px 36px 36px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:14px;"><tr><td align="center" style="padding:26px 22px;">
      <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:34px;line-height:1.1;color:#1a2e1a;">5 hours back, every week.</p>
      <p style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#1a2e1a;">That's the food shop, the cooking and the washing up, gone. Heat, eat, done.</p>
    </td></tr></table>
  </td></tr>

  <!-- How it works -->
  <tr><td class="pad" style="background:#1a2e1a;padding:36px 34px 8px;">
    <p style="margin:0 0 18px;text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.2;color:#f5f0e8;">How it works</p>
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="font-family:Helvetica,Arial,sans-serif;color:#f5f0e8;font-size:15px;line-height:1.5;">
      <tr><td width="44" valign="top" style="padding:0 0 18px;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="34" height="34" style="width:34px;height:34px;background:#c9a84c;border-radius:17px;font-weight:800;color:#1a2e1a;">1</td></tr></table></td><td valign="top" style="padding:5px 0 18px;"><strong>Pick your meals</strong> from the Wednesday menu.</td></tr>
      <tr><td width="44" valign="top" style="padding:0 0 18px;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="34" height="34" style="width:34px;height:34px;background:#c9a84c;border-radius:17px;font-weight:800;color:#1a2e1a;">2</td></tr></table></td><td valign="top" style="padding:5px 0 18px;"><strong>We cook everything fresh</strong> and pack it chilled.</td></tr>
      <tr><td width="44" valign="top" style="padding:0 0 18px;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="34" height="34" style="width:34px;height:34px;background:#c9a84c;border-radius:17px;font-weight:800;color:#1a2e1a;">3</td></tr></table></td><td valign="top" style="padding:5px 0 18px;"><strong>It's at your door on Wednesday.</strong> Two deliveries a week, anywhere in the UK. Skip or change any week.</td></tr>
    </table>
  </td></tr>

  <!-- Final call -->
  <tr><td class="pad" align="center" style="background:#1a2e1a;padding:10px 34px 40px;">
    <p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;line-height:1.15;color:#c9a84c;">Closes at 8pm tonight.</p>
    <p style="margin:0 0 22px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#e8d5b0;">Everything is cooked to order, so once the Wednesday menu closes it's gone.</p>
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#c9a84c;border-radius:40px;">
      <a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 40px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;letter-spacing:0.03em;color:#1a2e1a;text-decoration:none;">Pick my meals</a>
    </td></tr></table>
    <p style="margin:22px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.7;color:#e8d5b0;">Wednesday delivery: order by Sunday 8pm<br/>Sunday delivery: order by Thursday 8pm</p>
  </td></tr>

  <!-- Sign off -->
  <tr><td class="pad" style="background:#ffffff;padding:30px 36px 32px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.7;color:#333333;">
    <p style="margin:0;">Hope to feed you soon,<br/><strong>Bukr</strong></p>
    <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#888888;">Delivery is charged separately and isn't discounted. The 40% offer is for your first order.</p>
  </td></tr>

  <!-- Footer -->
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>

</table>
</td></tr>
</table>
</body></html>
`,
  },
  {
    key: 'busy-week-leads',
    name: "Busy week, sorted - Sunday 20 + Wednesday 23 deliveries, 40% off (leads)",
    defaultSubject: "{{first_name}}, the busy week, sorted. 40% off your first box",
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>Busy week, sorted</title>
<style>
@media only screen and (max-width:560px){
  .pad{padding-left:20px !important;padding-right:20px !important;}
  .h1{font-size:38px !important;line-height:1.06 !important;}
  .dish{padding:0 5px 10px !important;}
  .pill{display:block !important;margin:0 auto 8px !important;}
  .bignum{font-size:40px !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 12px !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">Order by Thursday 8pm for Sunday 20, or Sunday 8pm for Wednesday 23. Get 40% off your first box.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">

  <!-- Header -->
  <tr><td class="pad" align="center" style="background:#1a2e1a;border-radius:14px 14px 0 0;padding:28px 30px 6px;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="230" style="display:block;width:230px;max-width:100%;height:auto;margin:0 auto 26px;border:0;"/>
    <h1 class="h1" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:48px;line-height:1.05;color:#f5f0e8;">Busy week,<br/><span style="color:#c9a84c;font-style:italic;">sorted.</span></h1>
    <p style="margin:16px auto 24px;max-width:460px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#e8d5b0;">Hey {{first_name}}, chef-made, high protein meals, cooked fresh and delivered chilled to your door. Order this week and your first box arrives on <strong style="color:#c9a84c;">Sunday 20</strong> or <strong style="color:#c9a84c;">Wednesday 23</strong>.</p>
  </td></tr>
  <tr><td style="background:#1a2e1a;padding:0 24px;line-height:0;">
    <a href="https://prepcuisines.co.uk/menu"><img alt="Chef-made meals, packed and ready to deliver" src="https://www.prepcuisines.co.uk/email-wed-bowls.jpg" width="552" style="display:block;width:100%;max-width:552px;height:auto;border-radius:14px;border:0;margin:0 auto;"/></a>
  </td></tr>
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:26px 20px 34px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#c9a84c;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 38px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;letter-spacing:0.03em;color:#1a2e1a;text-decoration:none;">Get 40% off my first box</a></td></tr></table>
  </td></tr>

  <!-- Note card -->
  <tr><td class="pad" style="background:#f5f0e8;padding:34px 36px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;border-left:6px solid #c9a84c;"><tr><td style="padding:22px 24px 14px;"><p style="margin:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:22px;line-height:1.25;color:#1a2e1a;">The last week before Christmas is the worst week to cook.</p><table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td width="30" valign="top" style="padding:7px 0;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="20" height="20" style="width:20px;height:20px;border:2px solid #1a2e1a;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;line-height:18px;color:#1a2e1a;">&#10005;</td></tr></table></td><td valign="middle" style="padding:7px 0;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.4;color:#1a2e1a;text-decoration:line-through;text-decoration-color:#c9a84c;">Late finishes</td></tr><tr><td width="30" valign="top" style="padding:7px 0;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="20" height="20" style="width:20px;height:20px;border:2px solid #1a2e1a;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;line-height:18px;color:#1a2e1a;">&#10005;</td></tr></table></td><td valign="middle" style="padding:7px 0;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.4;color:#1a2e1a;text-decoration:line-through;text-decoration-color:#c9a84c;">Last-minute shopping</td></tr><tr><td width="30" valign="top" style="padding:7px 0;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="20" height="20" style="width:20px;height:20px;border:2px solid #1a2e1a;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;line-height:18px;color:#1a2e1a;">&#10005;</td></tr></table></td><td valign="middle" style="padding:7px 0;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.4;color:#1a2e1a;text-decoration:line-through;text-decoration-color:#c9a84c;">At least one night you didn&#8217;t plan for</td></tr></table></td></tr></table>
  </td></tr>

  <!-- Dates -->
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:36px 36px 14px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;line-height:1.15;color:#1a2e1a;">Two deliveries, two cut-offs.</h2>
    <p style="margin:8px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#555555;">Order by 8pm on the day below and your meals arrive in time.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:6px 36px 0;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%">
      <tr><td style="padding:0 0 12px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;"><tr><td width="96" valign="middle" style="padding:12px 0 12px 12px;"><table border="0" cellpadding="0" cellspacing="0" width="84" style="background:#c9a84c;border-radius:12px;"><tr><td align="center" style="padding:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.1em;color:#1a2e1a;opacity:0.85;">THU</td></tr><tr><td align="center" style="padding:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:38px;line-height:1.1;color:#1a2e1a;">17</td></tr></table></td><td valign="middle" style="padding:12px 18px 12px 16px;"><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;line-height:1.3;color:#1a2e1a;">Last orders for Sunday delivery</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#555555;">Order by 8pm on Thursday and your box arrives on Sunday 20.</p></td></tr></table></td></tr>
      <tr><td style="padding:0 0 12px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;"><tr><td width="96" valign="middle" style="padding:12px 0 12px 12px;"><table border="0" cellpadding="0" cellspacing="0" width="84" style="background:#1a2e1a;border-radius:12px;"><tr><td align="center" style="padding:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.1em;color:#f5f0e8;opacity:0.85;">SUN</td></tr><tr><td align="center" style="padding:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:38px;line-height:1.1;color:#f5f0e8;">20</td></tr></table></td><td valign="middle" style="padding:12px 18px 12px 16px;"><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;line-height:1.3;color:#1a2e1a;">Sunday delivery</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#555555;">Also the last day to order for Wednesday delivery, by 8pm.</p></td></tr></table></td></tr>
      <tr><td style="padding:0 0 12px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;"><tr><td width="96" valign="middle" style="padding:12px 0 12px 12px;"><table border="0" cellpadding="0" cellspacing="0" width="84" style="background:#1a2e1a;border-radius:12px;"><tr><td align="center" style="padding:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.1em;color:#f5f0e8;opacity:0.85;">WED</td></tr><tr><td align="center" style="padding:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:38px;line-height:1.1;color:#f5f0e8;">23</td></tr></table></td><td valign="middle" style="padding:12px 18px 12px 16px;"><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;line-height:1.3;color:#1a2e1a;">Wednesday delivery</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#555555;">Order by 8pm on Sunday 20 and it&#8217;s with you on Wednesday.</p></td></tr></table></td></tr>
    </table>
  </td></tr>

  <!-- Menu -->
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:34px 36px 6px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;line-height:1.15;color:#1a2e1a;">On the menu this week</h2>
    <p style="margin:8px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#555555;">Choose from 25+ dishes. Here are four to start with.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:16px 30px 10px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 0;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:16px;"><tr><td align="center" style="padding:16px 14px 18px;"><img alt="Turkish Beef Pasta with Garlic Yoghurt" src="https://www.prepcuisines.co.uk/email-dish-turkish.jpg" width="190" style="display:block;width:100%;max-width:190px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:12px 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;line-height:1.3;color:#f5f0e8;">Turkish Beef Pasta with Garlic Yoghurt</p><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#e8d5b0;">503 kcal &middot; 51g protein</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;color:#e8d5b0;">Sunday</p></td></tr></table></td><td class="dish" valign="top" width="50%" style="padding:0 0 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:16px;"><tr><td align="center" style="padding:16px 14px 18px;"><img alt="Peri Rosa Chicken Rigatoni with Peas" src="https://www.prepcuisines.co.uk/email-dish-rigatoni.jpg" width="190" style="display:block;width:100%;max-width:190px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:12px 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;line-height:1.3;color:#1a2e1a;">Peri Rosa Chicken Rigatoni with Peas</p><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#1a2e1a;">528 kcal &middot; 50g protein</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;color:#1a2e1a;">Sunday and Wednesday</p></td></tr></table></td></tr><tr><td class="dish" valign="top" width="50%" style="padding:0 6px 0 0;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:16px;"><tr><td align="center" style="padding:16px 14px 18px;"><img alt="Butter Chicken with Rice and Green Beans" src="https://www.prepcuisines.co.uk/email-dish-butterchicken.jpg" width="190" style="display:block;width:100%;max-width:190px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:12px 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;line-height:1.3;color:#1a2e1a;">Butter Chicken with Rice and Green Beans</p><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#1a2e1a;">832 kcal &middot; 77g protein</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;color:#1a2e1a;">Sunday and Wednesday</p></td></tr></table></td><td class="dish" valign="top" width="50%" style="padding:0 0 0 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:16px;"><tr><td align="center" style="padding:16px 14px 18px;"><img alt="Cajun Chicken Pasta with Broccoli" src="https://www.prepcuisines.co.uk/email-dish-cajun.jpg" width="190" style="display:block;width:100%;max-width:190px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:12px 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;line-height:1.3;color:#f5f0e8;">Cajun Chicken Pasta with Broccoli</p><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#e8d5b0;">541 kcal &middot; 59g protein</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;color:#e8d5b0;">Sunday</p></td></tr></table></td></tr></table>
  </td></tr>
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:18px 36px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td class="pill" align="center" style="border:2px solid #1a2e1a;border-radius:30px;padding:9px 18px;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:800;color:#1a2e1a;">Chef-made</td><td width="8" class="pill" style="font-size:0;line-height:0;">&nbsp;</td><td class="pill" align="center" style="border:2px solid #1a2e1a;border-radius:30px;padding:9px 18px;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:800;color:#1a2e1a;">High protein</td><td width="8" class="pill" style="font-size:0;line-height:0;">&nbsp;</td><td class="pill" align="center" style="border:2px solid #1a2e1a;border-radius:30px;padding:9px 18px;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:800;color:#1a2e1a;">Heat, eat, done</td></tr></table>
  </td></tr>

  <!-- Offer -->
  <tr><td class="pad" style="background:#f5f0e8;padding:30px 24px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:14px;"><tr><td class="pad" style="padding:30px 26px 28px;">
      <p style="margin:0 0 20px;text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.2;color:#f5f0e8;">Your welcome offer</p>
      <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
        <td class="stack" valign="top" width="50%" style="padding:0 6px 0 0;">
          <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:12px;"><tr><td align="center" style="padding:22px 8px;">
            <p class="bignum" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:46px;line-height:1;color:#1a2e1a;">40%</p>
            <p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:800;color:#1a2e1a;">off your first box</p>
          </td></tr></table>
        </td>
        <td class="stack" valign="top" width="50%" style="padding:0 0 0 6px;">
          <table border="0" cellpadding="0" cellspacing="0" width="100%" style="border:2px solid #c9a84c;border-radius:12px;"><tr><td align="center" style="padding:20px 8px;">
            <p class="bignum" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:46px;line-height:1;color:#c9a84c;">&pound;4.80</p>
            <p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;color:#f5f0e8;">a meal, was <span style="text-decoration:line-through;">&pound;8.00</span></p>
          </td></tr></table>
        </td>
      </tr></table>
      <p style="margin:18px 0 0;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#e8d5b0;">A box of 6 meals is <strong style="color:#f5f0e8;">&pound;28.80</strong> instead of &pound;48.00. Subscribe and your next 5 orders are 20% off too.</p>
    </td></tr></table>
  </td></tr>

  <!-- Time back -->
  <tr><td class="pad" style="background:#f5f0e8;padding:12px 24px 30px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:14px;"><tr><td align="center" style="padding:26px 22px;">
      <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:32px;line-height:1.1;color:#1a2e1a;">5 hours back, every week.</p>
      <p style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#1a2e1a;">The food shop, the cooking and the washing up, gone. Heat, eat, done.</p>
    </td></tr></table>
  </td></tr>

  <!-- Second CTA -->
  <tr><td align="center" style="background:#f5f0e8;padding:6px 20px 36px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#1a2e1a;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 38px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;letter-spacing:0.03em;color:#f5f0e8;text-decoration:none;">Get 40% off my first box</a></td></tr></table>
    <p style="margin:16px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#888888;">Delivery is charged separately and isn&#8217;t discounted. The 40% offer is for your first order.</p>
  </td></tr>

  <!-- Features -->
  <tr><td class="pad" style="background:#e8d5b0;padding:24px 24px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      <td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;">CHEF-MADE</td>
      <td align="center" width="34%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;">HIGH PROTEIN</td>
      <td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;">SAVE TIME</td>
    </tr></table>
  </td></tr>

  <!-- Footer -->
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>

</table>
</td></tr>
</table>
</body></html>
`,
  },
  {
    key: 'busy-week-customers',
    name: "Busy week, sorted - Sunday 20 + Wednesday 23 cut-offs (customers)",
    defaultSubject: "{{first_name}}, two deliveries this week. Here are the cut-offs",
    intendedFor: 'any',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>Busy week, sorted</title>
<style>
@media only screen and (max-width:560px){
  .pad{padding-left:20px !important;padding-right:20px !important;}
  .h1{font-size:38px !important;line-height:1.06 !important;}
  .dish{padding:0 5px 10px !important;}
  .pill{display:block !important;margin:0 auto 8px !important;}
  .bignum{font-size:40px !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 12px !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">Two deliveries this week: Sunday 20 and Wednesday 23. Here are the cut-offs.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">

  <!-- Header -->
  <tr><td class="pad" align="center" style="background:#1a2e1a;border-radius:14px 14px 0 0;padding:28px 30px 6px;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="230" style="display:block;width:230px;max-width:100%;height:auto;margin:0 auto 26px;border:0;"/>
    <h1 class="h1" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:48px;line-height:1.05;color:#f5f0e8;">Busy week,<br/><span style="color:#c9a84c;font-style:italic;">sorted.</span></h1>
    <p style="margin:16px auto 24px;max-width:460px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#e8d5b0;">Hey {{first_name}}, the busy week is coming. Two deliveries to choose from, so pick the one that suits you, or fill the fridge with both.</p>
  </td></tr>
  <tr><td style="background:#1a2e1a;padding:0 24px;line-height:0;">
    <a href="https://prepcuisines.co.uk/menu"><img alt="Chef-made meals, packed and ready to deliver" src="https://www.prepcuisines.co.uk/email-wed-bowls.jpg" width="552" style="display:block;width:100%;max-width:552px;height:auto;border-radius:14px;border:0;margin:0 auto;"/></a>
  </td></tr>
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:26px 20px 34px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#c9a84c;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 38px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;letter-spacing:0.03em;color:#1a2e1a;text-decoration:none;">Choose my meals</a></td></tr></table>
  </td></tr>

  <!-- Note card -->
  <tr><td class="pad" style="background:#f5f0e8;padding:34px 36px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;border-left:6px solid #c9a84c;"><tr><td style="padding:22px 24px 14px;"><p style="margin:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:22px;line-height:1.25;color:#1a2e1a;">The last week before Christmas is the worst week to cook.</p><table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td width="30" valign="top" style="padding:7px 0;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="20" height="20" style="width:20px;height:20px;border:2px solid #1a2e1a;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;line-height:18px;color:#1a2e1a;">&#10005;</td></tr></table></td><td valign="middle" style="padding:7px 0;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.4;color:#1a2e1a;text-decoration:line-through;text-decoration-color:#c9a84c;">Late finishes</td></tr><tr><td width="30" valign="top" style="padding:7px 0;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="20" height="20" style="width:20px;height:20px;border:2px solid #1a2e1a;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;line-height:18px;color:#1a2e1a;">&#10005;</td></tr></table></td><td valign="middle" style="padding:7px 0;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.4;color:#1a2e1a;text-decoration:line-through;text-decoration-color:#c9a84c;">Last-minute shopping</td></tr><tr><td width="30" valign="top" style="padding:7px 0;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="20" height="20" style="width:20px;height:20px;border:2px solid #1a2e1a;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;line-height:18px;color:#1a2e1a;">&#10005;</td></tr></table></td><td valign="middle" style="padding:7px 0;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.4;color:#1a2e1a;text-decoration:line-through;text-decoration-color:#c9a84c;">At least one night you didn&#8217;t plan for</td></tr></table></td></tr></table>
  </td></tr>

  <!-- Dates -->
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:36px 36px 14px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;line-height:1.15;color:#1a2e1a;">Two deliveries, two cut-offs.</h2>
    <p style="margin:8px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#555555;">Order by 8pm on the day below and your meals arrive in time.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:6px 36px 0;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%">
      <tr><td style="padding:0 0 12px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;"><tr><td width="96" valign="middle" style="padding:12px 0 12px 12px;"><table border="0" cellpadding="0" cellspacing="0" width="84" style="background:#c9a84c;border-radius:12px;"><tr><td align="center" style="padding:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.1em;color:#1a2e1a;opacity:0.85;">THU</td></tr><tr><td align="center" style="padding:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:38px;line-height:1.1;color:#1a2e1a;">17</td></tr></table></td><td valign="middle" style="padding:12px 18px 12px 16px;"><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;line-height:1.3;color:#1a2e1a;">Last orders for Sunday delivery</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#555555;">Order by 8pm on Thursday and your box arrives on Sunday 20.</p></td></tr></table></td></tr>
      <tr><td style="padding:0 0 12px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;"><tr><td width="96" valign="middle" style="padding:12px 0 12px 12px;"><table border="0" cellpadding="0" cellspacing="0" width="84" style="background:#1a2e1a;border-radius:12px;"><tr><td align="center" style="padding:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.1em;color:#f5f0e8;opacity:0.85;">SUN</td></tr><tr><td align="center" style="padding:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:38px;line-height:1.1;color:#f5f0e8;">20</td></tr></table></td><td valign="middle" style="padding:12px 18px 12px 16px;"><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;line-height:1.3;color:#1a2e1a;">Sunday delivery</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#555555;">Also the last day to order for Wednesday delivery, by 8pm.</p></td></tr></table></td></tr>
      <tr><td style="padding:0 0 12px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;"><tr><td width="96" valign="middle" style="padding:12px 0 12px 12px;"><table border="0" cellpadding="0" cellspacing="0" width="84" style="background:#1a2e1a;border-radius:12px;"><tr><td align="center" style="padding:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.1em;color:#f5f0e8;opacity:0.85;">WED</td></tr><tr><td align="center" style="padding:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:38px;line-height:1.1;color:#f5f0e8;">23</td></tr></table></td><td valign="middle" style="padding:12px 18px 12px 16px;"><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;line-height:1.3;color:#1a2e1a;">Wednesday delivery</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#555555;">Order by 8pm on Sunday 20 and it&#8217;s with you on Wednesday.</p></td></tr></table></td></tr>
    </table>
  </td></tr>

  <!-- Menu -->
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:34px 36px 6px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;line-height:1.15;color:#1a2e1a;">On the menu this week</h2>
    <p style="margin:8px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#555555;">Choose from 25+ dishes. Here are four to start with.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:16px 30px 10px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 0;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:16px;"><tr><td align="center" style="padding:16px 14px 18px;"><img alt="Turkish Beef Pasta with Garlic Yoghurt" src="https://www.prepcuisines.co.uk/email-dish-turkish.jpg" width="190" style="display:block;width:100%;max-width:190px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:12px 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;line-height:1.3;color:#f5f0e8;">Turkish Beef Pasta with Garlic Yoghurt</p><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#e8d5b0;">503 kcal &middot; 51g protein</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;color:#e8d5b0;">Sunday</p></td></tr></table></td><td class="dish" valign="top" width="50%" style="padding:0 0 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:16px;"><tr><td align="center" style="padding:16px 14px 18px;"><img alt="Peri Rosa Chicken Rigatoni with Peas" src="https://www.prepcuisines.co.uk/email-dish-rigatoni.jpg" width="190" style="display:block;width:100%;max-width:190px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:12px 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;line-height:1.3;color:#1a2e1a;">Peri Rosa Chicken Rigatoni with Peas</p><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#1a2e1a;">528 kcal &middot; 50g protein</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;color:#1a2e1a;">Sunday and Wednesday</p></td></tr></table></td></tr><tr><td class="dish" valign="top" width="50%" style="padding:0 6px 0 0;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:16px;"><tr><td align="center" style="padding:16px 14px 18px;"><img alt="Butter Chicken with Rice and Green Beans" src="https://www.prepcuisines.co.uk/email-dish-butterchicken.jpg" width="190" style="display:block;width:100%;max-width:190px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:12px 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;line-height:1.3;color:#1a2e1a;">Butter Chicken with Rice and Green Beans</p><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#1a2e1a;">832 kcal &middot; 77g protein</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;color:#1a2e1a;">Sunday and Wednesday</p></td></tr></table></td><td class="dish" valign="top" width="50%" style="padding:0 0 0 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:16px;"><tr><td align="center" style="padding:16px 14px 18px;"><img alt="Cajun Chicken Pasta with Broccoli" src="https://www.prepcuisines.co.uk/email-dish-cajun.jpg" width="190" style="display:block;width:100%;max-width:190px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:12px 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;line-height:1.3;color:#f5f0e8;">Cajun Chicken Pasta with Broccoli</p><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#e8d5b0;">541 kcal &middot; 59g protein</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;color:#e8d5b0;">Sunday</p></td></tr></table></td></tr></table>
  </td></tr>
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:18px 36px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td class="pill" align="center" style="border:2px solid #1a2e1a;border-radius:30px;padding:9px 18px;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:800;color:#1a2e1a;">Chef-made</td><td width="8" class="pill" style="font-size:0;line-height:0;">&nbsp;</td><td class="pill" align="center" style="border:2px solid #1a2e1a;border-radius:30px;padding:9px 18px;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:800;color:#1a2e1a;">High protein</td><td width="8" class="pill" style="font-size:0;line-height:0;">&nbsp;</td><td class="pill" align="center" style="border:2px solid #1a2e1a;border-radius:30px;padding:9px 18px;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:800;color:#1a2e1a;">Heat, eat, done</td></tr></table>
  </td></tr>

  <!-- Both days -->
  <tr><td class="pad" style="background:#f5f0e8;padding:30px 24px 30px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:14px;"><tr><td class="pad" style="padding:30px 26px 28px;">
      <p style="margin:0 0 6px;text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.2;color:#f5f0e8;">Fill the fridge for the whole week</p>
      <p style="margin:0 0 18px;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#e8d5b0;">Order for both deliveries and you won&#8217;t need to think about dinner until the week is out.</p>
      <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
        <td class="stack" valign="top" width="50%" style="padding:0 6px 0 0;">
          <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:12px;"><tr><td align="center" style="padding:20px 8px;">
            <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:28px;line-height:1.1;color:#1a2e1a;">Sunday 20</p>
            <p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;color:#1a2e1a;">order by Thursday 8pm</p>
          </td></tr></table>
        </td>
        <td class="stack" valign="top" width="50%" style="padding:0 0 0 6px;">
          <table border="0" cellpadding="0" cellspacing="0" width="100%" style="border:2px solid #c9a84c;border-radius:12px;"><tr><td align="center" style="padding:18px 8px;">
            <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:28px;line-height:1.1;color:#c9a84c;">Wednesday 23</p>
            <p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;color:#f5f0e8;">order by Sunday 8pm</p>
          </td></tr></table>
        </td>
      </tr></table>
      <p style="margin:18px 0 0;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#e8d5b0;">Skip or change any week. Delivery is charged separately.</p>
    </td></tr></table>
  </td></tr>

  <!-- Second CTA -->
  <tr><td align="center" style="background:#f5f0e8;padding:6px 20px 36px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#1a2e1a;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 38px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;letter-spacing:0.03em;color:#f5f0e8;text-decoration:none;">Choose my meals</a></td></tr></table>
  </td></tr>

  <!-- Features -->
  <tr><td class="pad" style="background:#e8d5b0;padding:24px 24px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      <td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;">CHEF-MADE</td>
      <td align="center" width="34%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;">HIGH PROTEIN</td>
      <td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;">SAVE TIME</td>
    </tr></table>
  </td></tr>

  <!-- Footer -->
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>

</table>
</td></tr>
</table>
</body></html>
`,
  },
  {
    key: 'busy-week-past',
    name: "Busy week, sorted - Sunday 20 + Wednesday 23 deliveries, 20% off (past customers)",
    defaultSubject: "{{first_name}}, 20% off your next order",
    intendedFor: 'past_customers',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>Busy week, sorted</title>
<style>
@media only screen and (max-width:560px){
  .pad{padding-left:20px !important;padding-right:20px !important;}
  .h1{font-size:38px !important;line-height:1.06 !important;}
  .dish{padding:0 5px 10px !important;}
  .pill{display:block !important;margin:0 auto 8px !important;}
  .bignum{font-size:40px !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 12px !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">Welcome back: 20% off your next order, delivered Sunday 20 or Wednesday 23.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">

  <!-- Header -->
  <tr><td class="pad" align="center" style="background:#1a2e1a;border-radius:14px 14px 0 0;padding:28px 30px 6px;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="230" style="display:block;width:230px;max-width:100%;height:auto;margin:0 auto 26px;border:0;"/>
    <h1 class="h1" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:48px;line-height:1.05;color:#f5f0e8;">Busy week,<br/><span style="color:#c9a84c;font-style:italic;">sorted.</span></h1>
    <p style="margin:16px auto 24px;max-width:460px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#e8d5b0;">Hey {{first_name}}, it&#8217;s been a while. Chef-made, high protein meals are back on your doorstep this week, with <strong style="color:#c9a84c;">20% off</strong> your next order, delivered <strong style="color:#c9a84c;">Sunday 20</strong> or <strong style="color:#c9a84c;">Wednesday 23</strong>.</p>
  </td></tr>
  <tr><td style="background:#1a2e1a;padding:0 24px;line-height:0;">
    <a href="https://prepcuisines.co.uk/menu"><img alt="Chef-made meals, packed and ready to deliver" src="https://www.prepcuisines.co.uk/email-wed-bowls.jpg" width="552" style="display:block;width:100%;max-width:552px;height:auto;border-radius:14px;border:0;margin:0 auto;"/></a>
  </td></tr>
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:26px 20px 34px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#c9a84c;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 38px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;letter-spacing:0.03em;color:#1a2e1a;text-decoration:none;">Get 20% off my order</a></td></tr></table>
  </td></tr>

  <!-- Note card -->
  <tr><td class="pad" style="background:#f5f0e8;padding:34px 36px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;border-left:6px solid #c9a84c;"><tr><td style="padding:22px 24px 14px;"><p style="margin:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:22px;line-height:1.25;color:#1a2e1a;">The last week before Christmas is the worst week to cook.</p><table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td width="30" valign="top" style="padding:7px 0;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="20" height="20" style="width:20px;height:20px;border:2px solid #1a2e1a;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;line-height:18px;color:#1a2e1a;">&#10005;</td></tr></table></td><td valign="middle" style="padding:7px 0;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.4;color:#1a2e1a;text-decoration:line-through;text-decoration-color:#c9a84c;">Late finishes</td></tr><tr><td width="30" valign="top" style="padding:7px 0;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="20" height="20" style="width:20px;height:20px;border:2px solid #1a2e1a;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;line-height:18px;color:#1a2e1a;">&#10005;</td></tr></table></td><td valign="middle" style="padding:7px 0;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.4;color:#1a2e1a;text-decoration:line-through;text-decoration-color:#c9a84c;">Last-minute shopping</td></tr><tr><td width="30" valign="top" style="padding:7px 0;"><table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" width="20" height="20" style="width:20px;height:20px;border:2px solid #1a2e1a;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;line-height:18px;color:#1a2e1a;">&#10005;</td></tr></table></td><td valign="middle" style="padding:7px 0;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.4;color:#1a2e1a;text-decoration:line-through;text-decoration-color:#c9a84c;">At least one night you didn&#8217;t plan for</td></tr></table></td></tr></table>
  </td></tr>

  <!-- Dates -->
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:36px 36px 14px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;line-height:1.15;color:#1a2e1a;">Two deliveries, two cut-offs.</h2>
    <p style="margin:8px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#555555;">Order by 8pm on the day below and your meals arrive in time.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:6px 36px 0;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%">
      <tr><td style="padding:0 0 12px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;"><tr><td width="96" valign="middle" style="padding:12px 0 12px 12px;"><table border="0" cellpadding="0" cellspacing="0" width="84" style="background:#c9a84c;border-radius:12px;"><tr><td align="center" style="padding:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.1em;color:#1a2e1a;opacity:0.85;">THU</td></tr><tr><td align="center" style="padding:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:38px;line-height:1.1;color:#1a2e1a;">17</td></tr></table></td><td valign="middle" style="padding:12px 18px 12px 16px;"><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;line-height:1.3;color:#1a2e1a;">Last orders for Sunday delivery</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#555555;">Order by 8pm on Thursday and your box arrives on Sunday 20.</p></td></tr></table></td></tr>
      <tr><td style="padding:0 0 12px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;"><tr><td width="96" valign="middle" style="padding:12px 0 12px 12px;"><table border="0" cellpadding="0" cellspacing="0" width="84" style="background:#1a2e1a;border-radius:12px;"><tr><td align="center" style="padding:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.1em;color:#f5f0e8;opacity:0.85;">SUN</td></tr><tr><td align="center" style="padding:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:38px;line-height:1.1;color:#f5f0e8;">20</td></tr></table></td><td valign="middle" style="padding:12px 18px 12px 16px;"><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;line-height:1.3;color:#1a2e1a;">Sunday delivery</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#555555;">Also the last day to order for Wednesday delivery, by 8pm.</p></td></tr></table></td></tr>
      <tr><td style="padding:0 0 12px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:14px;"><tr><td width="96" valign="middle" style="padding:12px 0 12px 12px;"><table border="0" cellpadding="0" cellspacing="0" width="84" style="background:#1a2e1a;border-radius:12px;"><tr><td align="center" style="padding:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.1em;color:#f5f0e8;opacity:0.85;">WED</td></tr><tr><td align="center" style="padding:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:38px;line-height:1.1;color:#f5f0e8;">23</td></tr></table></td><td valign="middle" style="padding:12px 18px 12px 16px;"><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;line-height:1.3;color:#1a2e1a;">Wednesday delivery</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#555555;">Order by 8pm on Sunday 20 and it&#8217;s with you on Wednesday.</p></td></tr></table></td></tr>
    </table>
  </td></tr>

  <!-- Menu -->
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:34px 36px 6px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;line-height:1.15;color:#1a2e1a;">On the menu this week</h2>
    <p style="margin:8px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#555555;">Choose from 25+ dishes. Here are four to start with.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:16px 30px 10px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 0;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:16px;"><tr><td align="center" style="padding:16px 14px 18px;"><img alt="Turkish Beef Pasta with Garlic Yoghurt" src="https://www.prepcuisines.co.uk/email-dish-turkish.jpg" width="190" style="display:block;width:100%;max-width:190px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:12px 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;line-height:1.3;color:#f5f0e8;">Turkish Beef Pasta with Garlic Yoghurt</p><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#e8d5b0;">503 kcal &middot; 51g protein</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;color:#e8d5b0;">Sunday</p></td></tr></table></td><td class="dish" valign="top" width="50%" style="padding:0 0 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:16px;"><tr><td align="center" style="padding:16px 14px 18px;"><img alt="Peri Rosa Chicken Rigatoni with Peas" src="https://www.prepcuisines.co.uk/email-dish-rigatoni.jpg" width="190" style="display:block;width:100%;max-width:190px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:12px 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;line-height:1.3;color:#1a2e1a;">Peri Rosa Chicken Rigatoni with Peas</p><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#1a2e1a;">528 kcal &middot; 50g protein</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;color:#1a2e1a;">Sunday and Wednesday</p></td></tr></table></td></tr><tr><td class="dish" valign="top" width="50%" style="padding:0 6px 0 0;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:16px;"><tr><td align="center" style="padding:16px 14px 18px;"><img alt="Butter Chicken with Rice and Green Beans" src="https://www.prepcuisines.co.uk/email-dish-butterchicken.jpg" width="190" style="display:block;width:100%;max-width:190px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:12px 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;line-height:1.3;color:#1a2e1a;">Butter Chicken with Rice and Green Beans</p><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#1a2e1a;">832 kcal &middot; 77g protein</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;color:#1a2e1a;">Sunday and Wednesday</p></td></tr></table></td><td class="dish" valign="top" width="50%" style="padding:0 0 0 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:16px;"><tr><td align="center" style="padding:16px 14px 18px;"><img alt="Cajun Chicken Pasta with Broccoli" src="https://www.prepcuisines.co.uk/email-dish-cajun.jpg" width="190" style="display:block;width:100%;max-width:190px;height:auto;border-radius:50%;border:0;margin:0 auto;"/><p style="margin:12px 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;line-height:1.3;color:#f5f0e8;">Cajun Chicken Pasta with Broccoli</p><p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#e8d5b0;">541 kcal &middot; 59g protein</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;color:#e8d5b0;">Sunday</p></td></tr></table></td></tr></table>
  </td></tr>
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:18px 36px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td class="pill" align="center" style="border:2px solid #1a2e1a;border-radius:30px;padding:9px 18px;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:800;color:#1a2e1a;">Chef-made</td><td width="8" class="pill" style="font-size:0;line-height:0;">&nbsp;</td><td class="pill" align="center" style="border:2px solid #1a2e1a;border-radius:30px;padding:9px 18px;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:800;color:#1a2e1a;">High protein</td><td width="8" class="pill" style="font-size:0;line-height:0;">&nbsp;</td><td class="pill" align="center" style="border:2px solid #1a2e1a;border-radius:30px;padding:9px 18px;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:800;color:#1a2e1a;">Heat, eat, done</td></tr></table>
  </td></tr>

  <!-- Offer -->
  <tr><td class="pad" style="background:#f5f0e8;padding:30px 24px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:14px;"><tr><td class="pad" style="padding:30px 26px 28px;">
      <p style="margin:0 0 20px;text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.2;color:#f5f0e8;">Your offer</p>
      <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td align="center" style="background:#c9a84c;border-radius:12px;padding:24px 10px;">
        <p class="bignum" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:50px;line-height:1;color:#1a2e1a;">20%</p>
        <p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:800;color:#1a2e1a;">off your next order</p>
      </td></tr></table>
      <p style="margin:18px 0 0;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#e8d5b0;">A box of 6 meals is <strong style="color:#f5f0e8;">&pound;38.40</strong> instead of &pound;48.00.</p>
    </td></tr></table>
  </td></tr>

  <!-- Time back -->
  <tr><td class="pad" style="background:#f5f0e8;padding:12px 24px 30px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#c9a84c;border-radius:14px;"><tr><td align="center" style="padding:26px 22px;">
      <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:32px;line-height:1.1;color:#1a2e1a;">5 hours back, every week.</p>
      <p style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#1a2e1a;">The food shop, the cooking and the washing up, gone. Heat, eat, done.</p>
    </td></tr></table>
  </td></tr>

  <!-- Second CTA -->
  <tr><td align="center" style="background:#f5f0e8;padding:6px 20px 36px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#1a2e1a;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 38px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;letter-spacing:0.03em;color:#f5f0e8;text-decoration:none;">Get 20% off my order</a></td></tr></table>
    <p style="margin:16px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#888888;">Delivery is charged separately and isn&#8217;t discounted. The 20% offer is for your next order.</p>
  </td></tr>

  <!-- Features -->
  <tr><td class="pad" style="background:#e8d5b0;padding:24px 24px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      <td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;">CHEF-MADE</td>
      <td align="center" width="34%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;">HIGH PROTEIN</td>
      <td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.06em;color:#1a2e1a;">SAVE TIME</td>
    </tr></table>
  </td></tr>

  <!-- Footer -->
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>

</table>
</td></tr>
</table>
</body></html>
`,
  },
  {
    key: 'weeknights-sorted-leads',
    name: "Sort the weeknights - December is busy, 40% off first box (leads)",
    defaultSubject: "{{first_name}}, sort the weeknights. 40% off your first box",
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>Sort the weeknights</title>
<style>
@media only screen and (max-width:560px){
  .pad{padding-left:18px !important;padding-right:18px !important;}
  .h1{font-size:44px !important;line-height:1.02 !important;}
  .h2{font-size:30px !important;}
  .tk{font-size:19px !important;}
  .dcell{padding:10px 0 !important;}
  .dl{font-size:9px !important;}
  .cta a{padding:17px 22px !important;font-size:15px !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">Chef-made meals for the nights in between. 40% off your first box, delivered Sunday and Wednesday.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">

  <tr><td align="center" style="background:#1a2e1a;border-radius:14px 14px 0 0;padding:22px 30px;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="200" style="display:block;width:200px;max-width:100%;height:auto;margin:0 auto;border:0;"/>
  </td></tr>

  <tr><td class="pad" align="center" style="background:#e8d5b0;padding:34px 24px 0;">
    <h1 class="h1" style="margin:0 0 24px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:56px;line-height:1.02;text-transform:uppercase;color:#1a2e1a;">Sort the<br/>weeknights.</h1>
    <a href="https://prepcuisines.co.uk/menu"><img alt="Chef-made meals, ready to heat and eat" src="https://www.prepcuisines.co.uk/meals-flatlay.jpg" width="552" style="display:block;width:100%;max-width:552px;height:auto;border-radius:18px;border:0;margin:0 auto;"/></a>
  </td></tr>
  <tr><td align="center" style="background:#e8d5b0;border-radius:0 0 34px 34px;padding:28px 20px 38px;">
    <table class="cta" border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#1a2e1a;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:19px 40px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;letter-spacing:0.02em;text-transform:uppercase;color:#f5f0e8;text-decoration:none;">Get 40% off my first box</a></td></tr></table>
  </td></tr>

  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:44px 30px 18px;">
    <h2 class="h2" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:34px;line-height:1.12;color:#1a2e1a;">December is the busiest month of the year.</h2>
    <p style="margin:12px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#555555;">Hey {{first_name}}, you know how it goes.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:8px 30px 10px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%">
      <tr><td style="padding:0 0 12px;"><table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td width="0" style="font-size:0;line-height:0;">&nbsp;</td><td style="background:#1a2e1a;border-radius:16px;padding:22px 24px;"><p class="tk" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:22px;line-height:1.25;color:#f5f0e8;">The work do.</p></td><td width="40" style="font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>
      <tr><td style="padding:0 0 12px;"><table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td width="40" style="font-size:0;line-height:0;">&nbsp;</td><td style="background:#c9a84c;border-radius:16px;padding:22px 24px;"><p class="tk" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:22px;line-height:1.25;color:#1a2e1a;">Drinks with the old crew.</p></td><td width="0" style="font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>
      <tr><td style="padding:0 0 12px;"><table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td width="10" style="font-size:0;line-height:0;">&nbsp;</td><td style="background:#2f4a2f;border-radius:16px;padding:22px 24px;"><p class="tk" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:22px;line-height:1.25;color:#f5f0e8;">The last-minute shop, and everything you forgot.</p></td><td width="30" style="font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>
    </table>
  </td></tr>

  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:30px 30px 6px;">
    <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-weight:bold;font-size:32px;line-height:1.2;color:#1a2e1a;">None of it should come with a side of stress.</p>
    <p style="margin:18px auto 0;max-width:430px;font-family:Helvetica,Arial,sans-serif;font-size:17px;line-height:1.55;color:#1a2e1a;"><strong>The trick isn&#8217;t saying no.</strong> It&#8217;s getting the basics right on <strong>the nights in between.</strong></p>
  </td></tr>

  <tr><td class="pad" style="background:#f5f0e8;padding:26px 22px 8px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td class="dcell" align="center" valign="top" width="14%" style="border:2px solid #1a2e1a;border-radius:14px;padding:10px 2px 12px;"><p style="margin:0 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:17px;font-weight:800;color:#1a2e1a;">M</p><p style="margin:0;height:50px;font-family:Helvetica,Arial,sans-serif;font-size:10px;line-height:1.3;color:#666666;">Work do</p></td><td width="5" style="font-size:0;line-height:0;">&nbsp;</td><td class="dcell" align="center" valign="top" width="14%" style="border:2px solid #1a2e1a;border-radius:14px;padding:10px 2px 12px;"><p style="margin:0 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:17px;font-weight:800;color:#1a2e1a;">T</p><p style="margin:0;height:50px;font-family:Helvetica,Arial,sans-serif;font-size:10px;line-height:1.3;color:#666666;">Late finish</p></td><td width="5" style="font-size:0;line-height:0;">&nbsp;</td><td class="dcell" align="center" valign="top" width="14%" style="background:#1a2e1a;border-radius:14px;padding:12px 2px 12px;"><p style="margin:0 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:17px;font-weight:800;color:#f5f0e8;">W</p><img alt="" src="https://www.prepcuisines.co.uk/email-dish-rigatoni.jpg" width="44" style="display:block;width:44px;height:44px;border-radius:50%;border:0;margin:0 auto 6px;"/><p class="dl" style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;color:#c9a84c;">Delivery</p></td><td width="5" style="font-size:0;line-height:0;">&nbsp;</td><td class="dcell" align="center" valign="top" width="14%" style="border:2px solid #1a2e1a;border-radius:14px;padding:10px 2px 12px;"><p style="margin:0 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:17px;font-weight:800;color:#1a2e1a;">T</p><p style="margin:0;height:50px;font-family:Helvetica,Arial,sans-serif;font-size:10px;line-height:1.3;color:#666666;">Drinks</p></td><td width="5" style="font-size:0;line-height:0;">&nbsp;</td><td class="dcell" align="center" valign="top" width="14%" style="border:2px solid #1a2e1a;border-radius:14px;padding:10px 2px 12px;"><p style="margin:0 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:17px;font-weight:800;color:#1a2e1a;">F</p><p style="margin:0;height:50px;font-family:Helvetica,Arial,sans-serif;font-size:10px;line-height:1.3;color:#666666;">Dinner out</p></td><td width="5" style="font-size:0;line-height:0;">&nbsp;</td><td class="dcell" align="center" valign="top" width="14%" style="border:2px solid #1a2e1a;border-radius:14px;padding:10px 2px 12px;"><p style="margin:0 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:17px;font-weight:800;color:#1a2e1a;">S</p><p style="margin:0;height:50px;font-family:Helvetica,Arial,sans-serif;font-size:10px;line-height:1.3;color:#666666;">Shops</p></td><td width="5" style="font-size:0;line-height:0;">&nbsp;</td><td class="dcell" align="center" valign="top" width="14%" style="background:#1a2e1a;border-radius:14px;padding:12px 2px 12px;"><p style="margin:0 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:17px;font-weight:800;color:#f5f0e8;">S</p><img alt="" src="https://www.prepcuisines.co.uk/email-dish-turkish.jpg" width="44" style="display:block;width:44px;height:44px;border-radius:50%;border:0;margin:0 auto 6px;"/><p class="dl" style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;color:#c9a84c;">Delivery</p></td></tr></table>
  </td></tr>

  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:26px 34px 40px;">
    <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:17px;font-weight:800;line-height:1.5;color:#c9a84c;">That&#8217;s where we come in.</p>
    <p style="margin:6px auto 0;max-width:440px;font-family:Helvetica,Arial,sans-serif;font-size:17px;line-height:1.55;color:#1a2e1a;"><strong>Chef-made, high protein meals, ready in minutes,</strong> for the nights you&#8217;d otherwise grab whatever&#8217;s in the cupboard. Delivered Sunday and Wednesday.</p>
  </td></tr>

  <tr><td class="pad" align="center" style="background:#1a2e1a;border-radius:34px 34px 0 0;padding:44px 26px 14px;">
    <h2 class="h1" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:44px;line-height:1.05;text-transform:uppercase;color:#c9a84c;">Weeknights sorted.</h2>
    <p style="margin:14px auto 26px;max-width:400px;font-family:Helvetica,Arial,sans-serif;font-size:17px;line-height:1.55;color:#f5f0e8;">So when the party comes round, you can actually enjoy it.</p>
    <table class="cta" border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#c9a84c;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:19px 40px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;letter-spacing:0.02em;text-transform:uppercase;color:#1a2e1a;text-decoration:none;">Get 40% off my first box</a></td></tr></table>
    <p style="margin:20px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#e8d5b0;">Meals from <strong style="color:#f5f0e8;">&pound;4.80</strong> on your first order, was &pound;8.00.</p>
    <p style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:#e8d5b0;">Order by Thursday 8pm for Sunday 20, or Sunday 8pm for Wednesday 23.</p>
  </td></tr>
  <tr><td class="pad" style="background:#1a2e1a;padding:26px 24px 30px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
      <td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.05em;color:#f5f0e8;">CHEF-MADE</td>
      <td align="center" width="34%" style="font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.05em;color:#f5f0e8;">HIGH PROTEIN</td>
      <td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.05em;color:#f5f0e8;">SAVE TIME</td>
    </tr></table>
  </td></tr>

  <tr><td align="center" style="background:#1a2e1a;border-top:1px solid rgba(245,240,232,0.15);border-radius:0 0 14px 14px;padding:22px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    The 40% offer is for your first order. Delivery is charged separately and isn&#8217;t discounted.<br/>
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>

</table>
</td></tr></table>
</body></html>
`,
  },
  {
    key: 'wednesday-box-freezer-subs',
    name: "Wednesday box + freezer plan, no Sunday 27 delivery (Wednesday subscribers)",
    defaultSubject: "{{first_name}}, order by Sunday 8pm and freeze a few for the gap",
    intendedFor: 'subscribers',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>Wednesday's box, then the freezer</title>
<style>
@media only screen and (max-width:560px){
  .pad{padding-left:18px !important;padding-right:18px !important;}
  .h1{font-size:40px !important;line-height:1.05 !important;}
  .dish{padding:0 4px 10px !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 12px !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">Order by Sunday 8pm for Wednesday 23. No Sunday 27 delivery, so freeze a few meals to cover the gap.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">
  <tr><td class="pad" align="center" style="background:#1a2e1a;border-radius:14px 14px 0 0;padding:28px 30px 4px;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="210" style="display:block;width:210px;max-width:100%;height:auto;margin:0 auto 26px;border:0;"/>
    <h1 class="h1" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:50px;line-height:1.04;color:#f5f0e8;">Wednesday&#8217;s box.<br/><span style="color:#e8d5b0;font-style:italic;">Then the freezer.</span></h1>
    <p style="margin:16px auto 24px;max-width:470px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#e8d5b0;">Hey {{first_name}}, order by 8pm this Sunday and your meals arrive on Wednesday 23 December. There&#8217;s no Sunday delivery on the 27th, so here&#8217;s how to make your box last.</p>
  </td></tr>
  <tr><td align="center" style="background:#1a2e1a;padding:0 0 16px;"><span style="display:inline-block;background:#e8d5b0;color:#1a2e1a;border-radius:20px;padding:7px 16px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:.08em;">NEW DISH: THE FESTIVE ROAST CHICKEN</span></td></tr>
  <tr><td style="background:#1a2e1a;padding:0 24px;line-height:0;"><a href="https://prepcuisines.co.uk/menu"><img alt="The Festive Roast Chicken" src="https://www.prepcuisines.co.uk/festive-roast-chicken.jpg" width="552" height="330" style="display:block;width:100%;max-width:552px;height:330px;object-fit:cover;border-radius:14px;border:0;"/></a></td></tr>
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:26px 20px 34px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#e8d5b0;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 38px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;color:#1a2e1a;text-decoration:none;">Choose Wednesday&#8217;s meals</a></td></tr></table>
    <p style="margin:14px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#e8d5b0;">Order by 8pm on Sunday 20 December</p>
  </td></tr>

  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:38px 30px 6px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;line-height:1.15;color:#1a2e1a;">How your box stretches</h2>
    <p style="margin:8px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#555555;">Fresh meals last up to 5 days in the fridge. Freeze a few for the rest.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:18px 22px 4px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="padding:18px 8px 14px;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="table-layout:fixed;">
        <tr><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">WED</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">23</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">THU</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">24</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">FRI</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">25</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">SAT</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">26</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">SUN</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">27</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">MON</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">28</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">TUE</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">29</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">WED</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">30</p></td></tr>
        <tr><td colspan="1" align="center" style="padding:0 2px;"><div style="background:#e8d5b0;color:#1a2e1a;border-radius:10px 0 0 10px;padding:11px 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;line-height:1.25;">Box<br/>arrives</div></td><td colspan="4" align="center" style="padding:0 2px;"><div style="background:#1a2e1a;color:#f5f0e8;border-radius:0;padding:11px 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;line-height:1.25;">In the fridge</div></td><td colspan="2" align="center" style="padding:0 2px;"><div style="background:#cfe6e4;color:#1a2e1a;border-radius:0;padding:11px 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;line-height:1.25;">From the freezer</div></td><td colspan="1" align="center" style="padding:0 2px;"><div style="background:#e8d5b0;color:#1a2e1a;border-radius:0 10px 10px 0;padding:11px 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;line-height:1.25;">Next<br/>box</div></td></tr>
      </table>
      <p style="margin:14px 8px 0;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:#555555;">No Sunday 27 delivery outside our local area, because the courier is closed. The next box for everyone is Wednesday 30.</p>
    </td></tr></table>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:20px 19px 6px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td class="stack" valign="top" width="33%" style="padding:0 5px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#cfe6e4;border-radius:14px;"><tr><td style="padding:16px 14px 18px;"><p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1;color:#1a2e1a;font-weight:bold;">1</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1a2e1a;"><b>Freeze a few</b> the day your box arrives.</p></td></tr></table></td><td class="stack" valign="top" width="33%" style="padding:0 5px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#cfe6e4;border-radius:14px;"><tr><td style="padding:16px 14px 18px;"><p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1;color:#1a2e1a;font-weight:bold;">2</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1a2e1a;"><b>They keep</b> in the freezer for up to a month.</p></td></tr></table></td><td class="stack" valign="top" width="33%" style="padding:0 5px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#cfe6e4;border-radius:14px;"><tr><td style="padding:16px 14px 18px;"><p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1;color:#1a2e1a;font-weight:bold;">3</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1a2e1a;"><b>Defrost overnight</b> in the fridge, then heat as normal.</p></td></tr></table></td></tr></table>
  </td></tr>

  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:38px 36px 6px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;line-height:1.15;color:#1a2e1a;">On Wednesday&#8217;s menu</h2>
    <p style="margin:8px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#555555;">Choose from 25+ dishes. Here are four to start with.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:16px 24px 6px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="line-height:0;"><img alt="Butter Chicken With Rice And Green Beans" src="https://www.prepcuisines.co.uk/email-dish-butterchicken.jpg" width="260" height="190" style="display:block;width:100%;height:190px;object-fit:cover;border-radius:16px 16px 0 0;border:0;"/></td></tr><tr><td align="center" style="padding:12px 10px 16px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:17px;line-height:1.25;color:#1a2e1a;">Butter Chicken With Rice And Green Beans</p></td></tr></table></td><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="line-height:0;"><img alt="Peri Rosa Chicken Rigatoni With Peas" src="https://www.prepcuisines.co.uk/email-dish-rigatoni.jpg" width="260" height="190" style="display:block;width:100%;height:190px;object-fit:cover;border-radius:16px 16px 0 0;border:0;"/></td></tr><tr><td align="center" style="padding:12px 10px 16px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:17px;line-height:1.25;color:#1a2e1a;">Peri Rosa Chicken Rigatoni With Peas</p></td></tr></table></td></tr><tr><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="line-height:0;"><img alt="Protein Pancakes With Strawberries" src="https://www.prepcuisines.co.uk/email-pancakes.jpg" width="260" height="190" style="display:block;width:100%;height:190px;object-fit:cover;border-radius:16px 16px 0 0;border:0;"/></td></tr><tr><td align="center" style="padding:12px 10px 16px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:17px;line-height:1.25;color:#1a2e1a;">Protein Pancakes With Strawberries</p></td></tr></table></td><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="line-height:0;"><img alt="Overnight Oats" src="https://www.prepcuisines.co.uk/email-oats.jpg" width="260" height="190" style="display:block;width:100%;height:190px;object-fit:cover;border-radius:16px 16px 0 0;border:0;"/></td></tr><tr><td align="center" style="padding:12px 10px 16px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:17px;line-height:1.25;color:#1a2e1a;">Overnight Oats</p></td></tr></table></td></tr></table>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:18px 24px 30px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:14px;"><tr><td class="pad" style="padding:28px 24px 26px;">
      <p style="margin:0 0 16px;text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:25px;line-height:1.2;color:#f5f0e8;">Two cut-offs to remember</p>
      <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td class="stack" valign="top" width="50%" style="padding:0 6px 0 0;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#e8d5b0;border-radius:12px;"><tr><td align="center" style="padding:17px 8px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:26px;line-height:1.1;color:#1a2e1a;">Wednesday 23</p><p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;color:#1a2e1a;">order by Sunday 20, 8pm</p></td></tr></table></td><td class="stack" valign="top" width="50%" style="padding:0 0 0 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="border:2px solid #e8d5b0;border-radius:12px;"><tr><td align="center" style="padding:17px 8px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:26px;line-height:1.1;color:#e8d5b0;">Wednesday 30</p><p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;color:#f5f0e8;">order by Sunday 27, 8pm</p></td></tr></table></td></tr></table>
      <p style="margin:16px 0 0;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#e8d5b0;">Subscribers: skip or change any week in your account. Delivery is charged separately.</p>
    </td></tr></table>
  </td></tr>
  <tr><td align="center" style="background:#f5f0e8;padding:0 20px 36px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#1a2e1a;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 38px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;color:#f5f0e8;text-decoration:none;">Order for Wednesday 23</a></td></tr></table>
  </td></tr>
  <tr><td class="pad" style="background:#e8d5b0;padding:22px 24px;"><table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
    <td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">CHEF-MADE</td><td align="center" width="34%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">HIGH PROTEIN</td><td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">SAVE TIME</td>
  </tr></table></td></tr>
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>
</table></td></tr></table></body></html>
`,
  },
  {
    key: 'sunday-closed-freezer-subs',
    name: "No Sunday 27 delivery: order Wednesday and freeze (Sunday subscribers)",
    defaultSubject: "{{first_name}}, no Sunday box on the 27th. Here's your plan",
    intendedFor: 'subscribers',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>No Sunday box on the 27th</title>
<style>
@media only screen and (max-width:560px){
  .pad{padding-left:18px !important;padding-right:18px !important;}
  .h1{font-size:40px !important;line-height:1.05 !important;}
  .dish{padding:0 4px 10px !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 12px !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">No Sunday 27 delivery. Order Wednesday 23, freeze a few, and Sunday boxes are back on 3 January.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">
  <tr><td class="pad" align="center" style="background:#1a2e1a;border-radius:14px 14px 0 0;padding:28px 30px 4px;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="210" style="display:block;width:210px;max-width:100%;height:auto;margin:0 auto 26px;border:0;"/>
    <h1 class="h1" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:50px;line-height:1.04;color:#f5f0e8;">No Sunday box<br/><span style="color:#e8d5b0;font-style:italic;">on the 27th.</span></h1>
    <p style="margin:16px auto 24px;max-width:470px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#e8d5b0;">Hey {{first_name}}, our courier is closed over Christmas, so there&#8217;s no Sunday delivery on 27 December. Order for Wednesday 23 instead, freeze a few meals, and your Sunday boxes are back on 3 January.</p>
  </td></tr>
  <tr><td align="center" style="background:#1a2e1a;padding:0 0 16px;"><span style="display:inline-block;background:#e8d5b0;color:#1a2e1a;border-radius:20px;padding:7px 16px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:.08em;">NEW DISH: THE FESTIVE ROAST CHICKEN</span></td></tr>
  <tr><td style="background:#1a2e1a;padding:0 24px;line-height:0;"><a href="https://prepcuisines.co.uk/menu"><img alt="The Festive Roast Chicken" src="https://www.prepcuisines.co.uk/festive-roast-chicken.jpg" width="552" height="330" style="display:block;width:100%;max-width:552px;height:330px;object-fit:cover;border-radius:14px;border:0;"/></a></td></tr>
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:26px 20px 34px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#e8d5b0;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 38px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;color:#1a2e1a;text-decoration:none;">Choose Wednesday&#8217;s meals</a></td></tr></table>
    <p style="margin:14px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#e8d5b0;">Order by 8pm this Sunday 20 December</p>
  </td></tr>

  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:38px 30px 6px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;line-height:1.15;color:#1a2e1a;">Your freezer plan</h2>
    <p style="margin:8px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#555555;">Take one out the night before. Meals keep in the freezer for up to a month.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:18px 22px 4px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="padding:18px 8px 14px;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="table-layout:fixed;">
        <tr><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">SUN</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">27</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">MON</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">28</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">TUE</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">29</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">WED</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">30</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">THU</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">31</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">FRI</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">1</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">SAT</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">2</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">SUN</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">3</p></td></tr>
        <tr><td colspan="6" align="center" style="padding:0 2px;"><div style="background:#cfe6e4;color:#1a2e1a;border-radius:10px 0 0 10px;padding:11px 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;line-height:1.25;">Meals from the freezer</div></td><td colspan="1" align="center" style="padding:0 2px;"><div style="background:#f5f0e8;color:#f5f0e8;border-radius:0;padding:11px 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;line-height:1.25;">&nbsp;</div></td><td colspan="1" align="center" style="padding:0 2px;"><div style="background:#e8d5b0;color:#1a2e1a;border-radius:0 10px 10px 0;padding:11px 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;line-height:1.25;">Box<br/>is back</div></td></tr>
      </table>
      <p style="margin:14px 8px 0;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:#555555;">No Sunday 27 delivery outside our local area, because the courier is closed. Your Sunday box returns on 3 January.</p>
    </td></tr></table>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:20px 19px 6px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td class="stack" valign="top" width="33%" style="padding:0 5px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#cfe6e4;border-radius:14px;"><tr><td style="padding:16px 14px 18px;"><p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1;color:#1a2e1a;font-weight:bold;">1</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1a2e1a;"><b>Order Wednesday 23</b> by 8pm this Sunday.</p></td></tr></table></td><td class="stack" valign="top" width="33%" style="padding:0 5px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#cfe6e4;border-radius:14px;"><tr><td style="padding:16px 14px 18px;"><p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1;color:#1a2e1a;font-weight:bold;">2</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1a2e1a;"><b>Freeze</b> the meals for 27 Dec to 1 Jan when they arrive.</p></td></tr></table></td><td class="stack" valign="top" width="33%" style="padding:0 5px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#cfe6e4;border-radius:14px;"><tr><td style="padding:16px 14px 18px;"><p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1;color:#1a2e1a;font-weight:bold;">3</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1a2e1a;"><b>Take one out</b> the night before and defrost in the fridge. Heat as normal.</p></td></tr></table></td></tr></table>
  </td></tr>
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:38px 36px 6px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;line-height:1.15;color:#1a2e1a;">On Wednesday&#8217;s menu</h2>
    <p style="margin:8px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#555555;">Choose from 25+ dishes. Here are four to start with.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:16px 24px 6px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="line-height:0;"><img alt="Butter Chicken With Rice And Green Beans" src="https://www.prepcuisines.co.uk/email-dish-butterchicken.jpg" width="260" height="190" style="display:block;width:100%;height:190px;object-fit:cover;border-radius:16px 16px 0 0;border:0;"/></td></tr><tr><td align="center" style="padding:12px 10px 16px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:17px;line-height:1.25;color:#1a2e1a;">Butter Chicken With Rice And Green Beans</p></td></tr></table></td><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="line-height:0;"><img alt="Peri Rosa Chicken Rigatoni With Peas" src="https://www.prepcuisines.co.uk/email-dish-rigatoni.jpg" width="260" height="190" style="display:block;width:100%;height:190px;object-fit:cover;border-radius:16px 16px 0 0;border:0;"/></td></tr><tr><td align="center" style="padding:12px 10px 16px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:17px;line-height:1.25;color:#1a2e1a;">Peri Rosa Chicken Rigatoni With Peas</p></td></tr></table></td></tr><tr><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="line-height:0;"><img alt="Protein Pancakes With Strawberries" src="https://www.prepcuisines.co.uk/email-pancakes.jpg" width="260" height="190" style="display:block;width:100%;height:190px;object-fit:cover;border-radius:16px 16px 0 0;border:0;"/></td></tr><tr><td align="center" style="padding:12px 10px 16px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:17px;line-height:1.25;color:#1a2e1a;">Protein Pancakes With Strawberries</p></td></tr></table></td><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="line-height:0;"><img alt="Overnight Oats" src="https://www.prepcuisines.co.uk/email-oats.jpg" width="260" height="190" style="display:block;width:100%;height:190px;object-fit:cover;border-radius:16px 16px 0 0;border:0;"/></td></tr><tr><td align="center" style="padding:12px 10px 16px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:17px;line-height:1.25;color:#1a2e1a;">Overnight Oats</p></td></tr></table></td></tr></table>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:18px 24px 30px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:14px;"><tr><td class="pad" style="padding:28px 24px 26px;">
      <p style="margin:0 0 16px;text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:25px;line-height:1.2;color:#f5f0e8;">Your dates</p>
      <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td class="stack" valign="top" width="50%" style="padding:0 6px 0 0;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#e8d5b0;border-radius:12px;"><tr><td align="center" style="padding:17px 8px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:26px;line-height:1.1;color:#1a2e1a;">Wednesday 23</p><p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;color:#1a2e1a;">order by Sunday 20, 8pm</p></td></tr></table></td><td class="stack" valign="top" width="50%" style="padding:0 0 0 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="border:2px solid #e8d5b0;border-radius:12px;"><tr><td align="center" style="padding:17px 8px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:26px;line-height:1.1;color:#e8d5b0;">Sunday 3 Jan</p><p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;color:#f5f0e8;">order by Thursday 31, 8pm</p></td></tr></table></td></tr></table>
      <p style="margin:16px 0 0;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#e8d5b0;">Want a Wednesday 30 box as well? Order by 8pm on Sunday 27. Skip or change any week in your account. Delivery is charged separately.</p>
    </td></tr></table>
  </td></tr>
  <tr><td align="center" style="background:#f5f0e8;padding:0 20px 36px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#1a2e1a;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 38px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;color:#f5f0e8;text-decoration:none;">Order for Wednesday 23</a></td></tr></table>
  </td></tr>
  <tr><td class="pad" style="background:#e8d5b0;padding:22px 24px;"><table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
    <td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">CHEF-MADE</td><td align="center" width="34%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">HIGH PROTEIN</td><td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">SAVE TIME</td>
  </tr></table></td></tr>
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>
</table></td></tr></table></body></html>
`,
  },
  {
    key: 'wednesday-box-freezer-leads',
    name: "Wednesday box + freezer plan, 40% off first box (leads)",
    defaultSubject: "{{first_name}}, 40% off your first box, order by Sunday 8pm",
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>40% off your first box</title>
<style>
@media only screen and (max-width:560px){
  .pad{padding-left:18px !important;padding-right:18px !important;}
  .h1{font-size:40px !important;line-height:1.05 !important;}
  .dish{padding:0 4px 10px !important;}
  .stack{display:block !important;width:100% !important;padding:0 0 12px !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">40% off your first box when you subscribe. Order by Sunday 8pm for Wednesday 23.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">
  <tr><td class="pad" align="center" style="background:#1a2e1a;border-radius:14px 14px 0 0;padding:28px 30px 4px;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="210" style="display:block;width:210px;max-width:100%;height:auto;margin:0 auto 26px;border:0;"/>
    <h1 class="h1" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:50px;line-height:1.04;color:#f5f0e8;">Your first box,<br/><span style="color:#e8d5b0;font-style:italic;">40% off.</span></h1>
    <p style="margin:16px auto 24px;max-width:470px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#e8d5b0;">Hey {{first_name}}, order by 8pm this Sunday and your first box arrives on Wednesday 23 December. Chef-made meals, ready in 3 minutes, and they freeze well too.</p>
  </td></tr>
  <tr><td align="center" style="background:#1a2e1a;padding:0 0 16px;"><span style="display:inline-block;background:#e8d5b0;color:#1a2e1a;border-radius:20px;padding:7px 16px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:.08em;">NEW DISH: THE FESTIVE ROAST CHICKEN</span></td></tr>
  <tr><td style="background:#1a2e1a;padding:0 24px;line-height:0;"><a href="https://prepcuisines.co.uk/menu"><img alt="The Festive Roast Chicken" src="https://www.prepcuisines.co.uk/festive-roast-chicken.jpg" width="552" height="330" style="display:block;width:100%;max-width:552px;height:330px;object-fit:cover;border-radius:14px;border:0;"/></a></td></tr>
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:26px 20px 34px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#e8d5b0;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 38px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;color:#1a2e1a;text-decoration:none;">Choose your meals</a></td></tr></table>
    <p style="margin:14px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#e8d5b0;">Order by 8pm on Sunday 20 December</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:26px 24px 0;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#e8d5b0;border-radius:14px;"><tr><td align="center" style="padding:22px 20px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:44px;line-height:1;color:#1a2e1a;">40% off</p><p style="margin:6px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;color:#1a2e1a;">your first box</p><p style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#1a2e1a;">Choose <b>Subscribe and save</b> at checkout and it comes off automatically. No code. Skip a week or cancel any time.</p></td></tr></table></td></tr>
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:38px 30px 6px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;line-height:1.15;color:#1a2e1a;">How your box stretches</h2>
    <p style="margin:8px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#555555;">Fresh meals last up to 5 days in the fridge. Freeze a few for the rest.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:18px 22px 4px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="padding:18px 8px 14px;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="table-layout:fixed;">
        <tr><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">WED</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">23</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">THU</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">24</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">FRI</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">25</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">SAT</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">26</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">SUN</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">27</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">MON</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">28</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">TUE</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">29</p></td><td align="center" width="12%" style="padding:0 2px 6px;"><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:.06em;color:#6b7566;">WED</p><p style="margin:2px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#1a2e1a;">30</p></td></tr>
        <tr><td colspan="1" align="center" style="padding:0 2px;"><div style="background:#e8d5b0;color:#1a2e1a;border-radius:10px 0 0 10px;padding:11px 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;line-height:1.25;">Box<br/>arrives</div></td><td colspan="4" align="center" style="padding:0 2px;"><div style="background:#1a2e1a;color:#f5f0e8;border-radius:0;padding:11px 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;line-height:1.25;">In the fridge</div></td><td colspan="2" align="center" style="padding:0 2px;"><div style="background:#cfe6e4;color:#1a2e1a;border-radius:0;padding:11px 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;line-height:1.25;">From the freezer</div></td><td colspan="1" align="center" style="padding:0 2px;"><div style="background:#e8d5b0;color:#1a2e1a;border-radius:0 10px 10px 0;padding:11px 4px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;line-height:1.25;">Next<br/>box</div></td></tr>
      </table>
      <p style="margin:14px 8px 0;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:#555555;">No Sunday 27 delivery outside our local area, because the courier is closed. The next box for everyone is Wednesday 30.</p>
    </td></tr></table>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:20px 19px 6px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td class="stack" valign="top" width="33%" style="padding:0 5px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#cfe6e4;border-radius:14px;"><tr><td style="padding:16px 14px 18px;"><p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1;color:#1a2e1a;font-weight:bold;">1</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1a2e1a;"><b>Freeze a few</b> the day your box arrives.</p></td></tr></table></td><td class="stack" valign="top" width="33%" style="padding:0 5px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#cfe6e4;border-radius:14px;"><tr><td style="padding:16px 14px 18px;"><p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1;color:#1a2e1a;font-weight:bold;">2</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1a2e1a;"><b>They keep</b> in the freezer for up to a month.</p></td></tr></table></td><td class="stack" valign="top" width="33%" style="padding:0 5px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#cfe6e4;border-radius:14px;"><tr><td style="padding:16px 14px 18px;"><p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1;color:#1a2e1a;font-weight:bold;">3</p><p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1a2e1a;"><b>Defrost overnight</b> in the fridge, then heat as normal.</p></td></tr></table></td></tr></table>
  </td></tr>

  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:38px 36px 6px;">
    <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:30px;line-height:1.15;color:#1a2e1a;">On Wednesday&#8217;s menu</h2>
    <p style="margin:8px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#555555;">Choose from 25+ dishes. Here are four to start with.</p>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:16px 24px 6px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="line-height:0;"><img alt="Butter Chicken With Rice And Green Beans" src="https://www.prepcuisines.co.uk/email-dish-butterchicken.jpg" width="260" height="190" style="display:block;width:100%;height:190px;object-fit:cover;border-radius:16px 16px 0 0;border:0;"/></td></tr><tr><td align="center" style="padding:12px 10px 16px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:17px;line-height:1.25;color:#1a2e1a;">Butter Chicken With Rice And Green Beans</p></td></tr></table></td><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="line-height:0;"><img alt="Peri Rosa Chicken Rigatoni With Peas" src="https://www.prepcuisines.co.uk/email-dish-rigatoni.jpg" width="260" height="190" style="display:block;width:100%;height:190px;object-fit:cover;border-radius:16px 16px 0 0;border:0;"/></td></tr><tr><td align="center" style="padding:12px 10px 16px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:17px;line-height:1.25;color:#1a2e1a;">Peri Rosa Chicken Rigatoni With Peas</p></td></tr></table></td></tr><tr><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="line-height:0;"><img alt="Protein Pancakes With Strawberries" src="https://www.prepcuisines.co.uk/email-pancakes.jpg" width="260" height="190" style="display:block;width:100%;height:190px;object-fit:cover;border-radius:16px 16px 0 0;border:0;"/></td></tr><tr><td align="center" style="padding:12px 10px 16px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:17px;line-height:1.25;color:#1a2e1a;">Protein Pancakes With Strawberries</p></td></tr></table></td><td class="dish" valign="top" width="50%" style="padding:0 6px 12px 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#ffffff;border-radius:16px;"><tr><td style="line-height:0;"><img alt="Overnight Oats" src="https://www.prepcuisines.co.uk/email-oats.jpg" width="260" height="190" style="display:block;width:100%;height:190px;object-fit:cover;border-radius:16px 16px 0 0;border:0;"/></td></tr><tr><td align="center" style="padding:12px 10px 16px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:17px;line-height:1.25;color:#1a2e1a;">Overnight Oats</p></td></tr></table></td></tr></table>
  </td></tr>
  <tr><td class="pad" style="background:#f5f0e8;padding:18px 24px 30px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#1a2e1a;border-radius:14px;"><tr><td class="pad" style="padding:28px 24px 26px;">
      <p style="margin:0 0 16px;text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:25px;line-height:1.2;color:#f5f0e8;">Two cut-offs to remember</p>
      <table border="0" cellpadding="0" cellspacing="0" width="100%"><tr><td class="stack" valign="top" width="50%" style="padding:0 6px 0 0;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#e8d5b0;border-radius:12px;"><tr><td align="center" style="padding:17px 8px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:26px;line-height:1.1;color:#1a2e1a;">Wednesday 23</p><p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;color:#1a2e1a;">order by Sunday 20, 8pm</p></td></tr></table></td><td class="stack" valign="top" width="50%" style="padding:0 0 0 6px;"><table border="0" cellpadding="0" cellspacing="0" width="100%" style="border:2px solid #e8d5b0;border-radius:12px;"><tr><td align="center" style="padding:17px 8px;"><p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:26px;line-height:1.1;color:#e8d5b0;">Wednesday 30</p><p style="margin:6px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;color:#f5f0e8;">order by Sunday 27, 8pm</p></td></tr></table></td></tr></table>
      <p style="margin:16px 0 0;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#e8d5b0;">Delivery is charged separately. Skip a week or cancel any time.</p>
    </td></tr></table>
  </td></tr>
  <tr><td align="center" style="background:#f5f0e8;padding:0 20px 36px;">
    <table border="0" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" style="background:#1a2e1a;border-radius:40px;"><a href="https://prepcuisines.co.uk/menu" style="display:inline-block;padding:18px 38px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;color:#f5f0e8;text-decoration:none;">Get 40% off my first box</a></td></tr></table>
  </td></tr>
  <tr><td class="pad" style="background:#e8d5b0;padding:22px 24px;"><table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
    <td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">CHEF-MADE</td><td align="center" width="34%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">HIGH PROTEIN</td><td align="center" width="33%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">SAVE TIME</td>
  </tr></table></td></tr>
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>
</table></td></tr></table></body></html>
`,
  },
  {
    key: 'happy-holidays-customers',
    name: 'Happy holidays (current customers)',
    defaultSubject: 'Happy holidays from prepcuisines, {{first_name}}',
    intendedFor: 'any',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>Happy holidays from prepcuisines</title>
<style>
@media only screen and (max-width:560px){
  .pad{padding-left:18px !important;padding-right:18px !important;}
  .h1{font-size:42px !important;line-height:1.05 !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">Thank you for a brilliant year. We hope you enjoy every minute of the holidays.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">
  <tr><td class="pad" align="center" style="background:#1a2e1a;border-radius:14px 14px 0 0;padding:28px 30px 4px;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="210" style="display:block;width:210px;max-width:100%;height:auto;margin:0 auto 26px;border:0;"/>
    <h1 class="h1" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:54px;line-height:1.04;color:#f5f0e8;">Happy holidays<br/><span style="color:#e8d5b0;font-style:italic;">from our family<br/>to yours.</span></h1>
    <p style="margin:18px auto 26px;max-width:470px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#e8d5b0;">Hey {{first_name}}, thank you for being part of our story this year. We hope you enjoy every minute of the holidays.</p>
  </td></tr>
  <tr><td style="background:#1a2e1a;padding:0 24px;line-height:0;"><img alt="Cooking in the prepcuisines kitchen" src="https://www.prepcuisines.co.uk/cheffing-cooking.jpg" width="552" height="340" style="display:block;width:100%;max-width:552px;height:340px;object-fit:cover;object-position:center 68%;border-radius:14px;border:0;"/></td></tr>
  <tr><td class="pad" align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:28px 34px 36px;">
    <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:21px;line-height:1.5;color:#f5f0e8;font-style:italic;">We&#8217;re a family-run business, and every order means the world to us. Put your feet up, enjoy good food, and have a lovely time with the people you love.</p>
  </td></tr>

  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:26px 30px 40px;">
    <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;color:#1a2e1a;">With love,</p>
    <p style="margin:6px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-style:italic;line-height:1.4;color:#1a2e1a;">Bukr and the prepcuisines team</p>
  </td></tr>
  <tr><td class="pad" style="background:#e8d5b0;padding:22px 24px;"><table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
    <td align="center" width="25%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">CHEF-MADE</td><td align="center" width="25%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">HIGH PROTEIN</td><td align="center" width="25%" style="font-family:Arial,'Geeza Pro',Tahoma,sans-serif;font-size:22px;font-weight:bold;line-height:1;color:#1a2e1a;">&#1581;&#1604;&#1575;&#1604;</td><td align="center" width="25%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">FAMILY-RUN</td>
  </tr></table></td></tr>
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>
</table></td></tr></table></body></html>
`,
  },
  {
    key: 'happy-holidays-boxing-day-teaser-leads',
    name: 'Happy holidays + Boxing Day teaser (leads)',
    defaultSubject: 'Happy holidays, {{first_name}}. Something exciting lands tomorrow',
    intendedFor: 'not_subscribed',
    nameFallback: 'there',
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>Happy holidays from prepcuisines</title>
<style>
@media only screen and (max-width:560px){
  .pad{padding-left:18px !important;padding-right:18px !important;}
  .h1{font-size:42px !important;line-height:1.05 !important;}
}
</style></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<div style="display:none;max-height:0;overflow:hidden;">Thank you for a brilliant year. Something exciting is coming tomorrow for Boxing Day.</div>
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;"><tr><td align="center" style="padding:16px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;">
  <tr><td class="pad" align="center" style="background:#1a2e1a;border-radius:14px 14px 0 0;padding:28px 30px 4px;">
    <img alt="prepcuisines" src="https://www.prepcuisines.co.uk/logo-email.png" width="210" style="display:block;width:210px;max-width:100%;height:auto;margin:0 auto 26px;border:0;"/>
    <h1 class="h1" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:54px;line-height:1.04;color:#f5f0e8;">Happy holidays<br/><span style="color:#e8d5b0;font-style:italic;">from our family<br/>to yours.</span></h1>
    <p style="margin:18px auto 26px;max-width:470px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#e8d5b0;">Hey {{first_name}}, thank you for stopping by this year. We hope you&#8217;re having a lovely Christmas.</p>
  </td></tr>
  <tr><td style="background:#1a2e1a;padding:0 24px;line-height:0;"><img alt="Cooking in the prepcuisines kitchen" src="https://www.prepcuisines.co.uk/cheffing-cooking.jpg" width="552" height="340" style="display:block;width:100%;max-width:552px;height:340px;object-fit:cover;object-position:center 68%;border-radius:14px;border:0;"/></td></tr>
  <tr><td class="pad" align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:28px 34px 36px;">
    <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:21px;line-height:1.5;color:#f5f0e8;font-style:italic;">We&#8217;re prepcuisines, a family-run kitchen in Stoke-on-Trent making chef-cooked, high-protein meals and delivering them fresh across the UK. Enjoy the holidays, and some good food, with the people you love.</p>
  </td></tr>

  <tr><td class="pad" style="background:#f5f0e8;padding:30px 24px 10px;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#e8d5b0;border-radius:16px;"><tr><td class="pad" align="center" style="padding:34px 28px 36px;">
      <span style="display:inline-block;background:#1a2e1a;color:#e8d5b0;border-radius:20px;padding:7px 16px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:.08em;">BOXING DAY, 26 DECEMBER</span>
      <h2 style="margin:18px 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:34px;line-height:1.12;color:#1a2e1a;">Something exciting<br/>lands tomorrow.</h2>
      <p style="margin:14px auto 0;max-width:400px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1a2e1a;">We can&#8217;t say more just yet. Keep an eye on your inbox, you won&#8217;t want to miss it.</p>
    </td></tr></table>
  </td></tr>
  <tr><td class="pad" align="center" style="background:#f5f0e8;padding:26px 30px 40px;">
    <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;color:#1a2e1a;">With love,</p>
    <p style="margin:6px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-style:italic;line-height:1.4;color:#1a2e1a;">Bukr and the prepcuisines team</p>
  </td></tr>
  <tr><td class="pad" style="background:#e8d5b0;padding:22px 24px;"><table border="0" cellpadding="0" cellspacing="0" width="100%"><tr>
    <td align="center" width="25%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">CHEF-MADE</td><td align="center" width="25%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">HIGH PROTEIN</td><td align="center" width="25%" style="font-family:Arial,'Geeza Pro',Tahoma,sans-serif;font-size:22px;font-weight:bold;line-height:1;color:#1a2e1a;">&#1581;&#1604;&#1575;&#1604;</td><td align="center" width="25%" style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.06em;color:#1a2e1a;">FAMILY-RUN</td>
  </tr></table></td></tr>
  <tr><td align="center" style="background:#1a2e1a;border-radius:0 0 14px 14px;padding:24px 30px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:rgba(245,240,232,0.5);">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:rgba(245,240,232,0.5);">Unsubscribe</a>
  </td></tr>
</table></td></tr></table></body></html>
`,
  },
]

// Simple image + subject email for the batched Image Campaign flow - an
// image (clickable through to the menu) with a plain subject, no template
// picker needed. Kept next to the HTML templates since it uses the same
// {{first_name}}/{{unsubscribe_url}} placeholders and rendering helpers.
export function buildImageCampaignHtml(o: { imageUrl: string; firstName?: string | null; unsubscribeUrl: string }) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://prepcuisines.co.uk'
  return renderCampaignHtml(
    `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;padding:20px 10px;">
<tr><td align="center">
<table border="0" cellpadding="0" cellspacing="0" width="560" style="max-width:560px;width:100%;background:#ffffff;">
  <tr><td style="padding:0;"><a href="${siteUrl}/menu" style="display:block;"><img src="{{image_src}}" alt="prepcuisines" width="560" style="display:block;width:100%;height:auto;border:0;"/></a></td></tr>
  <tr><td align="center" style="padding:24px 28px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.7;color:#999999;">
    prepcuisines &middot; 102A Sun Street, Stoke-on-Trent, ST1 4JR<br/>
    <a href="{{unsubscribe_url}}" style="color:#999999;">Unsubscribe</a>
  </td></tr>
</table>
</td></tr>
</table>
</body></html>`.split('{{image_src}}').join(o.imageUrl),
    { firstName: o.firstName, unsubscribeUrl: o.unsubscribeUrl },
    'there'
  )
}

export function getCampaignTemplate(key: string) {
  return CAMPAIGN_TEMPLATES.find((t) => t.key === key) || null
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

function firstNameOf(name?: string | null) {
  const f = (name || '').trim().split(/\s+/)[0] || ''
  return f ? f.charAt(0).toUpperCase() + f.slice(1).toLowerCase() : ''
}

// Subject lines can use {{first_name}} too. With no name, "{{first_name}}, "
// is dropped and the rest starts with a capital letter.
export function renderCampaignSubject(subject: string, firstName?: string | null) {
  const first = firstNameOf(firstName)
  const left = timeLeftText()
  subject = subject
    .split('{{time_left_headline}}').join(left.headline.toLowerCase())
    .split('{{time_left}}').join(left.short || 'today')
  if (first) return subject.split('{{first_name}}').join(first)
  const s = subject.replace(/\{\{first_name\}\},?\s*/g, '').trim()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function renderCampaignHtml(
  html: string,
  vars: { firstName?: string | null; unsubscribeUrl: string },
  nameFallback = 'Me'
) {
  const first = firstNameOf(vars.firstName) || nameFallback
  const left = timeLeftText()
  return html
    .split('{{first_name}}').join(escapeHtml(first))
    .split('{{unsubscribe_url}}').join(vars.unsubscribeUrl)
    .split('{{time_left_headline}}').join(left.headline)
    .split('{{time_left}}').join(left.short || 'today')
}
