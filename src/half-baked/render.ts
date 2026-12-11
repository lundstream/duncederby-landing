/**
 * The cake renderer. Pure functions from a cake to pixel grids, so they work in the browser, at
 * build time and in tests.
 *
 * One look for every cake (docs/graphic-profile.md, "Drawing the cake"): a cream cake.
 * - Before the cut the cake is seen straight from above, top surface only. Every cake pixel is
 *   drawn and no other pixel is: the edge is crust (`cake-shade`, at least 3:1 against the plate),
 *   cream rosettes are piped all the way round just inside it, the middle of the top has a second,
 *   lighter tone so the cream looks thick, and a few berries sit on it. The berries are placed from
 *   the seed, away from the true half line and never mirrored about it, so no decoration shows
 *   where the middle is.
 * - After the cut each piece is a copy of its part of the whole cake, so the decorations stay where
 *   they were, with its cut face drawn inside its own pixels: crust, two sponge layers with a band
 *   of jam and cream between them, the cream on top and the fold where the face meets the top. A
 *   piece's silhouette is its scored set.
 * - Decoration only recolors cake pixels; the scored set (cake.mask) is never read from a drawing.
 * - No shadow: the crust edge on the plain plate is the silhouette, and nothing dark lies next to
 *   it that could be read as part of the cake.
 * Every placement uses integer arithmetic and the seeded RNG: the same seed gives the same cake.
 */
import type { ColorName } from '../profile/palettes.ts'
import { createRng } from '../profile/rng.ts'
import { colorIndex, emptyGrid, gridFromRows, TRANSPARENT, type PixelGrid } from '../profile/sprites/grid.ts'
import { bestCut, type Cake } from './cake.ts'

export interface Mask {
  width: number
  height: number
  data: Uint8Array
  /** Column of this mask's left edge inside the whole cake (0 for the whole cake). */
  offsetX: number
}

/** Every color a cake pixel can have. The plate uses none of them. */
export const CAKE_COLORS: readonly ColorName[] = ['cake-shade', 'icing', 'cream-light', 'cream-shade', 'cake', 'danger', 'success', 'frosting']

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

/** A pixel of the mask with a 4-neighbor outside it: the crust. */
const isEdge = (m: Mask, x: number, y: number): boolean => !at(m, x - 1, y) || !at(m, x + 1, y) || !at(m, x, y - 1) || !at(m, x, y + 1)

/**
 * Chebyshev distance from every mask pixel to the nearest pixel outside it: 1 for a pixel that
 * touches the outside (also diagonally), 2 for the next ring inwards, and so on. 0 outside.
 */
export function insetDistance(m: Mask): Uint8Array {
  const { width: w, height: h } = m
  const d = new Uint8Array(w * h)
  let frontier: number[] = []
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!at(m, x, y)) continue
      let touches = false
      for (let dy = -1; dy <= 1 && !touches; dy++) for (let dx = -1; dx <= 1 && !touches; dx++) if (!at(m, x + dx, y + dy)) touches = true
      if (touches) {
        d[y * w + x] = 1
        frontier.push(y * w + x)
      }
    }
  }
  for (let level = 2; frontier.length; level++) {
    const next: number[] = []
    for (const i of frontier) {
      const x = i % w
      const y = (i - x) / w
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx
          const yy = y + dy
          if (!at(m, xx, yy) || d[yy * w + xx]) continue
          d[yy * w + xx] = Math.min(255, level)
          next.push(yy * w + xx)
        }
      }
    }
    frontier = next
  }
  return d
}

/* ---------- Decorations ---------- */

const DECOR_LEGEND = { q: 'icing', w: 'cream-light', s: 'cream-shade' } as const

/** A piped cream rosette, lit from the top left: a highlight (`w`) and a shaded side (`s`). */
export const ROSETTE = gridFromRows(['.wwq..', 'wwqqqq', 'wqqsqs', 'qqsqqs', 'qqqqss', '..sss.'], DECOR_LEGEND, 'rosette')
/** One berry seen from above: two leaves, the red berry with a highlight, its shaded side in crust. */
export const BERRY = gridFromRows(['.gg..', 'grrg.', 'rwrrr', 'rrrrC', '.rrC.', '..C..'], { ...DECOR_LEGEND, w: 'frosting' }, 'berry')

