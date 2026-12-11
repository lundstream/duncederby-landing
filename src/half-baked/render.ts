/**
 * The cake renderer. Pure functions from a cake mask to pixel grids, so they work in the browser,
 * at build time and in tests.
 *
 * What you see is what is scored:
 * - Every cake pixel is drawn in a cake color (crust, sponge or a decoration on top) and no other
 *   pixel is. The visible silhouette is exactly the scored set (tested).
 * - The edge of the set is crust (`cake-shade`), which has at least 3:1 contrast against the
 *   plate in every palette, so the boundary is unmistakable.
 * - The shadow lies outside the cake, offset down and right, as a checkerboard dither of
 *   `outline` on the plate only. It reads as a shadow and is never counted.
 */
import type { ColorName } from '../profile/palettes.ts'
import { colorIndex, emptyGrid, TRANSPARENT, type PixelGrid } from '../profile/sprites/grid.ts'
import type { Cake } from './cake.ts'

export interface Mask {
  width: number
  height: number
  data: Uint8Array
  /** Column of this mask's left edge inside the whole cake (0 for the whole cake). */
  offsetX: number
}

export const CAKE_COLORS: readonly ColorName[] = ['cake', 'cake-shade', 'frosting']

export function wholeMask(cake: Cake): Mask {
  return { width: cake.width, height: cake.height, data: cake.mask, offsetX: 0 }
}

/** The two pieces of a cut at column boundary `cut`. Either may be empty (width 0). */
export function pieceMasks(cake: Cake, cut: number): { left: Mask; right: Mask } {
  const c = Math.max(0, Math.min(cake.width, cut))
  const slice = (x0: number, x1: number): Mask => {
    const w = x1 - x0
    const data = new Uint8Array(w * cake.height)
    for (let y = 0; y < cake.height; y++) for (let x = 0; x < w; x++) data[y * w + x] = cake.mask[y * cake.width + x0 + x] as number
    return { width: w, height: cake.height, data, offsetX: x0 }
  }
  return { left: slice(0, c), right: slice(c, cake.width) }
}

const at = (m: Mask, x: number, y: number): boolean => x >= 0 && y >= 0 && x < m.width && y < m.height && m.data[y * m.width + x] === 1

/**
 * Draws a cake (or a piece) top-down: crust on the edge, sponge inside, frosting dollops on a
 * staggered lattice that is anchored to the whole cake, so a piece keeps the dollops it had.
 */
export function cakeGrid(m: Mask, decorationSeed: number): PixelGrid {
  const g = emptyGrid(Math.max(1, m.width), m.height)
  if (m.width === 0) return g
  const sponge = colorIndex('cake')
  const crust = colorIndex('cake-shade')
  const frosting = colorIndex('frosting')
  const ox = decorationSeed % 10
  const oy = (decorationSeed >>> 4) % 8
  for (let y = 0; y < m.height; y++) {
    for (let x = 0; x < m.width; x++) {
      if (!at(m, x, y)) continue
      const edge = !at(m, x - 1, y) || !at(m, x + 1, y) || !at(m, x, y - 1) || !at(m, x, y + 1)
      g.data[y * m.width + x] = edge ? crust : sponge
    }
  }
  // 2 x 2 dollops, only where the dollop and a one-pixel ring around it are inside the mask.
  for (let ly = oy; ly < m.height; ly += 8) {
    const row = Math.floor((ly - oy) / 8)
    const shift = row % 2 === 0 ? 0 : 5
    for (let cx = ox + shift - 20; cx < m.offsetX + m.width; cx += 10) {
      const x = cx - m.offsetX
      if (x < 0) continue
      let fits = true
      for (let dy = -2; dy <= 3 && fits; dy++) for (let dx = -2; dx <= 3 && fits; dx++) if (!at(m, x + dx, ly + dy)) fits = false
      if (!fits) continue
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) g.data[(ly + dy) * m.width + x + dx] = frosting
    }
  }
  return g
}

/** One piece of a cut cake, ready to draw. */
export interface Piece {
  /** The piece's pixels, trimmed to the rows it covers, so its lowest row rests on a pan. */
  grid: PixelGrid
  /** Top-left of the grid relative to the whole cake's top-left. */
  dx: number
  dy: number
}

