import { describe, expect, it } from 'vitest'
import { colorsUsed, flipX, TRANSPARENT, type PixelGrid } from '../profile/sprites/grid.ts'
import { CHALK_COLORS, DOODLE_KINDS, LEDGE_HEIGHT, SLOT, gapGrid, ledgeGrid, marginGrid, slotDoodles } from './chalk.ts'

const rows = (g: PixelGrid, from: number, to: number): number[] => [...g.data.subarray(from * g.width, to * g.width)]
const drawnCount = (g: PixelGrid): number => g.data.filter((v) => v !== TRANSPARENT).length

describe('the used chalkboard', () => {
  it('draws margins and gaps in the quiet tones only: chalk dust and the lighter board green', () => {
    for (const g of [marginGrid('left', 90, 2400), marginGrid('right', 50, 1800), gapGrid(2, 300, 28, 4)]) {
      for (const c of colorsUsed(g)) expect(CHALK_COLORS).toContain(c)
      expect(drawnCount(g)).toBeGreaterThan(0)
    }
  })

  it('is the same for the same size, and keeps everything above in place when the page grows', () => {
    expect(marginGrid('left', 80, 1000).data).toEqual(marginGrid('left', 80, 1000).data)
    const short = marginGrid('left', 80, 1000)
    const long = marginGrid('left', 80, 1400)
    const whole = Math.floor(1000 / SLOT) * SLOT
    expect(rows(long, 0, whole)).toEqual(rows(short, 0, whole))
  })

  it('is neither tiled nor mirrored: every slot differs, and the two sides are not mirror images', () => {
    const g = marginGrid('right', 100, SLOT * 40)
    const slots = Array.from({ length: 40 }, (_, s) => rows(g, s * SLOT, (s + 1) * SLOT).join(','))
    expect(new Set(slots).size).toBe(40)
    const left = marginGrid('left', 100, SLOT * 12)
    const right = marginGrid('right', 100, SLOT * 12)
    expect(left.data).not.toEqual(right.data)
    expect(left.data).not.toEqual(flipX(right).data)
  })

  it('uses every kind of mark: scribbles, arrows, cut lines, cakes with a wrong cut, crooked circles, scales, parcels, smudges and wipes', () => {
    const kinds = new Set<string>()
    for (let s = 0; s < 80; s++) for (const d of slotDoodles(s % 2 ? 'left' : 'right', s, 100)) kinds.add(d.kind)
    expect([...kinds].sort()).toEqual([...DOODLE_KINDS].sort())
  })

  it('draws more and larger marks the wider the margin, none in a margin too narrow for one', () => {
    const per = (w: number): number => Array.from({ length: 30 }, (_, s) => slotDoodles('left', s, w).length).reduce((a, b) => a + b, 0)
    expect(per(120)).toBeGreaterThan(per(70))
    expect(per(70)).toBeGreaterThan(per(30))
    expect(slotDoodles('left', 3, 10)).toEqual([])
    const size = (w: number): number => {
      const all = Array.from({ length: 30 }, (_, s) => slotDoodles('left', s, w)).flat()
      return all.reduce((a, d) => a + d.box.w, 0) / all.length
    }
    expect(size(120)).toBeGreaterThan(size(40))
  })

  it('keeps each mark inside its slot and inside the margin', () => {
    for (const w of [30, 64, 128]) {
      for (let s = 0; s < 40; s++) {
        for (const d of slotDoodles('left', s, w)) {
          expect(d.box.x).toBeGreaterThanOrEqual(0)
          expect(d.box.x + d.box.w).toBeLessThanOrEqual(w)
          expect(d.box.y).toBeGreaterThanOrEqual(s * SLOT)
          expect(d.box.y + d.box.h).toBeLessThanOrEqual((s + 1) * SLOT)
        }
      }
    }
  })

  it('lays a chalk ledge along the bottom: wood, an eraser and sticks of chalk', () => {
    const g = ledgeGrid(400)
    expect([g.width, g.height]).toEqual([400, LEDGE_HEIGHT])
    const used = colorsUsed(g)
    for (const c of ['cake-shade', 'paper-shade', 'outline', 'muted', 'cake', 'ink', 'primary', 'secondary'] as const) expect(used.has(c)).toBe(true)
    // The ledge runs the whole width.
    for (let x = 0; x < g.width; x++) expect(g.data[15 * g.width + x]).not.toBe(TRANSPARENT)
  })
})
