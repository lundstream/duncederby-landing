import { describe, expect, it } from 'vitest'
import type { ColorName } from '../profile/palettes.ts'
import { colorIndex, TRANSPARENT, type PixelGrid } from '../profile/sprites/grid.ts'
import { bestCut, generateCake, splitAt, type Cake } from './cake.ts'
import {
  BERRY,
  CAKE_COLORS,
  CUT_FACE,
  DECOR,
  ROSETTE,
  TOP_INSET,
  cakeColoredPixels,
  cakeGrid,
  cutPieces,
  insetDistance,
  pieceMasks,
  placeDecorations,
  plateGrid,
  wholeMask,
} from './render.ts'

const SEEDS = [1, 2, 3, 99, 12345, 777777]
const MANY = Array.from({ length: 200 }, (_, i) => i)

const inMask = (cake: Cake, x: number, y: number): boolean => x >= 0 && y >= 0 && x < cake.width && y < cake.height && cake.mask[y * cake.width + x] === 1
const isEdge = (cake: Cake, x: number, y: number): boolean => !inMask(cake, x - 1, y) || !inMask(cake, x + 1, y) || !inMask(cake, x, y - 1) || !inMask(cake, x, y + 1)
const count = (g: PixelGrid, name: ColorName): number => g.data.filter((v) => v === colorIndex(name)).length

describe('cake renderer: what you see is what is scored', () => {
  it.each(SEEDS)('seed %i: the drawn silhouette is exactly the scored pixel set', (seed) => {
    const cake = generateCake(seed)
    const g = cakeGrid(cake)
    for (let i = 0; i < cake.mask.length; i++) {
      expect(g.data[i] !== TRANSPARENT, `pixel ${i}`).toBe(cake.mask[i] === 1)
    }
    expect(cakeColoredPixels(g)).toBe(cake.area)
  })

  it.each(SEEDS)('seed %i: every piece shows exactly its counted pixels, in place, at every cut', (seed) => {
    const cake = generateCake(seed)
    const whole = cakeGrid(cake)
    for (let cut = 0; cut <= cake.width; cut += 3) {
      const pieces = cutPieces(cake, cut, whole)
      const counts = splitAt(cake, cut)
      for (const side of ['left', 'right'] as const) {
        const p = pieces[side]
        if (!p) {
          expect(counts[side]).toBe(0)
          continue
        }
        expect(cakeColoredPixels(p.grid)).toBe(counts[side])
        for (let y = 0; y < p.grid.height; y++) {
          for (let x = 0; x < p.grid.width; x++) {
            const cx = p.dx + x
            const cy = p.dy + y
            const onSide = side === 'left' ? cx < cut : cx >= cut
            expect(p.grid.data[y * p.grid.width + x] !== TRANSPARENT).toBe(onSide && inMask(cake, cx, cy))
          }
        }
      }
    }
  })

  it.each(MANY)('seed %i: the decoration changes no score: every cut counts the same with and without it', (seed) => {
    // Scores come from the cake's mask (splitAt). The drawing, decorations and cut faces included,
    // must have exactly the mask's pixels in every column, so counting what is drawn on either
    // side of any cut gives the same pixels, and judgeCut the same verdict, as the mask.
    const cake = generateCake(seed)
    const whole = cakeGrid(cake)
    const drawnPerColumn = new Int32Array(cake.width)
    for (let y = 0; y < cake.height; y++) for (let x = 0; x < cake.width; x++) if (whole.data[y * cake.width + x] !== TRANSPARENT) drawnPerColumn[x]++
    expect([...drawnPerColumn]).toEqual([...cake.columns])
    let left = 0
    for (let cut = 0; cut <= cake.width; cut++) {
      const counts = splitAt(cake, cut)
      expect({ left, right: cake.area - left }).toEqual(counts)
      if (cut < cake.width) left += drawnPerColumn[cut] as number
    }
    // The pieces, cut faces included, count the same as the mask at a few cuts.
    for (const cut of [bestCut(cake).cut, Math.floor(cake.width / 3), cake.width - 5]) {
      const pieces = cutPieces(cake, cut, whole)
      const counts = splitAt(cake, cut)
      expect(pieces.left ? cakeColoredPixels(pieces.left.grid) : 0).toBe(counts.left)
      expect(pieces.right ? cakeColoredPixels(pieces.right.grid) : 0).toBe(counts.right)
    }
  })

  it('draws cakes and pieces only in cake colors, and the plate in none of them', () => {
    const cakeColors = new Set(CAKE_COLORS.map(colorIndex))
    for (const seed of SEEDS) {
      const cake = generateCake(seed)
      const whole = cakeGrid(cake)
      const { left, right } = cutPieces(cake, Math.floor(cake.width / 3), whole)
      for (const g of [whole, left?.grid, right?.grid]) {
        for (const v of g?.data ?? []) if (v !== TRANSPARENT) expect(cakeColors.has(v)).toBe(true)
      }
    }
    for (const name of ['outline', 'plate', 'muted'] as const) expect(CAKE_COLORS).not.toContain(name)
  })

  it('is deterministic: the same seed gives the same cake and the same pieces', () => {
    for (const seed of SEEDS) {
      const a = generateCake(seed)
      const b = generateCake(seed)
      expect(cakeGrid(a).data).toEqual(cakeGrid(b).data)
      expect(placeDecorations(a)).toEqual(placeDecorations(b))
      const cut = Math.floor(a.width / 2)
      expect(cutPieces(a, cut).left?.grid.data).toEqual(cutPieces(b, cut).left?.grid.data)
    }
  })
})

