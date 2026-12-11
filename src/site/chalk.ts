/**
 * The used chalkboard around the landing page's content (not part of the graphic profile): the
 * wiping in the side margins, a few large drawn motifs on wide screens, and the chalk ledge along
 * the bottom. Pure functions from a size and a seed to pixel grids, so they are tested in Node.
 *
 * - What makes a board look used is the wiping, so that carries the margins: eraser patches (dust
 *   smeared along the wipe, thinning at the edges and trailing off), long wipe streaks, faint swirls
 *   where a cloth has passed and drifts of chalk dust, in the lighter board green (`surface`), with
 *   a rare speck of chalk dust (`muted`). Uneven, never tiled.
 * - On wide screens two or three drawn motifs, larger and partly wiped away (a loose spiral in one
 *   uneven line, overlapping chalk arcs), in chalk dust broken by the wiping, so they stay
 *   clearly dimmer than the text. No readable text, no digits, nothing that looks like an icon or
 *   points at a control.
 * - Lines are rasterized pixel by pixel (Bresenham), never rotated or scaled sprites.
 * - The margin is cut into slots down the page; each slot is wiped from its own seed (the side and
 *   the slot's index), and the motifs stand at fixed places on the page, so a page that grows only
 *   adds wiping at the bottom: what is drawn above never moves.
 * The ledge is drawn for a width: a strip with an eraser and a few sticks of chalk on it.
 */
import type { ColorName } from '../profile/palettes.ts'
import { createRng, type Rng } from '../profile/rng.ts'
import { colorIndex, emptyGrid, TRANSPARENT, type PixelGrid } from '../profile/sprites/grid.ts'

/** The only colors of the margins: the lighter board green for wiping, chalk dust for the rest. */
export const CHALK_COLORS: readonly ColorName[] = ['surface', 'muted']

export const WIPE_KINDS = ['patch', 'streak', 'swirl', 'dust'] as const
export type WipeKind = (typeof WIPE_KINDS)[number]
export const MOTIF_KINDS = ['spiral', 'arcs'] as const
export type MotifKind = (typeof MOTIF_KINDS)[number]

type P = [number, number]

/* ---------- Strokes ---------- */

class Canvas {
  constructor(
    readonly grid: PixelGrid,
    private readonly box: { x: number; y: number; w: number; h: number },
  ) {}

  /** One pixel, clipped to the mark's box (a mark never draws outside its place). */
  dot(x: number, y: number, color: ColorName): void {
    const px = Math.round(x)
    const py = Math.round(y)
    const b = this.box
    if (px < b.x || py < b.y || px >= b.x + b.w || py >= b.y + b.h) return
    if (px < 0 || py < 0 || px >= this.grid.width || py >= this.grid.height) return
    this.grid.data[py * this.grid.width + px] = colorIndex(color)
  }

  /** Rubs out a pixel of chalk (`muted`), inside the mark's box; the wiping under it stays. */
  rubOut(x: number, y: number): void {
    const b = this.box
    if (x < b.x || y < b.y || x >= b.x + b.w || y >= b.y + b.h) return
    if (x < 0 || y < 0 || x >= this.grid.width || y >= this.grid.height) return
    const i = y * this.grid.width + x
    if (this.grid.data[i] === colorIndex('muted')) this.grid.data[i] = TRANSPARENT
  }

