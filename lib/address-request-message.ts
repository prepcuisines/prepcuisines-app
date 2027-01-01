type Order = {
  order_number?: number | string | null
  delivery_day?: string | null
  ship_house_number?: string | null
  ship_street?: string | null
  ship_postcode?: string | null
  menu_windows?: { week_start_date?: string | null } | null
}

// "Wednesday 6 January", or just the day if the date on file is for another day.
function deliveryText(o: Order): string | null {
  const day = (o.delivery_day || '').trim()
  const raw = o.menu_windows?.week_start_date
  const date = raw ? new Date(raw) : null
  if (!date || isNaN(date.getTime())) return day || null
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Europe/London' })
  if (day && weekday.toLowerCase() !== day.toLowerCase()) return day
  const rest = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'Europe/London' })
  return `${weekday} ${rest}`
}

/** Ready-to-send message asking a customer for the address details we're missing. */
export function addressRequestMessage(o: Order, customerName?: string | null): string {
  const first = (customerName || '').trim().split(/\s+/)[0]
  const name = first && first.toLowerCase() !== 'guest' ? first[0].toUpperCase() + first.slice(1) : 'there'
  const line = [o.ship_house_number, o.ship_street].map((v) => (v || '').trim()).filter(Boolean).join(' ')
  const postcode = (o.ship_postcode || '').trim()
  const ref = o.order_number ? ` #PC-${o.order_number}` : ''
  const when = deliveryText(o)

  const missing = !postcode
    ? line
      ? 'the postcode is missing from your delivery address'
      : 'your delivery address is missing'
    : line
      ? "the postcode on your delivery address doesn't look right"
      : 'the house number and street are missing from your delivery address'
  const have = [line, postcode].filter(Boolean).join(', ')

  return [
    `Hi ${name},`,
    `Thank you for your order${ref}${when ? `, due for delivery on ${when}` : ''}.`,
    `We've noticed that ${missing}.`,
    ...(have ? [`The address we have is: ${have}`] : []),
    'Could you please reply with your full address, including your postcode, as soon as you can? We\'ll then update it on our system.',
    'Kind regards,\nBukr\nprepcuisines',
  ].join('\n\n')
}
