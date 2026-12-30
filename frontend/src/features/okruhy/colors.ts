export const BLOCK_COLORS = [
  'bg-block-lime',
  'bg-block-lilac',
  'bg-block-mint',
  'bg-block-cream',
  'bg-block-pink',
  'bg-block-coral',
]

export function blockColorFor(poradi: number) {
  const index = Math.max(0, poradi - 1) % BLOCK_COLORS.length
  return BLOCK_COLORS[index]
}


/** Barva počtu problémových otázek: 1-4 žlutě, 5 a víc červeně. */
export function problemStatColor(count: number) {
  if (count >= 5) return 'text-red-600 dark:text-red-400'
  if (count > 0) return 'text-yellow-600 dark:text-yellow-400'
  return ''
}
