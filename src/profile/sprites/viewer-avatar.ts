/**
 * Viewer avatars, built from interchangeable 16 x 16 parts: head shape, face, hat or hair, plus a
 * head color and a hat color. 4 x 4 x 4 parts x 8 x 7 colors = 7168 combinations.
 *
 * Parts follow a color contract (see art/viewer-parts.ts): heads are filled with `paper`, hats
 * with `secondary`. The composer swaps those for the chosen colors, so replacement PNGs for the
 * parts must use the same two placeholder colors.
 */
import type { ColorName } from '../palettes.ts'
import { createRng, hashSeed } from '../rng.ts'
import { blit, emptyGrid, recolor, type PixelGrid } from './grid.ts'

export const AVATAR_SIZE = 16
export const HEAD_COUNT = 4
export const FACE_COUNT = 4
export const HAT_COUNT = 4

export const HEAD_COLORS: readonly ColorName[] = ['paper', 'cake', 'frosting', 'plate', 'accent', 'success', 'primary', 'secondary']
export const HAT_COLORS: readonly ColorName[] = ['danger', 'secondary', 'primary', 'success', 'accent', 'cake-shade', 'outline', 'muted']

export interface AvatarParts {
  head: number
  face: number
  hat: number
  headColor: ColorName
  hatColor: ColorName
}

/** The same seed always gives the same viewer. */
export function avatarParts(seed: number | string): AvatarParts {
  const rng = createRng(hashSeed(seed) ^ 0x5eed)
  const head = rng.int(0, HEAD_COUNT - 1)
  const face = rng.int(0, FACE_COUNT - 1)
  const hat = rng.int(0, HAT_COUNT - 1)
  const headColor = rng.pick(HEAD_COLORS)
  const hatColor = rng.pick(HAT_COLORS.filter((c) => c !== headColor))
  return { head, face, hat, headColor, hatColor }
}

/** Composes an avatar. `sprite` looks parts up by manifest id, so PNG replacements apply. */
export function composeAvatar(parts: AvatarParts, sprite: (id: string) => PixelGrid): PixelGrid {
  const out = emptyGrid(AVATAR_SIZE, AVATAR_SIZE)
  blit(out, recolor(sprite(`viewer-head-${parts.head + 1}`), { paper: parts.headColor }), 0, 0)
  blit(out, sprite(`viewer-face-${parts.face + 1}`), 0, 0)
  blit(out, recolor(sprite(`viewer-hat-${parts.hat + 1}`), { secondary: parts.hatColor }), 0, 0)
  return out
}
