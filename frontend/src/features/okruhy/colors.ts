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
