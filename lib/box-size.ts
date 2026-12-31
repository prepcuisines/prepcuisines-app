// Nationwide box sizes (updated 31 Dec 2026). Count = meals + breakfasts +
// desserts (the Delivery line is never counted).
//   extra small: up to 4      small: 5-6      medium: 7-8 (10x10)
//   large: 9-16               extra large: 17+ (fits about 20-21, more if
//   the order has desserts)
export type BoxSize = 'extra_small' | 'small' | 'medium' | 'large' | 'extra_large'

export const BOX_SIZES: { key: BoxSize; label: string; range: string }[] = [
  { key: 'extra_small', label: 'Extra small', range: '≤4' },
  { key: 'small', label: 'Small', range: '5–6' },
  { key: 'medium', label: 'Medium', range: '7–8' },
  { key: 'large', label: 'Large', range: '9–16' },
  { key: 'extra_large', label: 'Extra large', range: '17+' },
]

export function boxSizeForItemCount(count: number): BoxSize {
  if (count <= 4) return 'extra_small'
  if (count <= 6) return 'small'
  if (count <= 8) return 'medium'
  if (count <= 16) return 'large'
  return 'extra_large'
}

export const boxLabel = (k: BoxSize) => BOX_SIZES.find((b) => b.key === k)!.label.toLowerCase()