/** Rules that place the decorations (in virtual pixels). */
export const DECOR = {
  /** Icing pixels between the crust and a rosette. */
  rosetteGap: 1,
  /** Target distance between the centers of neighboring rosettes, measured along the ring. */
  rosetteSpacing: 7,
  /** Rows and columns of icing between the rosettes and the lighter middle of the top. */
  softInset: 1,
  /** How far the lit middle is moved towards the top left (the light comes from there). */
  softShift: 3,
  /** How many berries a cake gets, at least and at most. */
  berries: { min: 3, max: 5 },
  /** Icing kept between a berry and a rosette, and between two berries. */
  berryClearance: 1,
  /** No berry pixel comes closer than this to the true half line (the best cut). */
  halfLineClearance: 8,
  /**
   * Berries on either side of the half line are never mirror images: two berries on opposite sides
   * differ in their distance to the line by at least this much (or stand well apart in height),
   * and the gap they leave around the line is off-center by at least this much.
   */
  mirrorTolerance: 4,
} as const

interface Placement {
  x: number
  y: number
}

export interface Decorations {
  /** Top-left corners of the rosettes, in cake pixels, in order round the rim. */
  rosettes: Placement[]
  /** Top-left corners of the berries. */
  berries: Placement[]
  /** The true half line: the column boundary of the best cut. Berries keep away from it. */
  halfLine: number
}

/** The inset level of the ring the rosette centers follow (crust 1, then the gap, then the rosette). */
const ROSETTE_RING = 1 + DECOR.rosetteGap + Math.floor(ROSETTE.width / 2) + 1
/** The first inset level fully inside the rosettes: the middle of the top starts here. */
export const TOP_INSET = ROSETTE_RING + Math.floor(ROSETTE.width / 2) + 1

/**
 * Rosettes all the way round, evenly spaced, along the traced ring: the outline of the part of
 * the cake at least ROSETTE_RING pixels inside the edge, followed pixel by pixel (Moore neighbor
 * tracing), so concave sides are walked in order. Each closed outline is measured in sixteenths of
 * a pixel, divided into a whole number of equal stretches near the target spacing, and a rosette
 * goes on the outline pixel at the start of each stretch, counted from a seeded offset. Integer
 * arithmetic only.
 */
function placeRosettes(cake: Cake, dist: Uint8Array, start: number): Placement[] {
  const r = Math.floor(ROSETTE.width / 2)
  const out: Placement[] = []
  for (const loop of traceLevel(cake, dist, ROSETTE_RING)) {
    const m = loop.length
    if (m < 3) continue
    const len16 = (a: Placement, b: Placement): number => (a.x !== b.x && a.y !== b.y ? 23 : 16) * Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))
    const along: number[] = [0]
    for (let i = 1; i < m; i++) along.push((along[i - 1] as number) + len16(loop[i - 1] as Placement, loop[i] as Placement))
    const total = (along[m - 1] as number) + len16(loop[m - 1] as Placement, loop[0] as Placement)
    const count = Math.max(3, Math.round(total / (16 * DECOR.rosetteSpacing)))
    const shift = start % Math.max(1, Math.floor(total / count))
    let i = 0
    for (let k = 0; k < count; k++) {
      const mark = Math.floor((k * total) / count) + shift
      while (i < m - 1 && (along[i + 1] as number) <= mark) i++
      const p = loop[i] as Placement
      out.push({ x: p.x - r, y: p.y - r })
    }
  }
  return out
}

/** The 8 neighbor offsets, clockwise on screen, starting west. */
const AROUND: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
]

/**
 * The outlines of the set {inset >= level}, one closed loop of pixels per 8-connected part,
 * clockwise from its top-left pixel (Moore neighbor tracing, stopped when the start is re-entered
 * from the same side).
 */
export function traceLevel(cake: Cake, dist: Uint8Array, level: number): Placement[][] {
  const w = cake.width
  const h = cake.height
  const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && (dist[y * w + x] as number) >= level
  const seen = new Uint8Array(w * h)
  const loops: Placement[][] = []
  for (let sy = 0; sy < h; sy++) {
    for (let sx = 0; sx < w; sx++) {
      if (!inside(sx, sy) || seen[sy * w + sx]) continue
      // Mark the whole part, so each part is traced once.
      const stack = [sy * w + sx]
      seen[sy * w + sx] = 1
      while (stack.length) {
        const p = stack.pop() as number
        const px = p % w
        const py = (p - px) / w
        for (const [dx, dy] of AROUND) {
          const nx = px + dx
          const ny = py + dy
          if (inside(nx, ny) && !seen[ny * w + nx]) {
            seen[ny * w + nx] = 1
            stack.push(ny * w + nx)
          }
        }
      }
      // Trace its outline. (sx, sy) is its top-left pixel, so its west neighbor is outside.
      const loop: Placement[] = [{ x: sx, y: sy }]
      let cx = sx
      let cy = sy
      let back = 0
      const startBack = 0
      for (let steps = 0; steps < 4 * w * h; steps++) {
        let found = -1
        for (let k = 1; k <= 8; k++) {
          const d = (back + k) % 8
          const [dx, dy] = AROUND[d] as readonly [number, number]
          if (inside(cx + dx, cy + dy)) {
            found = d
            break
          }
        }
        if (found < 0) break // a single pixel
        const [dx, dy] = AROUND[found] as readonly [number, number]
        const [bx, by] = AROUND[(found + 7) % 8] as readonly [number, number]
        // The last outside pixel looked at, seen from the new pixel, is where the next search starts.
        const nx = cx + dx
        const ny = cy + dy
        const rel = [cx + bx - nx, cy + by - ny]
        back = AROUND.findIndex(([ax, ay]) => ax === rel[0] && ay === rel[1])
        cx = nx
        cy = ny
        if (cx === sx && cy === sy && back === startBack) break
        if (cx === sx && cy === sy) continue
        loop.push({ x: cx, y: cy })
      }
      loops.push(loop)
    }
  }
  return loops
}


