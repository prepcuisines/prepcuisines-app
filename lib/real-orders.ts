// Rows in customer_window_orders that are not a sale: weeks the customer skipped,
// charges that never went through (on_hold / reserved), free replacements and
// orders imported from the old site. Leave these, and anything cancelled, out of
// spend, order counts and best sellers:
//   .not('status', 'in', NOT_A_SALE).not('cancelled', 'is', true)
export const NOT_A_SALE = '(skipped,on_hold,reserved,redo,imported)'