  /**
   * A 1 px line (Bresenham). `keep(i)` decides per pixel whether it is drawn: dry chalk skips a
   * few, so a line reads dimmer than a solid one.
   */
  line(a: P, b: P, color: ColorName, keep: (i: number, x: number, y: number) => boolean = () => true): void {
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
      if (keep(i, x0, y0)) this.dot(x0, y0, color)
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

  path(points: readonly P[], color: ColorName, keep?: (i: number, x: number, y: number) => boolean): void {
    for (let i = 1; i < points.length; i++) this.line(points[i - 1] as P, points[i] as P, color, keep)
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

/** A slanted band with ragged ends: the shape an eraser leaves when it is swept across. */
function band(rng: Rng, x0: number, y0: number, x1: number, y1: number, thick: number): P[] {
  const nx = -(y1 - y0)
  const ny = x1 - x0
  const len = Math.hypot(nx, ny) || 1
  const ox = (nx / len) * thick
  const oy = (ny / len) * thick
  const rag = (): number => (rng.next() - 0.5) * thick
  return [
    [x0 + rag(), y0 + rag()],
    [x1 + rag(), y1 + rag()],
    [x1 + ox + rag(), y1 + oy + rag()],
    [x0 + ox + rag(), y0 + oy + rag()],
  ]
}

/* ---------- The wiping ---------- */

export interface Mark<K extends string = WipeKind> {
  kind: K
  box: { x: number; y: number; w: number; h: number }
}

/** Height of one slot of a margin, in virtual pixels. */
export const SLOT = 48

const slotRng = (side: 'left' | 'right', slot: number): Rng => createRng(((side === 'left' ? 0x1ef7 : 0x7a1e) * 7919 + slot * 104_729) >>> 0)

/**
 * The wiping of one slot of a side margin: none, one or two marks, of uneven kinds and sizes. A
 * mark may reach a little into the next slot down (streaks and swirls run long), never up.
 * Deterministic for (side, slot, width).
 */
export function slotWipes(side: 'left' | 'right', slot: number, width: number): Mark[] {
  const rng = slotRng(side, slot)
  const out: Mark[] = []
  if (width < 12) return out
  const top = slot * SLOT
  // Uneven: about one slot in five is left alone, a few get two marks.
  const roll = rng.int(0, 99)
  const count = roll < 20 ? 0 : roll < 80 ? 1 : 2
  for (let i = 0; i < count; i++) {
    const r = rng.int(0, 99)
    const kind: WipeKind = r < 34 ? 'patch' : r < 64 ? 'streak' : r < 82 ? 'swirl' : 'dust'
    const maxW = Math.max(8, width - 2)
    const w = kind === 'streak' ? maxW : Math.max(8, Math.min(maxW, Math.round(width * (0.3 + rng.next() * 0.55))))
    const h = kind === 'streak' ? 8 + rng.int(0, SLOT) : kind === 'patch' ? Math.round(w * (0.45 + rng.next() * 0.5)) : kind === 'dust' ? Math.round(w * (0.25 + rng.next() * 0.2)) : Math.round(w * (0.5 + rng.next() * 0.4))
    const x = kind === 'streak' ? 1 : 1 + rng.int(0, Math.max(0, width - 2 - w))
    const y = top + rng.int(0, SLOT - 4)
    out.push({ kind, box: { x, y, w, h: Math.max(6, Math.min(h, SLOT + SLOT / 2)) } })
  }
  return out
}

/** A smooth random curve over [0, 1] (cosine between `knots` random values), values in [0, 1]. */
function smoothNoise(rng: Rng, knots: number): (t: number) => number {
  const v = Array.from({ length: knots + 1 }, () => rng.next())
  return (t) => {
    const f = Math.min(Math.max(t, 0), 1) * knots
    const i = Math.min(Math.floor(f), knots - 1)
    const k = (1 - Math.cos((f - i) * Math.PI)) / 2
    return (v[i] as number) * (1 - k) + (v[i + 1] as number) * k
  }
}

/** The most an eraser patch ever covers, at its densest: it stays quieter than a streak. */
export const PATCH_PEAK = 0.55

type Box = { x: number; y: number; w: number; h: number }

/** Where an eraser pass leaves its dust: the direction of the wipe and a density per pixel. */
interface Wipe {
  dir: 1 | -1
  /** How likely a pixel is dusted, from 0 to PATCH_PEAK. */
  density: (px: number, py: number) => number
}

/**
 * An eraser pass over `box`: densest where the eraser pressed (the head, a little way in from
 * where the wipe began), thinning out at the uneven edges, in bands of more and less dust along
 * the stroke, and trailing off, narrower and fainter, in the direction of the wipe.
 */
function eraserPass(box: Box, rng: Rng): Wipe {
  const { x, y, w, h } = box
  const dir = rng.int(0, 1) === 0 ? 1 : -1
  const slope = (rng.next() - 0.5) * 0.4
  const a = Math.max(2, w * (0.2 + rng.next() * 0.1))
  const b = Math.max(2, h * (0.3 + rng.next() * 0.12))
  const length = Math.max(1, w - a - 2)
  const hx = dir > 0 ? x + a + 1 : x + w - a - 1
  const hy = y + h / 2 - (slope * (length - a)) / 2
  const outline = smoothNoise(rng, 6)
  const along = smoothNoise(rng, 5)
  const bands = Array.from({ length: Math.ceil(2 * b) + 6 }, () => 0.4 + rng.next() * 0.6)
  const density = (px: number, py: number): number => {
    const u = (px + 0.5 - hx) * dir
    if (u < -a || u > length) return 0
    const v = py + 0.5 - (hy + slope * u)
    // Half the height across: an oval at the head, narrowing along the trail; uneven all round.
    const half = (u <= 0 ? b * Math.sqrt(Math.max(0, 1 - (u / a) ** 2)) : b * (1 - 0.55 * (u / length))) * (0.8 + 0.4 * outline((u + a) / (a + length)))
    if (half <= 0 || Math.abs(v) >= half) return 0
    const edge = (1 - (Math.abs(v) / half) ** 2) ** 0.8
    const trail = u <= 0 ? 1 : (1 - u / length) ** 1.3
    const band = bands[Math.min(bands.length - 1, Math.max(0, Math.floor(v + b + 3)))] as number
    return PATCH_PEAK * edge * trail * band * (0.75 + 0.25 * along((u + a) / (a + length)))
  }
  return { dir, density }
}

/**
 * Lays the dust of a wipe: row by row in the wipe's direction, in short runs (one to three
 * pixels) like the dust drifts. A run starts with the density over the mean run length, so the
 * cover stays near the density. Never solid.
 */
function dust(c: Canvas, box: Box, wipe: Wipe, rng: Rng): void {
  const { x, y, w, h } = box
  const filled = (px: number, py: number): boolean => c.grid.data[py * c.grid.width + px] !== TRANSPARENT
  for (let py = y; py < y + h; py++) {
    let run = 0
    for (let i = 0; i < w; i++) {
      const px = wipe.dir > 0 ? x + i : x + w - 1 - i
      const d = wipe.density(px, py)
      // Never three deep: dust lies in streaks along the wipe, it does not pile up into a chip.
      if (py >= 2 && px >= 0 && px < c.grid.width && py < c.grid.height && filled(px, py - 1) && filled(px, py - 2)) {
        run = 0
        continue
      }
      if (run > 0 && d > 0) {
        c.dot(px, py, 'surface')
        run--
      } else if (rng.next() < d / 2) {
        c.dot(px, py, 'surface')
        run = rng.int(0, 2)
      } else run = 0
    }
  }
}

/**
 * An eraser patch, wiped rather than painted: chalk dust smeared in short runs along the eraser's
 * way, densest where it pressed, thinning out to single pixels at the edges and trailing off.
 */
function drawPatch(c: Canvas, box: Box, rng: Rng): void {
  dust(c, box, eraserPass(box, rng), rng)
}

/**
 * A line drawn by hand in chalk along `points`: uneven pressure (a second pixel beside the line
 * where it pressed), and dry stretches where pixels are missing, at irregular places, never as
 * regular dashes.
 */
function chalkStroke(c: Canvas, points: readonly P[], color: ColorName, rng: Rng): void {
  const lengths = [0]
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1] as P
    const [bx, by] = points[i] as P
    lengths.push((lengths[i - 1] as number) + Math.hypot(bx - ax, by - ay))
  }
  const total = lengths[lengths.length - 1] as number
  const pressure = smoothNoise(rng, Math.max(3, Math.round(total / 18)))
  const dryness = smoothNoise(rng, Math.max(3, Math.round(total / 11)))
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1] as P
    const [bx, by] = points[i] as P
    const len = Math.hypot(bx - ax, by - ay)
    const steps = Math.max(1, Math.ceil(len * 2))
    const nx = len ? -(by - ay) / len : 0
    const ny = len ? (bx - ax) / len : 0
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      const at = ((lengths[i - 1] as number) + t * len) / (total || 1)
      // Dry chalk: from almost nothing missing to about half, changing slowly along the line.
      if (rng.next() < 0.04 + 0.5 * Math.max(0, dryness(at) - 0.35)) continue
      const px = ax + (bx - ax) * t
      const py = ay + (by - ay) * t
      c.dot(px, py, color)
      if (pressure(at) > 0.62) c.dot(px + Math.round(nx), py + Math.round(ny), color)
    }
  }
}

