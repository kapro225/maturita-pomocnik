export const GRADIENT_TILES = [
  'bg-[linear-gradient(135deg,#6a4cf5_0%,#a44cf0_55%,#d44df0_100%)]',
  'bg-[linear-gradient(135deg,#d44df0_0%,#ff5577_100%)]',
  'bg-[linear-gradient(135deg,#ff7a3d_0%,#ff5577_60%,#d44df0_100%)]',
  'bg-[linear-gradient(135deg,#ff5577_0%,#ff7a3d_100%)]',
]

export function gradientFor(poradi: number) {
  const index = Math.max(0, poradi - 1) % GRADIENT_TILES.length
  return GRADIENT_TILES[index]
}