describe('cake renderer: the look', () => {
  it.each(SEEDS)('seed %i: the edge is crust, so the outline is the scored boundary', (seed) => {
    const cake = generateCake(seed)
    const g = cakeGrid(cake)
    const crust = colorIndex('cake-shade')
    for (let y = 0; y < cake.height; y++) {
      for (let x = 0; x < cake.width; x++) {
        if (inMask(cake, x, y) && isEdge(cake, x, y)) expect(g.data[y * cake.width + x]).toBe(crust)
      }
    }
  })

  it.each(MANY)('seed %i: rosettes go all the way round just inside the crust, evenly spaced, each with a highlight', (seed) => {
    const cake = generateCake(seed)
    const g = cakeGrid(cake)
    const dist = insetDistance(wholeMask(cake))
    const { rosettes } = placeDecorations(cake, dist)
    const crust = colorIndex('cake-shade')
    const icing = colorIndex('icing')
    // Next to the crust there is only crust and icing: nothing touches the edge of the scored area.
    for (let i = 0; i < g.data.length; i++) {
      const d = dist[i] as number
      if (d >= 1 && d <= 1 + DECOR.rosetteGap) expect([crust, icing]).toContain(g.data[i])
    }
    // All the way round: every pixel of the rosette ring is under or right next to a rosette.
    const r = Math.floor(ROSETTE.width / 2)
    const ringLevel = 1 + DECOR.rosetteGap + r + 1
    for (let y = 0; y < cake.height; y++) {
      for (let x = 0; x < cake.width; x++) {
        if (dist[y * cake.width + x] !== ringLevel) continue
        const near = rosettes.some((p) => Math.max(Math.abs(p.x + r - x), Math.abs(p.y + r - y)) <= Math.ceil(DECOR.rosetteSpacing / 2) + 1)
        expect(near, `ring pixel ${x},${y}`).toBe(true)
      }
    }
    // Evenly spaced: neighbors (the last one included, round to the first) are about the same
    // straight-line distance apart. They are equal along the ring; across the sharpest turn (a
    // narrow spout, seed 40) the straight line is up to three pixels shorter than the spacing.
    const gaps = rosettes.map((p, i) => {
      const q = rosettes[(i + 1) % rosettes.length] as { x: number; y: number }
      return Math.hypot(p.x - q.x, p.y - q.y)
    })
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(DECOR.rosetteSpacing - 3)
    expect(Math.max(...gaps)).toBeLessThanOrEqual(DECOR.rosetteSpacing + 2)
    // Each rosette has its highlight on the cake.
    const light = colorIndex('cream-light')
    for (const p of rosettes) {
      let lit = 0
      for (let y = 0; y < ROSETTE.height; y++) for (let x = 0; x < ROSETTE.width; x++) if (ROSETTE.data[y * ROSETTE.width + x] === light && g.data[(p.y + y) * cake.width + p.x + x] === light) lit++
      expect(lit).toBeGreaterThan(0)
    }
  })

  it.each(MANY)('seed %i: a few berries on the top, away from the half line and never mirrored about it', (seed) => {
    const cake = generateCake(seed)
    const g = cakeGrid(cake)
    const dist = insetDistance(wholeMask(cake))
    const { berries, halfLine } = placeDecorations(cake, dist)
    expect(halfLine).toBe(bestCut(cake).cut)
    expect(berries.length).toBeGreaterThanOrEqual(DECOR.berries.min)
    expect(berries.length).toBeLessThanOrEqual(DECOR.berries.max)
    const inBerry = (x: number, y: number): boolean =>
      berries.some((b) => x >= b.x && x < b.x + BERRY.width && y >= b.y && y < b.y + BERRY.height && BERRY.data[(y - b.y) * BERRY.width + x - b.x] !== TRANSPARENT)
    for (const b of berries) {
      for (let y = 0; y < BERRY.height; y++) {
        for (let x = 0; x < BERRY.width; x++) {
          if (BERRY.data[y * BERRY.width + x] === TRANSPARENT) continue
          // On the middle of the top, clear of the rosettes, and away from the half line.
          expect(dist[(b.y + y) * cake.width + b.x + x]).toBeGreaterThanOrEqual(TOP_INSET + DECOR.berryClearance)
          const col = b.x + x
          expect(col + 1 <= halfLine - DECOR.halfLineClearance || col >= halfLine + DECOR.halfLineClearance, `berry column ${col}, half line ${halfLine}`).toBe(true)
        }
      }
    }
    // Not symmetric about the half line: no berry has a mirror twin on the other side, and the gap
    // they leave around the line is not centered on it.
    const offset = (b: { x: number }): number => 2 * b.x + BERRY.width - 2 * halfLine
    const left = berries.filter((b) => offset(b) < 0)
    const right = berries.filter((b) => offset(b) > 0)
    for (const a of left) {
      for (const b of right) {
        const twin = Math.abs(-offset(a) - offset(b)) < 2 * DECOR.mirrorTolerance && Math.abs(a.y - b.y) < BERRY.height + DECOR.mirrorTolerance
        expect(twin).toBe(false)
      }
    }
    if (left.length && right.length) {
      expect(Math.abs(Math.min(...left.map((b) => -offset(b))) - Math.min(...right.map((b) => offset(b))))).toBeGreaterThanOrEqual(2 * DECOR.mirrorTolerance)
    }
    // Berry red is on the berries and nowhere else on the top.
    const danger = colorIndex('danger')
    for (let y = 0; y < cake.height; y++) for (let x = 0; x < cake.width; x++) if (g.data[y * cake.width + x] === danger) expect(inBerry(x, y)).toBe(true)
  })

  it.each(SEEDS)('seed %i: the top has a second, lighter tone in its middle, clear of the edge', (seed) => {
    const cake = generateCake(seed)
    const g = cakeGrid(cake)
    const dist = insetDistance(wholeMask(cake))
    const light = colorIndex('cream-light')
    let soft = 0
    for (let i = 0; i < g.data.length; i++) {
      if (g.data[i] !== light) continue
      if ((dist[i] as number) >= TOP_INSET) soft++
      expect(dist[i] as number).toBeGreaterThan(1 + DECOR.rosetteGap)
    }
    expect(soft / cake.area).toBeGreaterThan(0.15)
    expect(count(g, 'icing') / cake.area).toBeGreaterThan(0.25)
  })

  it.each(SEEDS)('seed %i: a piece keeps the whole cake\'s pixels away from its cut face', (seed) => {
    const cake = generateCake(seed)
    const whole = cakeGrid(cake)
    const cut = Math.floor(cake.width / 2)
    const { left, right } = cutPieces(cake, cut, whole)
    for (const [p, side] of [
      [left, 'left'],
      [right, 'right'],
    ] as const) {
      if (!p) continue
      for (let y = 0; y < p.grid.height; y++) {
        for (let x = 0; x < p.grid.width; x++) {
          const cx = p.dx + x
          const cy = p.dy + y
          const fromCut = side === 'left' ? cut - 1 - cx : cx - cut
          const v = p.grid.data[y * p.grid.width + x]
          if (v === TRANSPARENT || fromCut < CUT_FACE.length || isEdge(cake, cx, cy)) continue
          expect(v).toBe(whole.data[cy * cake.width + cx])
        }
      }
    }
  })

  it.each(SEEDS)('seed %i: the cut face shows crust, sponge, jam and icing in every severed row', (seed) => {
    const cake = generateCake(seed)
    const cut = Math.floor(cake.width / 2)
    const { left, right } = cutPieces(cake, cut)
    let rows = 0
    for (let cy = 0; cy < cake.height; cy++) {
      if (!inMask(cake, cut - 1, cy) || !inMask(cake, cut, cy)) continue
      for (const [p, side] of [
        [left, 'left'],
        [right, 'right'],
      ] as const) {
        if (!p) continue
        const step = side === 'left' ? -1 : 1
        const inPiece = (x: number, y: number): boolean => inMask(cake, x, y) && (side === 'left' ? x < cut : x >= cut)
        const pieceEdge = (x: number, y: number): boolean => !inPiece(x - 1, y) || !inPiece(x + 1, y) || !inPiece(x, y - 1) || !inPiece(x, y + 1)
        const at = (k: number): number | undefined => {
          const cx = side === 'left' ? cut - 1 + step * k : cut + step * k
          if (!inPiece(cx, cy) || (k > 0 && pieceEdge(cx, cy))) return undefined
          return p.grid.data[(cy - p.dy) * p.grid.width + cx - p.dx]
        }
        expect(at(0)).toBe(colorIndex('cake-shade')) // the cut column is the piece's edge: crust
        for (let k = 1; k < CUT_FACE.length; k++) {
          const v = at(k)
          if (v !== undefined) expect(v).toBe(colorIndex(CUT_FACE[k] as ColorName))
        }
        if (at(CUT_FACE.indexOf('danger')) !== undefined) rows++
      }
    }
    expect(rows).toBeGreaterThan(10)
    expect(CUT_FACE).toContain('danger')
    expect(CUT_FACE).toContain('cake')
    expect(CUT_FACE).toContain('icing')
  })

  it.each(SEEDS)('seed %i: nothing dark hugs the cake, the plate around it is plain plate', (seed) => {
    // No shadow: within 3 px outside the cake, every plate pixel is the plate fill or its light
    // ring, so the crust is the only dark edge and the silhouette reads as exactly the scored set.
    const cake = generateCake(seed)
    const plate = plateGrid(cake)
    const light = new Set([colorIndex('plate'), colorIndex('muted')])
    const near = (x: number, y: number): boolean => {
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (inMask(cake, x + dx, y + dy)) return true
      return false
    }
    let checked = 0
    const dark: string[] = []
    for (let y = 0; y < plate.grid.height; y++) {
      for (let x = 0; x < plate.grid.width; x++) {
        const cx = x + plate.offsetX
        const cy = y + plate.offsetY
        if (inMask(cake, cx, cy) || !near(cx, cy)) continue
        checked++
        if (!light.has(plate.grid.data[y * plate.grid.width + x] as number)) dark.push(`${cx},${cy}`)
      }
    }
    expect(dark).toEqual([])
    expect(checked).toBeGreaterThan(100)
  })

  it('makes the plate big enough to hold the whole cake', () => {
    for (const seed of SEEDS) {
      const cake = generateCake(seed)
      const plate = plateGrid(cake)
      for (let y = 0; y < cake.height; y++) {
        for (let x = 0; x < cake.width; x++) {
          if (!cake.mask[y * cake.width + x]) continue
          expect(plate.grid.data[(y - plate.offsetY) * plate.grid.width + x - plate.offsetX]).not.toBe(TRANSPARENT)
        }
      }
    }
  })

  it('splits the scored mask without losing or adding pixels', () => {
    const cake = generateCake(7)
    for (let cut = 0; cut <= cake.width; cut++) {
      const { left, right } = pieceMasks(cake, cut)
      const sum = (m: { data: Uint8Array }): number => m.data.reduce((s, v) => s + v, 0)
      expect(sum(left) + sum(right)).toBe(cake.area)
    }
  })
})
