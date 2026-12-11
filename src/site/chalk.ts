/**
 * The used chalkboard around the landing page's content (not part of the graphic profile): chalk
 * doodles for the side margins and the gaps between sections, and the chalk ledge along the
 * bottom. Pure functions from a size and a seed to pixel grids, so they are tested in Node.
 *
 * - Everything is drawn in the board's quiet tones: chalk lines in `muted` (chalk dust), wiped and
 *   smudged areas in `surface` (the lighter board green). No readable text, no digits.
 * - Drawings are strokes rasterized pixel by pixel (Bresenham), never rotated or scaled sprites.
 * - The margin is cut into slots down the page; each slot draws its own doodle from its own seed
 *   (the side and the slot's index), so nothing repeats as a tile, the two sides are not mirror
 *   images, and a page that grows only adds slots at the bottom: what is drawn above never moves.
 * The ledge is drawn for a width: a strip with an eraser and a few sticks of chalk on it.
 */
import type { ColorName } from '../profile/palettes.ts'
import { createRng, type Rng } from '../profile/rng.ts'
import { colorIndex, emptyGrid, TRANSPARENT, type PixelGrid } from '../profile/sprites/grid.ts'

export const DOODLE_KINDS = ['scribble', 'arrow', 'cutline', 'cake', 'circle', 'scale', 'parcel', 'smudge', 'wipe'] as const
export type DoodleKind = (typeof DOODLE_KINDS)[number]

/** The only colors a doodle uses: chalk dust for lines, the lighter board green for wiped areas. */
export const CHALK_COLORS: readonly ColorName[] = ['muted', 'surface']

type P = [number, number]

/* ---------- Strokes ---------- */

class Canvas {
  constructor(
    readonly grid: PixelGrid,
    private readonly box: { x: number; y: number; w: number; h: number },
  ) {}

  /** One pixel, clipped to the doodle's box (a doodle never draws outside its slot). */
  dot(x: number, y: number, color: ColorName): void {
    const px = Math.round(x)
    const py = Math.round(y)
    const b = this.box
    if (px < b.x || py < b.y || px >= b.x + b.w || py >= b.y + b.h) return
    if (px < 0 || py < 0 || px >= this.grid.width || py >= this.grid.height) return
    this.grid.data[py * this.grid.width + px] = colorIndex(color)
  }

  /** A 1 px chalk line (Bresenham), optionally dashed: `dash` pixels on, `gap` off. */
  line(a: P, b: P, color: ColorName = 'muted', dash = 0, gap = 0): void {
    let x0 = Math.round(a[0])
    let y0 = Math.round(a[1])
    const x1 = Math.round(b[0])
    const y1 = Math.round(b[1])
    const dx = Math.abs(x1 - x0)
    const dy = -Math.abs(y1 - y0)
    const sx = x0 < x1 ? 1 : -1
    const sy = y0 < y1 ? 1 : -1
    let err = dx + dy
    for (let i = 0; ; i++) {
      if (!dash || i % (dash + gap) < dash) this.dot(x0, y0, color)
      if (x0 === x1 && y0 === y1) break
      const e2 = 2 * err
      if (e2 >= dy) {
        err += dy
        x0 += sx
      }
      if (e2 <= dx) {
        err += dx
        y0 += sy
      }
    }
  }

  path(points: readonly P[], color: ColorName = 'muted', closed = false): void {
    for (let i = 1; i < points.length; i++) this.line(points[i - 1] as P, points[i] as P, color)
    if (closed && points.length > 2) this.line(points[points.length - 1] as P, points[0] as P, color)
  }

  /** A filled polygon (even-odd scanline at pixel centers). */
  fill(points: readonly P[], color: ColorName): void {
    const ys = points.map((p) => p[1])
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const cy = y + 0.5
      const xs: number[] = []
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i] as P
        const [xj, yj] = points[j] as P
        if (yi > cy !== yj > cy) xs.push(xi + ((cy - yi) * (xj - xi)) / (yj - yi))
      }
      xs.sort((a, b) => a - b)
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil((xs[k] as number) - 0.5); x <= Math.floor((xs[k + 1] as number) - 0.5); x++) this.dot(x, y, color)
    }
  }
}

