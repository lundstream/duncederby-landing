import { describe, expect, it } from 'vitest'
import { colorIndex, colorsUsed, flipX, TRANSPARENT, type PixelGrid } from '../profile/sprites/grid.ts'
import { CHALK_COLORS, LEDGE_HEIGHT, MOTIFS, MOTIF_MIN_WIDTH, PATCH_PEAK, SLOT, WIPE_KINDS, ledgeGrid, marginGrid, markGrid, motifsFor, slotWipes, strokeGrid } from './chalk.ts'

const rows = (g: PixelGrid, from: number, to: number): number[] => [...g.data.subarray(from * g.width, to * g.width)]
const drawnIn = (g: PixelGrid, from: number, to: number): number => rows(g, from, to).filter((v) => v !== TRANSPARENT).length

describe('the used chalkboard', () => {
  it('draws the margins in the quiet tones only, mostly as wiping; chalk dust is the exception', () => {
    for (const g of [marginGrid('left', 90, 2400, { scale: 4 }), marginGrid('right', 30, 1800, { scale: 2 })]) {
      for (const c of colorsUsed(g)) expect(CHALK_COLORS).toContain(c)
      const surface = g.data.filter((v) => v === colorIndex('surface')).length
      const muted = g.data.filter((v) => v === colorIndex('muted')).length
      expect(surface).toBeGreaterThan(0)
      expect(muted).toBeLessThan(surface / 3)
    }
  })

  it('wipes the whole height of the page on both sides, unevenly: eraser patches, streaks, swirls and dust', () => {
    const kinds = new Set<string>()
    let empty = 0
    let busy = 0
    for (let s = 0; s < 80; s++) {
      const marks = slotWipes(s % 2 ? 'left' : 'right', s, 80)
      for (const m of marks) kinds.add(m.kind)
      if (marks.length === 0) empty++
      if (marks.length === 2) busy++
    }
    expect([...kinds].sort()).toEqual([...WIPE_KINDS].sort())
    expect(empty).toBeGreaterThan(4)
    expect(busy).toBeGreaterThan(4)
    // Down the whole height: every stretch of four slots carries some wiping.
    const g = marginGrid('left', 80, SLOT * 40, { scale: 4 })
    for (let s = 0; s + 4 <= 40; s += 4) expect(drawnIn(g, s * SLOT, (s + 4) * SLOT), `slots ${s} to ${s + 3}`).toBeGreaterThan(0)
  })

  it('is the same for the same size, and keeps everything above in place when the page grows', () => {
    expect(marginGrid('left', 80, 1000).data).toEqual(marginGrid('left', 80, 1000).data)
    const short = marginGrid('left', 80, 1000, { scale: 4, clearFrom: 800 })
    const long = marginGrid('left', 80, 1400, { scale: 4, clearFrom: 1200 })
    // Marks may reach half a slot into the next one: compare what lies above the last whole slot.
    const whole = Math.floor(800 / SLOT) * SLOT - SLOT
    expect(rows(long, 0, whole)).toEqual(rows(short, 0, whole))
  })

  it('is neither tiled nor mirrored: no two wiped slots alike, the sides not mirror images', () => {
    const g = marginGrid('right', 100, SLOT * 40)
    const slots = Array.from({ length: 40 }, (_, s) => rows(g, s * SLOT, (s + 1) * SLOT)).filter((r) => r.some((v) => v !== TRANSPARENT)).map((r) => r.join(','))
    expect(new Set(slots).size).toBe(slots.length)
    const left = marginGrid('left', 100, SLOT * 12)
    const right = marginGrid('right', 100, SLOT * 12)
    expect(left.data).not.toEqual(right.data)
    expect(left.data).not.toEqual(flipX(right).data)
  })

  it('keeps every wipe inside the margin, never above its own slot', () => {
    for (const w of [20, 64, 120]) {
      for (let s = 0; s < 40; s++) {
        for (const m of slotWipes('left', s, w)) {
          expect(m.box.x).toBeGreaterThanOrEqual(0)
          expect(m.box.x + m.box.w).toBeLessThanOrEqual(w)
          expect(m.box.y).toBeGreaterThanOrEqual(s * SLOT)
        }
      }
    }
  })

  it('adds only two or three large motifs across the whole page, and none where the margin is narrow', () => {
    expect(MOTIFS.length).toBeGreaterThanOrEqual(2)
    expect(MOTIFS.length).toBeLessThanOrEqual(3)
    const scale = 4
    const all = [...motifsFor('left', 79, 900, scale, 900), ...motifsFor('right', 79, 900, scale, 900)]
    expect(all.length).toBe(MOTIFS.length)
    for (const m of all) {
      expect(m.box.w).toBeGreaterThanOrEqual(60)
      // At its fixed place on the page, whatever else the page holds.
      expect(MOTIFS.some((f) => Math.round(f.top / scale) === m.box.y)).toBe(true)
    }
    expect(motifsFor('left', MOTIF_MIN_WIDTH - 1, 900, scale, 900)).toEqual([])
    expect(motifsFor('right', 30, 900, 2, 900)).toEqual([])
  })

  it('leaves the invitation\'s area above the ledge clear', () => {
    const g = marginGrid('left', 80, 1000, { scale: 4, clearFrom: 700 })
    expect(drawnIn(g, 700, 1000)).toBe(0)
    expect(drawnIn(g, 0, 700)).toBeGreaterThan(0)
  })

  it('lays a chalk ledge along the bottom: wood, an eraser and sticks of chalk', () => {
    const g = ledgeGrid(400)
    expect([g.width, g.height]).toEqual([400, LEDGE_HEIGHT])
    const used = colorsUsed(g)
    for (const c of ['cake-shade', 'paper-shade', 'outline', 'muted', 'cake', 'ink', 'primary', 'secondary'] as const) expect(used.has(c)).toBe(true)
    for (let x = 0; x < g.width; x++) expect(g.data[15 * g.width + x]).not.toBe(TRANSPARENT)
    // No dark strip under it: below the wood the board shows to the bottom of the page.
    for (let y = 18; y < LEDGE_HEIGHT; y++) for (let x = 0; x < g.width; x++) expect(g.data[y * g.width + x]).toBe(TRANSPARENT)
    for (let x = 0; x < g.width; x++) expect(g.data[17 * g.width + x]).toBe(colorIndex('cake-shade'))
  })
})