/** Draws one wipe mark. */
function drawWipe(g: PixelGrid, m: Mark, rng: Rng): void {
  const c = new Canvas(g, m.box)
  const { x, y, w, h } = m.box
  const cx = x + w / 2
  const cy = y + h / 2
  switch (m.kind) {
    case 'patch': {
      drawPatch(c, m.box, rng)
      break
    }
    case 'streak': {
      // A long sweep of the eraser across the margin, slanting a little, ragged at the ends.
      const rise = (rng.next() - 0.5) * h
      const thick = 2 + rng.int(0, 3)
      c.fill(band(rng, x, cy - rise / 2, x + w, cy + rise / 2, thick), 'surface')
      if (rng.int(0, 1) === 0) c.fill(band(rng, x + w * 0.15, cy - rise / 2 + thick + 2, x + w * 0.85, cy + rise / 2 + thick + 2, 1 + rng.int(0, 1)), 'surface')
      break
    }
    case 'swirl': {
      // Where a cloth has passed: two or three faint arcs, one inside the other.
      const rings = 2 + rng.int(0, 1)
      const start = rng.next() * Math.PI * 2
      const sweep = Math.PI * (0.9 + rng.next() * 0.8)
      for (let r = 0; r < rings; r++) {
        const rx = w / 2 - 1 - r * 3
        const ry = h / 2 - 1 - r * 3
        if (rx < 3 || ry < 3) break
        const pts: P[] = []
        for (let i = 0; i <= 18; i++) {
          const t = start + r * 0.4 + (sweep * i) / 18
          pts.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry])
        }
        c.path(pts, 'surface')
      }
      break
    }
    case 'dust': {
      // A drift of chalk dust, as it settles under a wiped stroke: a low, slanting band of short
      // smears, thick in the middle and thinning to nothing at the ends, with a rare fleck of
      // chalk still in it.
      const rise = (rng.next() - 0.5) * h * 0.6
      const n = Math.round(w * 1.6)
      for (let i = 0; i < n; i++) {
        const t = rng.next()
        const spread = Math.sin(Math.PI * t) * (h / 4)
        const px = x + t * w
        const py = cy - rise / 2 + rise * t + (rng.next() + rng.next() - 1) * spread
        const run = 1 + rng.int(0, 2)
        for (let r = 0; r < run; r++) c.dot(px + r, py, 'surface')
        if (i % 23 === 0) c.dot(px + run, py, 'muted')
      }
      break
    }
  }
}

