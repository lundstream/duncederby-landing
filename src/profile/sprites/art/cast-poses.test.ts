import { describe, expect, it } from 'vitest'
import { TRANSPARENT, colorIndex, colorNameAt, colorsUsed, type PixelGrid } from '../grid.ts'
import { spriteEntry } from '../manifest.ts'
import { host48, judge48 } from './cast.ts'
import { HOST_CAP_AT, hostCap, hostFingerDown, judgeSignUp, patchGrid } from './cast-poses.ts'

const at = (g: PixelGrid, x: number, y: number): number => (x < 0 || y < 0 || x >= g.width || y >= g.height ? TRANSPARENT : (g.data[y * g.width + x] as number))
const diff = (a: PixelGrid, b: PixelGrid): Array<[number, number]> => {
  const out: Array<[number, number]> = []
  for (let y = 0; y < Math.max(a.height, b.height); y++) for (let x = 0; x < Math.max(a.width, b.width); x++) if (at(a, x, y) !== at(b, x, y)) out.push([x, y])
  return out
}

describe('patching imported art', () => {
  it('keeps, clears and paints pixels, and rejects a patch outside the pose', () => {
    const base = patchGrid(host48, [])
    expect(base.data).toEqual(host48.data)
    const g = patchGrid(host48, [{ at: { x: 0, y: 0 }, rows: ['.-#'] }])
    expect(at(g, 0, 0)).toBe(at(host48, 0, 0))
    expect(at(g, 1, 0)).toBe(TRANSPARENT)
    expect(at(g, 2, 0)).toBe(colorIndex('outline'))
    expect(() => patchGrid(host48, [{ at: { x: 32, y: 0 }, rows: ['##'] }])).toThrowError(/outside/)
  })
})

describe('the cap on the Host', () => {
  it('is the logo cap in the cast style: paper, its shade, the red band and an outline', () => {
    expect([...colorsUsed(hostCap)].sort()).toEqual(['danger', 'outline', 'paper', 'paper-shade'])
  })

  it('meets his hair with a paper-shade edge, not an outline', () => {
    const bottom = hostCap.height - 1
    const edge: string[] = []
    for (let x = 0; x < hostCap.width; x++) {
      const v = at(hostCap, x, bottom)
      if (v !== TRANSPARENT) edge.push(colorNameAt(v) as string)
    }
    expect(edge.length).toBeGreaterThanOrEqual(12)
    expect(new Set(edge)).toEqual(new Set(['paper-shade']))
    // Every pixel of that edge lies on his hair or its outline (the top of his head).
    const hair = new Set([colorIndex('cake-shade'), colorIndex('outline')])
    let onHair = 0
    for (let x = 0; x < hostCap.width; x++) {
      if (at(hostCap, x, bottom) === TRANSPARENT) continue
      const under = at(host48, HOST_CAP_AT.x + x, HOST_CAP_AT.y + bottom)
      if (hair.has(under)) onHair++
    }
    expect(onHair).toBe(edge.length)
  })

  it('sits on the crown and never covers his face', () => {
    const skin = colorIndex('paper')
    for (let y = 0; y < hostCap.height; y++) {
      for (let x = 0; x < hostCap.width; x++) {
        if (at(hostCap, x, y) === TRANSPARENT) continue
        expect(at(host48, HOST_CAP_AT.x + x, HOST_CAP_AT.y + y)).not.toBe(skin)
      }
    }
    // Most of the cap stands above his head: it is a hat, not a helmet.
    expect(-HOST_CAP_AT.y).toBeGreaterThanOrEqual(hostCap.height - 4)
  })
})

describe('the Host lowers his finger', () => {
  it('moves only the pointing finger, by exactly one row', () => {
    expect([hostFingerDown.width, hostFingerDown.height]).toEqual([host48.width, host48.height])
    const changed = diff(host48, hostFingerDown)
    expect(changed.length).toBeGreaterThan(0)
    for (const [x, y] of changed) {
      expect(x).toBeGreaterThanOrEqual(29)
      expect(y).toBeGreaterThanOrEqual(22)
      expect(y).toBeLessThanOrEqual(25)
    }
    // The fingertip's skin is one row lower than before.
    const skin = colorIndex('paper')
    const tipRow = (g: PixelGrid): number => {
      for (let y = 0; y < g.height; y++) if (at(g, 31, y) === skin) return y
      return -1
    }
    expect(tipRow(hostFingerDown)).toBe(tipRow(host48) + 1)
  })
})

describe('the Judge lifts his sign', () => {
  it('keeps his head, his other side and his legs as imported', () => {
    for (let y = 0; y < judge48.height; y++) {
      for (let x = 0; x <= 20; x++) expect(at(judgeSignUp, x, y), `${x},${y}`).toBe(at(judge48, x, y))
    }
  })

  it('holds a blank sign up beside his face, and none at his hip', () => {
    const ink = colorIndex('ink')
    const rows = (g: PixelGrid, x0: number): number[] => {
      const found = new Set<number>()
      for (let y = 0; y < g.height; y++) for (let x = x0; x < g.width; x++) if (at(g, x, y) === ink) found.add(y)
      return [...found]
    }
    // The imported sign hangs at his hip (rows 38 to 42); the lifted one is beside his face.
    expect(rows(judge48, 23).filter((y) => y >= 38)).toEqual([38, 39, 40, 41, 42])
    // From column 31 only the sign is white (the raised sleeve reaches column 29).
    const lifted = rows(judgeSignUp, 31)
    expect(lifted.length).toBeGreaterThanOrEqual(5)
    expect(Math.max(...lifted)).toBeLessThan(18)
    expect(rows(judgeSignUp, 23).filter((y) => y > 30)).toEqual([])
    // Blank: inside its border only white and its shade, no writing.
    const signColors = new Set<string>()
    for (let y = 9; y <= 14; y++) for (let x = 29; x <= 35; x++) signColors.add(colorNameAt(at(judgeSignUp, x, y)) as string)
    expect([...signColors].sort()).toEqual(['ink', 'paper-shade'])
  })
})

describe('the poses in the manifest', () => {
  it('lists the poses as derived and the cap as code-drawn', () => {
    expect(spriteEntry('host-48-finger-down')).toMatchObject({ placeholder: hostFingerDown, origin: 'derived' })
    expect(spriteEntry('judge-48-sign-up')).toMatchObject({ placeholder: judgeSignUp, origin: 'derived' })
    expect(spriteEntry('host-cap').placeholder).toBe(hostCap)
  })
})
