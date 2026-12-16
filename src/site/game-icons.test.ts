import { describe, expect, it } from 'vitest'
import { colorsUsed, TRANSPARENT } from '../profile/sprites/grid.ts'
import { GAME_ICON_IDS, GAME_ICONS } from './game-icons.ts'

describe('game icons', () => {
  it.each(GAME_ICON_IDS)('%s is 16 x 16 and uses no text or background colors', (id) => {
    const g = GAME_ICONS[id]
    expect([g.width, g.height]).toEqual([16, 16])
    const used = colorsUsed(g)
    for (const forbidden of ['ink', 'surface', 'bg'] as const) expect(used.has(forbidden)).toBe(false)
    expect(used.size).toBeGreaterThanOrEqual(2)
  })

  it.each(GAME_ICON_IDS)('%s has no isolated single pixel', (id) => {
    const g = GAME_ICONS[id]
    const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < g.width && y < g.height && g.data[y * g.width + x] !== TRANSPARENT
    const lonely: string[] = []
    for (let y = 0; y < g.height; y++) {
      for (let x = 0; x < g.width; x++) {
        if (!solid(x, y)) continue
        let near = false
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && solid(x + dx, y + dy)) near = true
        if (!near) lonely.push(`${x},${y}`)
      }
    }
    expect(lonely).toEqual([])
  })

  it('are eight different drawings', () => {
    const keys = GAME_ICON_IDS.map((id) => GAME_ICONS[id].data.join())
    expect(new Set(keys).size).toBe(GAME_ICON_IDS.length)
  })
})