/* ---------- The motifs ---------- */

/** Where the motifs stand on the page (CSS px from the top), on which side, and what they are. */
export const MOTIFS: ReadonlyArray<{ side: 'left' | 'right'; top: number; kind: MotifKind }> = [
  { side: 'right', top: 560, kind: 'spiral' },
  { side: 'left', top: 1380, kind: 'arcs' },
  { side: 'right', top: 2140, kind: 'arcs' },
]

/** A motif needs a margin at least this wide (virtual pixels) to be drawn at all. */
export const MOTIF_MIN_WIDTH = 48

/** Draws one motif in its box, then wipes part of it away. */
function drawMotif(g: PixelGrid, kind: MotifKind, box: { x: number; y: number; w: number; h: number }, rng: Rng): void {
  const c = new Canvas(g, box)
  const { x, y, w, h } = box
  const cx = x + w / 2
  const cy = y + h / 2
  // Dry chalk: a few pixels of every line are missing, so the drawing reads dimmer than text.
  const dry = (i: number, px: number, py: number): boolean => (i + px * 7 + py * 13) % 5 !== 0
  if (kind === 'spiral') {
    // A loose spiral, drawn in one go while thinking: about two and a half turns, its middle
    // drifting as the hand goes round, so no turn sits inside another like a ring; one uneven line
    // (no straight edges, no regular dashes).
    const turns = 2.4 + rng.next() * 0.4
    const start = rng.next() * Math.PI * 2
    const wob = smoothNoise(rng, 9)
    const dx = (rng.next() < 0.5 ? -1 : 1) * w * (0.07 + rng.next() * 0.05)
    const dy = (rng.next() < 0.5 ? -1 : 1) * h * (0.05 + rng.next() * 0.04)
    const rx = w / 2 - 3 - Math.abs(dx)
    const ry = h / 2 - 3 - Math.abs(dy)
    const pts: P[] = []
    const n = 200
    for (let i = 0; i <= n; i++) {
      const f = i / n
      const t = start + f * turns * Math.PI * 2
      const r = (0.1 + 0.9 * f ** 0.9) * (0.92 + 0.16 * wob(f))
      pts.push([cx - dx + 2 * dx * f + Math.cos(t) * rx * r, cy - dy + 2 * dy * f + Math.sin(t) * ry * r])
    }
    chalkStroke(c, pts, 'muted', rng)
    // Partly wiped away by one pass of the eraser across it: where it pressed, the chalk is gone
    // but for a few grains, and its dust lies there; along the trail, more of the line survives.
    const band = Math.max(8, Math.round(h * 0.42))
    const pass: Box = { x, y: Math.round(y + h * (0.2 + rng.next() * 0.35)), w, h: band }
    const wipe = eraserPass(pass, rng)
    for (let py = pass.y; py < pass.y + pass.h; py++) {
      for (let px = pass.x; px < pass.x + pass.w; px++) if (rng.next() < Math.min(1, (2.2 * wipe.density(px, py)) / PATCH_PEAK)) c.rubOut(px, py)
    }
    dust(c, pass, wipe, rng)
    return
  } else {
    // Overlapping chalk arcs, as if someone tried a circle three times.
    for (let k = 0; k < 3; k++) {
      const ox = (rng.next() - 0.5) * w * 0.25
      const oy = (rng.next() - 0.5) * h * 0.25
      const rx = w / 2 - 3 - rng.int(0, Math.max(1, Math.floor(w / 8)))
      const ry = h / 2 - 3 - rng.int(0, Math.max(1, Math.floor(h / 8)))
      const start = rng.next() * Math.PI * 2
      const sweep = Math.PI * (1.1 + rng.next() * 0.6)
      const pts: P[] = []
      for (let i = 0; i <= 28; i++) {
        const t = start + (sweep * i) / 28
        pts.push([cx + ox + Math.cos(t) * rx, cy + oy + Math.sin(t) * ry])
      }
      c.path(pts, 'muted', dry)
    }
  }
  // Partly wiped away: a broad sweep of the eraser across a third of it.
  const sweepY = y + h * (0.25 + rng.next() * 0.5)
  c.fill(band(rng, x, sweepY - h * 0.12, x + w, sweepY + h * 0.08, Math.max(3, Math.round(h * 0.18))), 'surface')
}