/** Where the rosettes and the berries go on a cake. Deterministic for the cake's seed. */
export function placeDecorations(cake: Cake, dist: Uint8Array = insetDistance(wholeMask(cake))): Decorations {
  const w = cake.width
  const h = cake.height
  const rng = createRng((cake.seed ^ 0x5eed_ca4e) >>> 0)

  const rosettes = placeRosettes(cake, dist, rng.int(0, 1 << 16))
  const halfLine = bestCut(cake).cut

  // Berries: the whole berry on the middle of the top, a pixel of icing clear of the rosettes and
  // of each other, and every pixel at least `halfLineClearance` from the half line.
  const bw = BERRY.width
  const bh = BERRY.height
  const minInset = TOP_INSET + DECOR.berryClearance
  const fits = (bx: number, by: number): boolean => {
    if (bx + bw > halfLine - DECOR.halfLineClearance && bx < halfLine + DECOR.halfLineClearance) return false
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        if (BERRY.data[y * bw + x] === TRANSPARENT) continue
        const px = bx + x
        const py = by + y
        if (px < 0 || py < 0 || px >= w || py >= h || (dist[py * w + px] as number) < minInset) return false
      }
    }
    return true
  }
  const candidates: Placement[] = []
  for (let y = 0; y + bh <= h; y++) for (let x = 0; x + bw <= w; x++) if (fits(x, y)) candidates.push({ x, y })

  /** Signed distance from the half line to a berry's center column, in half pixels. */
  const offset = (b: Placement): number => 2 * b.x + bw - 2 * halfLine
  const clear = DECOR.berryClearance
  const apart = (a: Placement, b: Placement): boolean => a.x + bw + clear <= b.x || b.x + bw + clear <= a.x || a.y + bh + clear <= b.y || b.y + bh + clear <= a.y
  const mirrored = (a: Placement, b: Placement): boolean =>
    Math.sign(offset(a)) !== Math.sign(offset(b)) && Math.abs(Math.abs(offset(a)) - Math.abs(offset(b))) < 2 * DECOR.mirrorTolerance && Math.abs(a.y - b.y) < bh + DECOR.mirrorTolerance
  /** The gap the berries leave around the half line is off-center (or they are all on one side). */
  const gapOffCenter = (set: readonly Placement[]): boolean => {
    const left = set.filter((b) => offset(b) < 0).map((b) => -offset(b))
    const right = set.filter((b) => offset(b) > 0).map((b) => offset(b))
    if (!left.length || !right.length) return true
    return Math.abs(Math.min(...left) - Math.min(...right)) >= 2 * DECOR.mirrorTolerance
  }

  const want = rng.int(DECOR.berries.min, DECOR.berries.max)
  const berries: Placement[] = []
  for (let tries = 0; tries < 400 && berries.length < want && candidates.length; tries++) {
    const c = candidates[rng.int(0, candidates.length - 1)] as Placement
    if (!berries.every((b) => apart(b, c) && !mirrored(b, c))) continue
    if (!gapOffCenter([...berries, c])) continue
    berries.push(c)
  }
  return { rosettes, berries, halfLine }
}

function stamp(g: PixelGrid, art: PixelGrid, x0: number, y0: number, offsetX: number): void {
  for (let y = 0; y < art.height; y++) {
    for (let x = 0; x < art.width; x++) {
      const v = art.data[y * art.width + x] as number
      const gx = x0 + x - offsetX
      const gy = y0 + y
      if (v === TRANSPARENT || gx < 0 || gy < 0 || gx >= g.width || gy >= g.height) continue
      if (g.data[gy * g.width + gx] === TRANSPARENT) continue
      g.data[gy * g.width + gx] = v
    }
  }
}