/** A closed wobbly loop around (cx, cy): the base of lopsided cakes, crooked circles and smudges. */
function wobble(rng: Rng, cx: number, cy: number, rx: number, ry: number, points: number, jitter: number): P[] {
  const out: P[] = []
  const phase = rng.next() * Math.PI * 2
  for (let i = 0; i < points; i++) {
    const t = phase + (i / points) * Math.PI * 2
    const k = 1 + (rng.next() - 0.5) * jitter
    out.push([cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k])
  }
  return out
}

/* ---------- The doodles ---------- */

/**
 * Draws one doodle of `kind` in the box (x, y, w, h). Every doodle fits its box and keeps a pixel
 * clear of its edge.
 */
export function drawDoodle(grid: PixelGrid, kind: DoodleKind, box: { x: number; y: number; w: number; h: number }, rng: Rng): void {
  const c = new Canvas(grid, box)
  const { x, y, w, h } = { x: box.x + 1, y: box.y + 1, w: box.w - 2, h: box.h - 2 }
  const cx = x + w / 2
  const cy = y + h / 2
  switch (kind) {
    case 'scribble': {
      // A row of chalk loops, like testing the chalk.
      const loops = Math.max(2, Math.floor(w / 9))
      const r = Math.min(h / 3, w / (loops * 2.2))
      const pts: P[] = []
      for (let i = 0; i <= loops * 16; i++) {
        const t = (i / 16) * Math.PI * 2
        pts.push([x + r + (i / 16) * ((w - 2 * r) / loops) + Math.cos(t + Math.PI) * r * 0.9, cy + Math.sin(t + Math.PI) * r * (0.8 + 0.2 * Math.sin(i / 7))])
      }
      c.path(pts)
      break
    }
    case 'arrow': {
      // A bent arrow, pointing somewhere off the board.
      const flip = rng.int(0, 1) === 1
      const a: P = [flip ? x + w - 1 : x, y + h * (0.6 + rng.next() * 0.3)]
      const b: P = [flip ? x + 2 : x + w - 3, y + h * (0.1 + rng.next() * 0.3)]
      const ctl: P = [cx + (rng.next() - 0.5) * w * 0.4, a[1] - h * 0.1]
      const pts: P[] = []
      for (let i = 0; i <= 12; i++) {
        const t = i / 12
        pts.push([(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * ctl[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * ctl[1] + t * t * b[1]])
      }
      c.path(pts)
      const prev = pts[10] as P
      const dx = b[0] - prev[0]
      const dy = b[1] - prev[1]
      const len = Math.hypot(dx, dy) || 1
      const head = Math.min(6, w / 4)
      for (const s of [-1, 1]) c.line(b, [b[0] - (dx / len) * head + (-dy / len) * head * 0.7 * s, b[1] - (dy / len) * head + (dx / len) * head * 0.7 * s])
      break
    }
    case 'cutline': {
      // A dotted cut line, slightly askew, with a short tick at each end.
      const lean = (rng.next() - 0.5) * w * 0.5
      c.line([cx - lean / 2, y], [cx + lean / 2, y + h - 1], 'muted', 2, 2)
      c.line([cx - lean / 2 - 2, y], [cx - lean / 2 + 2, y])
      c.line([cx + lean / 2 - 2, y + h - 1], [cx + lean / 2 + 2, y + h - 1])
      break
    }
    case 'cake': {
      // A lopsided cake outline with a cut through it, nowhere near the middle.
      const outline = wobble(rng, cx, cy, w / 2 - 1, h / 2 - 1, 11, 0.35)
      c.path(outline, 'muted', true)
      const side = rng.int(0, 1) === 0 ? -1 : 1
      const off = cx + side * w * (0.22 + rng.next() * 0.1)
      c.line([off, y], [off + (rng.next() - 0.5) * 4, y + h - 1], 'muted', 3, 2)
      break
    }
    case 'circle': {
      // A crooked circle that does not quite close.
      const pts = wobble(rng, cx, cy, Math.min(w, h) / 2 - 1, Math.min(w, h) / 2 - 1, 14, 0.25)
      pts.push([(pts[0] as P)[0] + 3, (pts[0] as P)[1] - 2])
      c.path(pts)
      break
    }
    case 'scale': {
      // A balance scale with one pan down: the post, the beam and two pans on strings.
      const tilt = (rng.int(0, 1) === 0 ? -1 : 1) * h * 0.12
      const top = y + h * 0.25
      c.line([cx, top], [cx, y + h - 2])
      c.line([cx - w * 0.2, y + h - 1], [cx + w * 0.2, y + h - 1])
      const l: P = [x + 2, top + tilt]
      const r: P = [x + w - 3, top - tilt]
      c.line(l, r)
      for (const end of [l, r]) {
        const pan = end[1] + h * 0.35
        c.line(end, [end[0] - w * 0.1, pan])
        c.line(end, [end[0] + w * 0.1, pan])
        c.line([end[0] - w * 0.14, pan], [end[0] + w * 0.14, pan])
      }
      break
    }
    case 'parcel': {
      // A parcel: a box seen from the corner, tied with a string.
      const bw = w * 0.7
      const bh = h * 0.55
      const d = Math.min(w, h) * 0.22
      const x0 = x + 1
      const y0 = y + d + 1
      c.path([[x0, y0], [x0 + bw, y0], [x0 + bw, y0 + bh], [x0, y0 + bh]], 'muted', true)
      c.path([[x0, y0], [x0 + d, y0 - d], [x0 + bw + d, y0 - d], [x0 + bw, y0]])
      c.line([x0 + bw + d, y0 - d], [x0 + bw + d, y0 + bh - d])
      c.line([x0 + bw + d, y0 + bh - d], [x0 + bw, y0 + bh])
      c.line([x0 + bw / 2, y0], [x0 + bw / 2, y0 + bh], 'muted', 2, 1)
      c.line([x0 + bw / 2, y0], [x0 + bw / 2 + d, y0 - d], 'muted', 2, 1)
      break
    }
    case 'smudge': {
      // An eraser smudge: a soft patch of wiped chalk with a few streaks.
      c.fill(wobble(rng, cx, cy, w / 2 - 1, h / 2 - 1, 9, 0.4), 'surface')
      for (let i = 0; i < 3; i++) {
        const sy = y + h * (0.25 + i * 0.22)
        c.line([x + w * 0.2 + rng.next() * 4, sy], [x + w * 0.75 + rng.next() * 4, sy + rng.next() * 2 - 1], 'surface')
      }
      break
    }
    case 'wipe': {
      // A half-wiped area: broad sweeps of the eraser, with the ghost of a line left in it.
      const bands = Math.max(2, Math.floor(h / 6))
      for (let i = 0; i < bands; i++) {
        const by = y + 1 + i * (h / bands)
        const start = x + rng.next() * w * 0.2
        const end = x + w * (0.7 + rng.next() * 0.3)
        c.fill([[start, by], [end, by + 1], [end - 2, by + h / bands - 1], [start + 2, by + h / bands - 2]], 'surface')
      }
      c.line([x + w * 0.15, y + h * 0.7], [x + w * 0.45, y + h * 0.3], 'muted', 1, 3)
      break
    }
  }
}

/** Kinds that mark (lines) and kinds that wipe (areas); a slot takes one of each kind of turn. */
const MARKS: readonly DoodleKind[] = ['scribble', 'arrow', 'cutline', 'cake', 'circle', 'scale', 'parcel']
const WIPES: readonly DoodleKind[] = ['smudge', 'wipe']

export interface DoodlePlacement {
  kind: DoodleKind
  box: { x: number; y: number; w: number; h: number }
}

/** Height of one slot of a margin, in virtual pixels. */
export const SLOT = 64

/**
 * The doodles of one slot of a side margin. Deterministic for (side, slot, width): a wider margin
 * gets larger and more doodles. Boxes never overlap and stay inside the slot.
 */
export function slotDoodles(side: 'left' | 'right', slot: number, width: number): DoodlePlacement[] {
  const rng = createRng(((side === 'left' ? 0x1ef7 : 0x7a1e) * 7919 + slot * 104_729) >>> 0)
  const out: DoodlePlacement[] = []
  if (width < 18) return out
  const top = slot * SLOT
  // Wider margins hold two or three doodles per slot, and bigger ones.
  const count = width >= 110 ? 3 : width >= 60 ? 2 : 1
  const prevKind = slot > 0 ? slotDoodles.kindOf(side, slot - 1) : null
  for (let i = 0; i < count; i++) {
    const wipe = rng.int(0, 99) < 22
    let kind = wipe ? (WIPES[rng.int(0, WIPES.length - 1)] as DoodleKind) : (MARKS[rng.int(0, MARKS.length - 1)] as DoodleKind)
    if (i === 0 && kind === prevKind) kind = (MARKS[(MARKS.indexOf(kind) + 1) % MARKS.length] ?? MARKS[0]) as DoodleKind
    const maxW = Math.min(width - 4, count === 1 ? width - 4 : Math.floor(width * (0.55 + rng.next() * 0.25)))
    const w = Math.max(14, Math.min(maxW, 16 + rng.int(0, Math.max(0, Math.floor(width / 2)))))
    const h = Math.max(12, Math.min(SLOT - 6, Math.round(w * (0.5 + rng.next() * 0.45))))
    for (let tries = 0; tries < 12; tries++) {
      const bx = 2 + rng.int(0, Math.max(0, width - 4 - w))
      const by = top + 3 + rng.int(0, Math.max(0, SLOT - 6 - h))
      const box = { x: bx, y: by, w, h }
      const free = out.every((o) => bx + w + 3 <= o.box.x || o.box.x + o.box.w + 3 <= bx || by + h + 3 <= o.box.y || o.box.y + o.box.h + 3 <= by)
      if (free) {
        out.push({ kind, box })
        break
      }
    }
  }
  return out
}

/** The kind of a slot's first doodle (so neighboring slots do not start with the same one). */
slotDoodles.kindOf = (side: 'left' | 'right', slot: number): DoodleKind | null => {
  const rng = createRng(((side === 'left' ? 0x1ef7 : 0x7a1e) * 7919 + slot * 104_729) >>> 0)
  const wipe = rng.int(0, 99) < 22
  return wipe ? (WIPES[rng.int(0, WIPES.length - 1)] as DoodleKind) : (MARKS[rng.int(0, MARKS.length - 1)] as DoodleKind)
}

/** A whole side margin: `width` x `height` virtual pixels of doodles, wipes drawn first. */
export function marginGrid(side: 'left' | 'right', width: number, height: number): PixelGrid {
  const g = emptyGrid(width, height)
  const slots = Math.ceil(height / SLOT)
  const all: DoodlePlacement[] = []
  for (let s = 0; s < slots; s++) all.push(...slotDoodles(side, s, width).filter((d) => d.box.y + d.box.h <= height))
  const order = [...all.filter((d) => WIPES.includes(d.kind)), ...all.filter((d) => !WIPES.includes(d.kind))]
  order.forEach((d) => drawDoodle(g, d.kind, d.box, createRng((d.box.x * 131 + d.box.y * 977 + (side === 'left' ? 1 : 2)) >>> 0)))
  return g
}

/** The marks in a gap between two sections: a few small doodles spread across `width`. */
export function gapGrid(seed: number, width: number, height: number, count: number): PixelGrid {
  const g = emptyGrid(width, height)
  const rng = createRng((seed * 2_654_435_761) >>> 0)
  const cell = Math.floor(width / count)
  for (let i = 0; i < count; i++) {
    const kind = MARKS[rng.int(0, MARKS.length - 1)] as DoodleKind
    const w = Math.min(cell - 6, 18 + rng.int(0, 14))
    const h = Math.min(height - 2, Math.round(w * (0.5 + rng.next() * 0.3)))
    if (w < 10 || h < 8) continue
    const box = { x: i * cell + 3 + rng.int(0, Math.max(0, cell - 6 - w)), y: 1 + rng.int(0, Math.max(0, height - 2 - h)), w, h }
    drawDoodle(g, kind, box, rng)
  }
  return g
}

/* ---------- The ledge ---------- */

/** Height of the chalk ledge in virtual pixels. */
export const LEDGE_HEIGHT = 20

/**
 * The chalk ledge along the bottom of the board, `width` virtual pixels wide: the ledge itself
 * (wood with a lit top edge and a dark underside), an eraser, a few sticks of chalk (one broken in
 * two) and a little dust where they lie. The objects are placed from the width, not repeated.
 */
export function ledgeGrid(width: number): PixelGrid {
  const g = emptyGrid(width, LEDGE_HEIGHT)
  const put = (x: number, y: number, color: ColorName): void => {
    if (x >= 0 && y >= 0 && x < width && y < LEDGE_HEIGHT) g.data[y * width + x] = colorIndex(color)
  }
  const rect = (x: number, y: number, w: number, h: number, color: ColorName): void => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) put(xx, yy, color)
  }
  // The ledge: a lit top edge, the wood, and its dark underside.
  rect(0, 13, width, 1, 'paper-shade')
  rect(0, 14, width, 4, 'cake-shade')
  rect(0, 18, width, 1, 'outline')
  const rng = createRng(0x1ed9e)
  /** A little chalk dust on the ledge around x: a few pixels, some of them a row higher. */
  const dust = (x: number, spread: number): void => {
    for (let i = 0; i < 4 + rng.int(0, 4); i++) {
      const dx = x + rng.int(-spread, spread)
      put(dx, 12, 'muted')
      if (rng.int(0, 2) === 0) put(dx + 1, 12, 'muted')
    }
  }
  // The eraser: a wooden back on a grey felt, lying near the left.
  const ex = Math.max(4, Math.floor(width * 0.12))
  rect(ex, 4, 24, 1, 'outline')
  rect(ex - 1, 5, 26, 1, 'paper-shade')
  rect(ex - 1, 6, 26, 2, 'cake')
  rect(ex - 1, 8, 26, 1, 'outline')
  rect(ex - 1, 9, 26, 3, 'muted')
  rect(ex - 1, 12, 26, 1, 'outline')
  dust(ex + 30, 4)
  // Chalk sticks: white (one broken in two), yellow and blue, at uneven places.
  const sticks: Array<{ at: number; len: number; color: ColorName }> = [
    { at: 0.33, len: 16, color: 'ink' },
    { at: 0.33, len: 7, color: 'ink' },
    { at: 0.58, len: 18, color: 'primary' },
    { at: 0.81, len: 13, color: 'secondary' },
  ]
  let prevEnd = -10
  for (const s of sticks) {
    const sx = Math.max(Math.floor(width * s.at), prevEnd + 4)
    if (sx + s.len >= width - 2) continue
    rect(sx, 8, s.len, 1, 'outline')
    rect(sx - 1, 9, s.len + 2, 3, s.color)
    rect(sx - 1, 12, s.len + 2, 1, 'outline')
    put(sx - 1, 9, 'outline')
    put(sx + s.len, 9, 'outline')
    prevEnd = sx + s.len + 1
    dust(sx + Math.floor(s.len / 2), Math.floor(s.len / 2) + 3)
  }
  return g
}

/** True for a pixel drawn in a grid. */
export const drawn = (g: PixelGrid, x: number, y: number): boolean => g.data[y * g.width + x] !== TRANSPARENT