/**
 * Motif placements for a margin `width` virtual pixels wide at `scale` CSS px per virtual pixel,
 * on a page `height` virtual pixels tall with nothing drawn from `clearFrom` down.
 */
export function motifsFor(side: 'left' | 'right', width: number, height: number, scale: number, clearFrom: number): Array<Mark<MotifKind>> {
  if (width < MOTIF_MIN_WIDTH) return []
  return MOTIFS.filter((m) => m.side === side).flatMap((m) => {
    const w = Math.min(width - 4, 96)
    const h = Math.round(w * 0.8)
    const y = Math.round(m.top / scale)
    if (y + h > Math.min(height, clearFrom)) return []
    return [{ kind: m.kind, box: { x: Math.floor((width - w) / 2), y, w, h } }]
  })
}

/** One mark alone on an empty grid of its own size, from a seed (for tests and review). */
export function markGrid(kind: WipeKind | MotifKind, w: number, h: number, seed: number): PixelGrid {
  const g = emptyGrid(w, h)
  const box = { x: 0, y: 0, w, h }
  if ((MOTIF_KINDS as readonly string[]).includes(kind)) drawMotif(g, kind as MotifKind, box, createRng(seed))
  else drawWipe(g, { kind: kind as WipeKind, box }, createRng(seed))
  return g
}

/** One hand-drawn chalk line along `points` on an empty grid (for tests and review). */
export function strokeGrid(points: ReadonlyArray<readonly [number, number]>, w: number, h: number, seed: number): PixelGrid {
  const g = emptyGrid(w, h)
  chalkStroke(new Canvas(g, { x: 0, y: 0, w, h }), points as readonly P[], 'muted', createRng(seed))
  return g
}

/**
 * A whole side margin: `width` x `height` virtual pixels of wiping, and the motifs over it. Nothing
 * is drawn from `clearFrom` down (the invitation's quiet area above the ledge).
 */
export function marginGrid(side: 'left' | 'right', width: number, height: number, options: { scale?: number; clearFrom?: number } = {}): PixelGrid {
  const g = emptyGrid(width, height)
  const clearFrom = Math.min(height, options.clearFrom ?? height)
  const slots = Math.ceil(clearFrom / SLOT)
  for (let s = 0; s < slots; s++) {
    for (const m of slotWipes(side, s, width)) {
      if (m.box.y + m.box.h > clearFrom) continue
      drawWipe(g, m, createRng((m.box.x * 131 + m.box.y * 977 + (side === 'left' ? 1 : 2)) >>> 0))
    }
  }
  for (const m of motifsFor(side, width, height, options.scale ?? 4, clearFrom)) drawMotif(g, m.kind, m.box, createRng((m.box.y * 31 + (side === 'left' ? 7 : 11)) >>> 0))
  return g
}

/* ---------- The ledge ---------- */

/** Height of the chalk ledge in virtual pixels. */
export const LEDGE_HEIGHT = 20

/**
 * The chalk ledge along the bottom of the board, `width` virtual pixels wide: the ledge itself
 * (wood with a lit top edge, the board showing below it), an eraser, a few sticks of chalk (one broken in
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
  // The ledge: a lit top edge and the wood, standing on the board: no dark underside, so the
  // board's green runs on below it to the bottom of the page (rows 18 and 19 stay empty).
  rect(0, 13, width, 1, 'paper-shade')
  rect(0, 14, width, 4, 'cake-shade')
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
