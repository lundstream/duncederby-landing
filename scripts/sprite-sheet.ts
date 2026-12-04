/**
 * Renders every sprite in the manifest, in all three palettes, to one PNG for review.
 *
 *   node --experimental-strip-types scripts/sprite-sheet.ts [out.png] [scale]
 *
 * Each palette is one band; sprites are laid out left to right in manifest order on the stage
 * color, at a whole-number scale (default 4), with a 1-pixel gap grid. Also prints the ids in order.
 */
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { hexToRgb } from '../src/profile/color.ts'
import { PALETTE_IDS, PALETTES, resolveColor } from '../src/profile/palettes.ts'
import { renderRgba } from '../src/profile/sprites/grid.ts'
import type { PixelGrid } from '../src/profile/sprites/grid.ts'
import { SPRITES, resolveSprite } from '../src/profile/sprites/manifest.ts'
import { avatarParts, composeAvatar } from '../src/profile/sprites/viewer-avatar.ts'

const require = createRequire(import.meta.url)
const { PNG } = require('pngjs') as typeof import('pngjs')

const out = process.argv[2] ?? 'sprite-sheet.png'
const scale = Number(process.argv[3] ?? 4)
const maxWidth = 1400 / scale

// Every manifest sprite, then twelve composed viewer avatars.
const grids: PixelGrid[] = [
  ...SPRITES.map((s) => s.placeholder),
  ...Array.from({ length: 12 }, (_, i) => composeAvatar(avatarParts(i + 1), (id) => resolveSprite(id))),
]

// Simple shelf packing in virtual pixels.
const pad = 4
const placements: Array<{ x: number; y: number; i: number }> = []
let x = pad
let y = pad
let shelf = 0
grids.forEach((g, i) => {
  if (x + g.width + pad > maxWidth) {
    x = pad
    y += shelf + pad
    shelf = 0
  }
  placements.push({ x, y, i })
  x += g.width + pad
  shelf = Math.max(shelf, g.height)
})
const bandH = y + shelf + pad
const bandW = Math.ceil(maxWidth)
const W = bandW * scale
const H = bandH * PALETTE_IDS.length * scale
const png = new PNG({ width: W, height: H })

PALETTE_IDS.forEach((id, band) => {
  const p = PALETTES[id]
  const [br, bg, bb] = hexToRgb(resolveColor(p, 'stage'))
  for (let yy = 0; yy < bandH * scale; yy++) {
    for (let xx = 0; xx < W; xx++) {
      const o = ((band * bandH * scale + yy) * W + xx) * 4
      png.data[o] = br
      png.data[o + 1] = bg
      png.data[o + 2] = bb
      png.data[o + 3] = 255
    }
  }
  for (const pl of placements) {
    const g = grids[pl.i] as PixelGrid
    const rgba = renderRgba(g, p)
    for (let sy = 0; sy < g.height; sy++) {
      for (let sx = 0; sx < g.width; sx++) {
        const s = (sy * g.width + sx) * 4
        if (rgba[s + 3] === 0) continue
        for (let dy = 0; dy < scale; dy++) {
          for (let dx = 0; dx < scale; dx++) {
            const o = (((band * bandH + pl.y + sy) * scale + dy) * W + (pl.x + sx) * scale + dx) * 4
            png.data[o] = rgba[s] as number
            png.data[o + 1] = rgba[s + 1] as number
            png.data[o + 2] = rgba[s + 2] as number
            png.data[o + 3] = 255
          }
        }
      }
    }
  }
})

writeFileSync(out, PNG.sync.write(png))
console.log(`wrote ${out} (${W}x${H}); order: ${SPRITES.map((s) => s.id).join(', ')}`)
