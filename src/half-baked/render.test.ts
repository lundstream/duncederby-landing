import { describe, expect, it } from 'vitest'
import { colorIndex, TRANSPARENT } from '../profile/sprites/grid.ts'
import { generateCake, splitAt } from './cake.ts'
import { CAKE_COLORS, cakeColoredPixels, cakeGrid, pieceMasks, plateGrid, shadowGrid, wholeMask } from './render.ts'

const SEEDS = [1, 2, 3, 99, 12345, 777777]

describe('cake renderer: what you see is what is scored', () => {
  it.each(SEEDS)('seed %i: the drawn silhouette is exactly the scored pixel set', (seed) => {
    const cake = generateCake(seed)
    const g = cakeGrid(wholeMask(cake), seed)
    for (let i = 0; i < cake.mask.length; i++) {
      const drawn = g.data[i] !== TRANSPARENT
      expect(drawn, `pixel ${i}`).toBe(cake.mask[i] === 1)
    }
    expect(cakeColoredPixels(g)).toBe(cake.area)
  })

  it.each(SEEDS)('seed %i: every piece shows exactly its counted pixels, at every cut', (seed) => {
    const cake = generateCake(seed)
    for (let cut = 0; cut <= cake.width; cut += 7) {
      const { left, right } = pieceMasks(cake, cut)
      const counts = splitAt(cake, cut)
      expect(left.width === 0 ? 0 : cakeColoredPixels(cakeGrid(left, seed))).toBe(counts.left)
      expect(right.width === 0 ? 0 : cakeColoredPixels(cakeGrid(right, seed))).toBe(counts.right)
    }
  })

  it('draws the edge of every piece as crust, so the outline of a piece is its scored boundary', () => {
    const cake = generateCake(5)
    const { left } = pieceMasks(cake, Math.floor(cake.width / 2))
    const g = cakeGrid(left, 5)
    const crust = colorIndex('cake-shade')
    // The last column of the left piece is the cut face: every cake pixel there is crust.
    for (let y = 0; y < left.height; y++) {
      const i = y * left.width + left.width - 1
      if (left.data[i]) expect(g.data[i]).toBe(crust)
    }
  })

  it('puts the shadow only outside the cake and never in a cake color', () => {
    const cake = generateCake(8)
    const plate = plateGrid(cake)
    const shadow = shadowGrid(cake, plate)
    const cakeColors = new Set(CAKE_COLORS.map(colorIndex))
    let shadowPixels = 0
    for (let y = 0; y < shadow.height; y++) {
      for (let x = 0; x < shadow.width; x++) {
        const v = shadow.data[y * shadow.width + x] as number
        if (v === TRANSPARENT) continue
        shadowPixels++
        expect(cakeColors.has(v)).toBe(false)
        const cx = x + plate.offsetX
        const cy = y + plate.offsetY
        const onCake = cx >= 0 && cy >= 0 && cx < cake.width && cy < cake.height && cake.mask[cy * cake.width + cx] === 1
        expect(onCake).toBe(false)
        // Dithered: no two shadow pixels side by side.
        expect(shadow.data[y * shadow.width + x + 1] ?? TRANSPARENT).toBe(TRANSPARENT)
      }
    }
    expect(shadowPixels).toBeGreaterThan(20)
  })

  it('makes the plate big enough to hold the whole cake', () => {
    for (const seed of SEEDS) {
      const cake = generateCake(seed)
      const plate = plateGrid(cake)
      for (let y = 0; y < cake.height; y++) {
        for (let x = 0; x < cake.width; x++) {
          if (!cake.mask[y * cake.width + x]) continue
          const px = x - plate.offsetX
          const py = y - plate.offsetY
          expect(plate.grid.data[py * plate.grid.width + px]).not.toBe(TRANSPARENT)
        }
      }
    }
  })
})
