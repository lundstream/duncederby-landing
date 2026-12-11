import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { hexToRgb } from '../color.ts'
import { PALETTES } from '../palettes.ts'
import { host48, judge48 } from './art/cast.ts'
import { colorsUsed, gridFromRows, renderRgba, type PixelGrid } from './grid.ts'
import { CAST_PALETTE, CAST_SOURCES, artModuleSource, gridFromPaletteArt, missingSources } from './import-art.ts'
import { spriteEntry } from './manifest.ts'
import type { RgbaImage } from './png-override.ts'

const require = createRequire(import.meta.url)
const { PNG } = require('pngjs') as typeof import('pngjs')

const chalkboard = PALETTES[CAST_PALETTE]
const repo = (rel: string): URL => new URL(`../../../${rel}`, import.meta.url)

function image(width: number, height: number, pixels: Array<[number, number, string, number?]>): RgbaImage {
  const data = new Uint8Array(width * height * 4)
  for (const [x, y, hex, alpha = 255] of pixels) data.set([...hexToRgb(hex), alpha], (y * width + x) * 4)
  return { width, height, data }
}

describe('importing palette art', () => {
  it('maps Chalkboard colors to their roles at the source size and keeps transparency', () => {
    const img = image(3, 2, [
      [0, 0, chalkboard.colors.outline],
      [2, 1, chalkboard.colors.ink],
    ])
    const g = gridFromPaletteArt('docs/reference/sprites/x.png', img, chalkboard)
    expect([g.width, g.height]).toEqual([3, 2])
    expect([...colorsUsed(g)].sort()).toEqual(['ink', 'outline'])
    expect(g.data[1]).toBe(255)
  })

  it('rejects a visible pixel outside Chalkboard and names the file and the color', () => {
    const img = image(2, 2, [
      [0, 0, chalkboard.colors.outline],
      [1, 1, '#ff00ff'],
    ])
    expect(() => gridFromPaletteArt('docs/reference/sprites/judge_48_chalkboard.png', img, chalkboard)).toThrowError(
      /judge_48_chalkboard\.png: colors outside the source palette \(Chalkboard\): #ff00ff \(1 px, first at 1,1\)/,
    )
  })

  it('rejects a color of another palette and partly transparent pixels', () => {
    expect(() => gridFromPaletteArt('a.png', image(1, 1, [[0, 0, PALETTES['party-paper'].colors.cake]]), chalkboard)).toThrowError(/a\.png: colors outside/)
    expect(() => gridFromPaletteArt('b.png', image(1, 1, [[0, 0, chalkboard.colors.cake, 40]]), chalkboard)).toThrowError(/b\.png: partly transparent/)
  })

  it('ignores the color of fully transparent pixels', () => {
    const g = gridFromPaletteArt('c.png', image(1, 1, [[0, 0, '#ff00ff', 0]]), chalkboard)
    expect(colorsUsed(g).size).toBe(0)
  })

  it('reports exactly which sources are missing', () => {
    const present = new Set([CAST_SOURCES[0]!.file])
    expect(missingSources(CAST_SOURCES, (f) => present.has(f)).map((s) => s.file)).toEqual(['docs/reference/sprites/judge_48_chalkboard.png'])
    expect(missingSources(CAST_SOURCES, () => true)).toEqual([])
  })

  it('writes a module whose rows parse back to the same grid', () => {
    const g = gridFromRows(['.#C', 'pir'])
    const src = artModuleSource([{ source: CAST_SOURCES[0]!, grid: g }], chalkboard, 'test')
    const rows = [...src.matchAll(/^ {4}'([^']*)',$/gm)].map((m) => m[1] as string)
    expect(gridFromRows(rows).data).toEqual(g.data)
    expect(src).toContain('export const host48 = gridFromRows(')
  })
})

describe('the committed cast', () => {
  it('is in the manifest at the source sizes', () => {
    expect(spriteEntry('host-48').placeholder).toBe(host48)
    expect(spriteEntry('judge-48').placeholder).toBe(judge48)
    expect([host48.width, host48.height]).toEqual([33, 48])
    expect([judge48.width, judge48.height]).toEqual([31, 47])
  })

  it('uses the roles of the source colors and nothing else', () => {
    // The Host's headset is light chalk: `muted` with a `plate` highlight (second import).
    expect([...colorsUsed(host48)].sort()).toEqual(['cake-shade', 'danger', 'muted', 'outline', 'paper', 'paper-shade', 'plate'])
    expect([...colorsUsed(judge48)].sort()).toEqual(['cake', 'cake-shade', 'ink', 'outline', 'paper', 'paper-shade'])
  })

  // Only where the source art is present (it is never committed): the derived grids, drawn in
  // Chalkboard, are the source PNGs pixel for pixel, transparency included.
  for (const [i, grid] of [host48, judge48].entries()) {
    const source = CAST_SOURCES[i]!
    it.skipIf(!existsSync(repo(source.file)))(`${source.id} matches ${source.file} pixel for pixel`, () => {
      const png = PNG.sync.read(readFileSync(repo(source.file)))
      expect([png.width, png.height]).toEqual([grid.width, grid.height])
      const drawn = renderRgba(grid as PixelGrid, chalkboard)
      for (let p = 0; p < grid.width * grid.height; p++) {
        const a = png.data[p * 4 + 3] as number
        expect(drawn[p * 4 + 3]).toBe(a)
        if (a) expect([...drawn.slice(p * 4, p * 4 + 3)]).toEqual([...png.data.subarray(p * 4, p * 4 + 3)])
      }
    })
  }
})
