import { describe, expect, it } from 'vitest'
import { bestCut, generateCake, splitAt } from './cake.ts'
import { HOST_BRAGS, HOST_CUT_BANDS, HOST_CUT_ODDS, hostBrag, hostCut, hostCutKind, type HostCutKind } from './host.ts'
import { judgeCut } from './scoring.ts'

/** The fixed set of cakes the distribution is reported for (docs/verification.md). */
export const HOST_SEEDS = Array.from({ length: 1000 }, (_, i) => i)

describe("the Host's cut", () => {
  it('is chosen once per cake, from its seed alone: the same cake always gets the same cut', () => {
    for (const seed of [0, 1, 4242, 402, 999_999]) {
      const a = hostCut(generateCake(seed))
      const b = hostCut(generateCake(seed))
      expect(b).toEqual(a)
      expect(hostCutKind(seed)).toBe(a.kind)
    }
  })

  it('is scored from the pixels of the cake that is shown, exactly like the visitor', () => {
    for (const seed of [3, 17, 4242]) {
      const cake = generateCake(seed)
      const h = hostCut(cake)
      const counts = splitAt(cake, h.cut)
      expect(h.result).toEqual(judgeCut(counts.left, counts.right))
      expect(h.cut).toBeGreaterThan(0)
      expect(h.cut).toBeLessThan(cake.width)
    }
  })

  it('makes many near-middle cuts, some excellent ones and some embarrassing misses, each of its kind', () => {
    const counts: Record<HostCutKind, number> = { excellent: 0, near: 0, miss: 0 }
    let inBand = 0
    let exactlyRight = 0
    for (const seed of HOST_SEEDS) {
      const cake = generateCake(seed)
      const h = hostCut(cake)
      counts[h.kind]++
      const diff = Math.abs(h.result.leftPct - h.result.rightPct)
      const band = HOST_CUT_BANDS[h.kind]
      if (diff >= band.minDiff && diff <= band.maxDiff) inBand++
      if (h.result.exact) exactlyRight++
      // Excellent means as good as a great cut on this cake can be shown.
      if (h.kind === 'excellent') expect(h.result.band).toBe('great')
      if (h.kind === 'miss') expect(h.result.band).toBe('terrible')
    }
    const n = HOST_SEEDS.length
    // All three kinds occur, roughly at their odds (15 / 70 / 15 percent).
    expect(counts.excellent / n).toBeGreaterThan(0.08)
    expect(counts.near / n).toBeGreaterThan(0.6)
    expect(counts.miss / n).toBeGreaterThan(0.08)
    expect(counts.excellent + counts.near + counts.miss).toBe(n)
    // Nearly always a cut of the rolled kind exists on the cake.
    expect(inBand / n).toBeGreaterThan(0.98)
    // The Host can be exactly right.
    expect(exactlyRight).toBeGreaterThan(0)
    expect(HOST_CUT_ODDS.excellent + HOST_CUT_ODDS.near + HOST_CUT_ODDS.miss).toBe(100)
  }, 120_000)

  it('is never better than the best cut on the cake', () => {
    for (const seed of HOST_SEEDS.slice(0, 200)) {
      const cake = generateCake(seed)
      const h = hostCut(cake)
      const best = splitAt(cake, bestCut(cake).cut)
      expect(Math.abs(h.result.left - h.result.right)).toBeGreaterThanOrEqual(Math.abs(best.left - best.right))
    }
  })
})

describe("the Host's brag", () => {
  it('is one of three short lines, the same for the same cake, and all three are used', () => {
    expect(HOST_BRAGS).toEqual(["Mine's dead center.", 'Perfect. Obviously.', 'Watch and learn.'])
    const seen = new Set<string>()
    for (let s = 0; s < 60; s++) {
      expect(hostBrag(s)).toBe(hostBrag(s))
      expect(HOST_BRAGS).toContain(hostBrag(s))
      seen.add(hostBrag(s))
    }
    expect(seen.size).toBe(3)
  })
})