/** The whole cake, straight from above: crust, the cream top in two tones, the rosettes and the berries. */
export function cakeGrid(cake: Cake): PixelGrid {
  const m = wholeMask(cake)
  const g = emptyGrid(m.width, m.height)
  const icing = colorIndex('icing')
  const soft = colorIndex('cream-light')
  const crust = colorIndex('cake-shade')
  const dist = insetDistance(m)
  // The second tone: the light catches the thick cream on the middle of the top. The lit area is
  // the middle shrunk and moved towards the top left, so a soft crescent of plain cream stays
  // along its lower right. It follows the outline (inset distance), never the half line.
  const softFrom = TOP_INSET + DECOR.softInset
  const lit = (x: number, y: number): boolean => {
    const sx = x + DECOR.softShift
    const sy = y + DECOR.softShift
    return at(m, sx, sy) && (dist[sy * m.width + sx] as number) >= softFrom + DECOR.softShift
  }
  for (let y = 0; y < m.height; y++) {
    for (let x = 0; x < m.width; x++) {
      if (!at(m, x, y)) continue
      const i = y * m.width + x
      g.data[i] = isEdge(m, x, y) ? crust : (dist[i] as number) >= softFrom && lit(x, y) ? soft : icing
    }
  }
  const decor = placeDecorations(cake, dist)
  for (const r of decor.rosettes) stamp(g, ROSETTE, r.x, r.y, 0)
  for (const b of decor.berries) stamp(g, BERRY, b.x, b.y, 0)
  return g
}

/* ---------- Pieces and cut faces ---------- */

/**
 * The cut face, from the cut inwards: the crust of the cut, a sponge layer, a band of jam and
 * cream, the second sponge layer, the cream on top, and the fold where the face meets the top.
 * Drawn inside the piece, so its silhouette does not change.
 */
export const CUT_FACE: readonly ColorName[] = ['cake-shade', 'cake', 'cake', 'danger', 'icing', 'cake', 'cake', 'icing', 'icing', 'cream-shade']

/** One piece of a cut cake, ready to draw. */
export interface Piece {
  /** The piece's pixels, trimmed to the rows it covers, so its lowest row rests on a pan. */
  grid: PixelGrid
  /** Top-left of the grid relative to the whole cake's top-left. */
  dx: number
  dy: number
}

/** Both pieces of a cut at column boundary `cut`; null for a side the cut leaves empty. */
export function cutPieces(cake: Cake, cut: number, whole: PixelGrid = cakeGrid(cake)): { left: Piece | null; right: Piece | null } {
  const { left, right } = pieceMasks(cake, cut)
  return { left: piece(cake, whole, left, 'left'), right: piece(cake, whole, right, 'right') }
}

function piece(cake: Cake, whole: PixelGrid, m: Mask, side: 'left' | 'right'): Piece | null {
  if (m.width === 0) return null
  const g = emptyGrid(m.width, m.height)
  const crust = colorIndex('cake-shade')
  let top = m.height
  let bottom = -1
  for (let y = 0; y < m.height; y++) {
    for (let x = 0; x < m.width; x++) {
      if (!at(m, x, y)) continue
      top = Math.min(top, y)
      bottom = y
      // The piece keeps the whole cake's pixels; its own outline (now including the cut) is crust.
      g.data[y * m.width + x] = isEdge(m, x, y) ? crust : (whole.data[y * cake.width + m.offsetX + x] as number)
    }
  }
  if (bottom < 0) return null
  // The face: rows where the cut separated pixels on both sides.
  const cutX = side === 'left' ? m.width - 1 : 0
  const step = side === 'left' ? -1 : 1
  const wholeCut = side === 'left' ? m.offsetX + m.width : m.offsetX
  const face = CUT_FACE.map((c) => colorIndex(c))
  for (let y = 0; y < m.height; y++) {
    const severed = wholeCut > 0 && wholeCut < cake.width && cake.mask[y * cake.width + wholeCut - 1] === 1 && cake.mask[y * cake.width + wholeCut] === 1
    if (!severed) continue
    for (let k = 1; k < face.length; k++) {
      const x = cutX + step * k
      if (!at(m, x, y) || isEdge(m, x, y)) continue
      g.data[y * m.width + x] = face[k] as number
    }
  }
  const grid = emptyGrid(m.width, bottom - top + 1)
  grid.data.set(g.data.subarray(top * m.width, (bottom + 1) * m.width))
  return { grid, dx: m.offsetX, dy: top }
}

/* ---------- Plate ---------- */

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


/** Number of pixels drawn in a cake color in a grid (used to prove silhouette = scored area). */
export function cakeColoredPixels(g: PixelGrid): number {
  const cake = new Set(CAKE_COLORS.map(colorIndex))
  let n = 0
  for (const v of g.data) if (v !== TRANSPARENT && cake.has(v)) n++
  return n
}