/** Both pieces of a cut at column boundary `cut`; null for a side the cut leaves empty. */
export function cutPieces(cake: Cake, cut: number, decorationSeed: number): { left: Piece | null; right: Piece | null } {
  const { left, right } = pieceMasks(cake, cut)
  return { left: trimmedPiece(left, decorationSeed), right: trimmedPiece(right, decorationSeed) }
}

function trimmedPiece(m: Mask, decorationSeed: number): Piece | null {
  if (m.width === 0) return null
  let top = m.height
  let bottom = -1
  for (let y = 0; y < m.height; y++) {
    for (let x = 0; x < m.width; x++) {
      if (!at(m, x, y)) continue
      top = Math.min(top, y)
      bottom = y
      break
    }
  }
  if (bottom < 0) return null
  const full = cakeGrid(m, decorationSeed)
  const grid = emptyGrid(m.width, bottom - top + 1)
  grid.data.set(full.data.subarray(top * m.width, (bottom + 1) * m.width))
  return { grid, dx: m.offsetX, dy: top }
}

/** The oval plate under a cake: rim in `outline`, `plate` fill, an inner ring in `muted`. */
export function plateGrid(cake: Cake): { grid: PixelGrid; offsetX: number; offsetY: number } {
  // Smallest oval with the cake's aspect ratio that contains every cake pixel, plus a margin.
  const a0 = cake.width / 2
  const b0 = cake.height / 2
  let s = 0
  for (let y = 0; y < cake.height; y++) {
    for (let x = 0; x < cake.width; x++) {
      if (!cake.mask[y * cake.width + x]) continue
      for (const [px, py] of [
        [x, y],
        [x + 1, y],
        [x, y + 1],
        [x + 1, y + 1],
      ] as const) {
        const v = ((px - a0) / a0) ** 2 + ((py - b0) / b0) ** 2
        if (v > s) s = v
      }
    }
  }
  const scale = Math.sqrt(s)
  const a = Math.ceil(a0 * scale) + 6
  const b = Math.ceil(b0 * scale) + 6
  const w = a * 2
  const h = b * 2
  const g = emptyGrid(w, h)
  const rim = colorIndex('outline')
  const fill = colorIndex('plate')
  const ring = colorIndex('muted')
  const inOval = (x: number, y: number, shrink: number): boolean => {
    const dx = (x + 0.5 - a) / (a - shrink)
    const dy = (y + 0.5 - b) / (b - shrink)
    return dx * dx + dy * dy <= 1
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inOval(x, y, 0)) continue
      if (!inOval(x, y, 1)) g.data[y * w + x] = rim
      else if (inOval(x, y, 4) && !inOval(x, y, 5)) g.data[y * w + x] = ring
      else g.data[y * w + x] = fill
    }
  }
  // Plate offset relative to the cake's top-left corner.
  return { grid: g, offsetX: Math.round(a0 - a), offsetY: Math.round(b0 - b) }
}

/**
 * The cake's shadow on the plate: plate pixels (not cake) whose up-left neighbor at (-2, -2) is
 * cake, in a checkerboard of `outline`. Returned as a grid the size of the plate.
 */
export function shadowGrid(cake: Cake, plate: { grid: PixelGrid; offsetX: number; offsetY: number }): PixelGrid {
  const p = plate.grid
  const g = emptyGrid(p.width, p.height)
  const dark = colorIndex('outline')
  const plateFill = colorIndex('plate')
  const ring = colorIndex('muted')
  for (let y = 0; y < p.height; y++) {
    for (let x = 0; x < p.width; x++) {
      const v = p.data[y * p.width + x]
      if (v !== plateFill && v !== ring) continue
      if ((x + y) % 2 !== 0) continue
      const cx = x + plate.offsetX
      const cy = y + plate.offsetY
      const isCake = (xx: number, yy: number): boolean => xx >= 0 && yy >= 0 && xx < cake.width && yy < cake.height && cake.mask[yy * cake.width + xx] === 1
      if (!isCake(cx, cy) && isCake(cx - 2, cy - 2)) g.data[y * p.width + x] = dark
    }
  }
  return g
}

/** Number of pixels drawn in a cake color in a grid (used to prove silhouette = scored area). */
export function cakeColoredPixels(g: PixelGrid): number {
  const cake = new Set(CAKE_COLORS.map(colorIndex))
  let n = 0
  for (const v of g.data) if (v !== TRANSPARENT && cake.has(v)) n++
  return n
}