describe('wiped, not painted', () => {
  const at = (g: PixelGrid, x: number, y: number): number => g.data[y * g.width + x] as number
  const cover = (g: PixelGrid, x0: number, x1: number, y0 = 0, y1 = g.height): number => {
    let n = 0
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (at(g, x, y) !== TRANSPARENT) n++
    return n / Math.max(1, (x1 - x0) * (y1 - y0))
  }

  it('makes eraser patches of dust: never solid, sparse at the edges, at most PATCH_PEAK at their densest', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const g = markGrid('patch', 44, 26, seed)
      expect(colorsUsed(g)).toEqual(new Set(['surface']))
      // No 3 x 3 block filled anywhere: the eye reads dust, not a shape.
      for (let y = 0; y + 3 <= g.height; y++) {
        for (let x = 0; x + 3 <= g.width; x++) {
          let full = true
          for (let j = 0; j < 3 && full; j++) for (let i = 0; i < 3 && full; i++) full = at(g, x + i, y + j) !== TRANSPARENT
          expect(full, `seed ${seed} at ${x},${y}`).toBe(false)
        }
      }
      expect(cover(g, 0, g.width)).toBeLessThan(PATCH_PEAK / 2)
      // The top and bottom rows (the edges across the wipe) are sparser than the middle rows.
      expect(cover(g, 0, g.width, 0, 6) + cover(g, 0, g.width, g.height - 6, g.height)).toBeLessThan(2 * cover(g, 0, g.width, 9, g.height - 9) + 0.001)
    }
  })

  it('trails a patch off in the direction of the wipe: one end clearly denser than the other', () => {
    let trailing = 0
    for (let seed = 1; seed <= 40; seed++) {
      const g = markGrid('patch', 44, 26, seed)
      const left = cover(g, 0, 15)
      const right = cover(g, 29, 44)
      if (Math.max(left, right) > 1.5 * Math.min(left, right)) trailing++
    }
    expect(trailing).toBeGreaterThanOrEqual(34)
  })

  it('draws a chalk line by hand: dry gaps at irregular places (never regular dashes), thicker where it pressed', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const g = strokeGrid([[2, 10], [238, 10]], 240, 20, seed)
      // Along the line: the lengths of the drawn stretches and of the gaps between them.
      const runs: number[] = []
      const gaps: number[] = []
      let run = 0
      let gap = 0
      let thick = 0
      for (let x = 2; x <= 238; x++) {
        const on = at(g, x, 10) !== TRANSPARENT
        if (at(g, x, 11) !== TRANSPARENT || at(g, x, 9) !== TRANSPARENT) thick++
        if (on) {
          if (gap) gaps.push(gap)
          gap = 0
          run++
        } else {
          if (run) runs.push(run)
          run = 0
          gap++
        }
      }
      expect(gaps.length, `seed ${seed}`).toBeGreaterThan(2)
      // Irregular: many different stretch lengths, not one dash repeated.
      expect(new Set(runs).size, `seed ${seed}`).toBeGreaterThanOrEqual(4)
      // Uneven pressure: thicker in places, never all along.
      expect(thick, `seed ${seed}`).toBeGreaterThan(5)
      expect(thick, `seed ${seed}`).toBeLessThan(200)
    }
  })

  it('draws the spiral as one chalk line partly rubbed out, with the eraser\'s dust', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const g = markGrid('spiral', 84, 67, seed)
      expect(colorsUsed(g)).toEqual(new Set(['muted', 'surface']))
    }
  })
})
