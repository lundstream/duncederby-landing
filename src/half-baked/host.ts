/**
 * The Host: the demo's fictional opponent. Pure functions, so they work in the browser and tests.
 *
 * His cut is chosen once per cake, from the cake's seed alone: not from the pointer, the input
 * method, earlier results or the visit's score, and it never changes. It is scored from the pixels
 * of the cake that is shown, exactly like the visitor's (splitAt and judgeCut).
 *
 * Most of his cuts are plausible near-middle cuts, a few are excellent (he can be exactly right)
 * and a few are embarrassing misses. Which kind a cake gets is rolled from the seed, then a column
 * boundary of that kind is picked from the seed too.
 */
import { createRng } from '../profile/rng.ts'
import { bestCut, splitAt, type Cake } from './cake.ts'
import { judgeCut, type CutResult } from './scoring.ts'

export type HostCutKind = 'excellent' | 'near' | 'miss'

/** Chances of each kind, in percent (they sum to 100). */
export const HOST_CUT_ODDS: Readonly<Record<HostCutKind, number>> = { excellent: 15, near: 70, miss: 15 }

/**
 * The kinds by displayed split: the difference between the two percentages (always even).
 * Excellent: 49/51 or better (Almost 50/50 and Perfect 50/50 included). Near the middle: 48/52 to
 * 44/56. An embarrassing miss: 35/65 to 15/85.
 */
export const HOST_CUT_BANDS: Readonly<Record<HostCutKind, { minDiff: number; maxDiff: number }>> = {
  excellent: { minDiff: 0, maxDiff: 2 },
  near: { minDiff: 4, maxDiff: 12 },
  miss: { minDiff: 30, maxDiff: 70 },
}

/** What the Host says before the cut. One per cake, from the seed. */
export const HOST_BRAGS = ["Mine's dead center.", 'Perfect. Obviously.', 'Watch and learn.'] as const

export interface HostCut {
  /** Column boundary of his cut. */
  cut: number
  kind: HostCutKind
  result: CutResult
}

const hostRng = (seed: number) => createRng((seed ^ 0x4057_c0de) >>> 0)

/** The kind of cut the Host makes on a cake, from its seed. */
export function hostCutKind(seed: number, odds = HOST_CUT_ODDS): HostCutKind {
  const roll = hostRng(seed).int(0, 99)
  if (roll < odds.excellent) return 'excellent'
  if (roll < odds.excellent + odds.near) return 'near'
  return 'miss'
}

/** The Host's cut on a cake. The same cake always gets the same cut. */
export function hostCut(cake: Cake, odds = HOST_CUT_ODDS, bands = HOST_CUT_BANDS): HostCut {
  const rng = hostRng(cake.seed)
  rng.int(0, 99) // the kind's roll (hostCutKind)
  const kind = hostCutKind(cake.seed, odds)
  const band = bands[kind]
  const candidates: number[] = []
  let nearest = 1
  let nearestGap = Number.POSITIVE_INFINITY
  for (let c = 1; c < cake.width; c++) {
    const { left, right } = splitAt(cake, c)
    const r = judgeCut(left, right)
    const diff = Math.abs(r.leftPct - r.rightPct)
    if (diff >= band.minDiff && diff <= band.maxDiff) candidates.push(c)
    // If no boundary of this kind exists, the one closest to the band is used.
    const gap = diff < band.minDiff ? band.minDiff - diff : diff > band.maxDiff ? diff - band.maxDiff : 0
    if (gap < nearestGap) {
      nearestGap = gap
      nearest = c
    }
  }
  // Half of his excellent cuts are the best cut on the cake, so he can be exactly right.
  const best = kind === 'excellent' && rng.int(0, 1) === 0 ? bestCut(cake).cut : null
  const cut = best ?? (candidates.length ? rng.pick(candidates) : nearest)
  const { left, right } = splitAt(cake, cut)
  return { cut, kind, result: judgeCut(left, right) }
}

/** The Host's brag for a cake. */
export function hostBrag(seed: number): string {
  const rng = createRng((seed ^ 0xb4a6_0001) >>> 0)
  return rng.pick(HOST_BRAGS)
}
