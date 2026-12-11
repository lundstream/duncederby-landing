/**
 * The visit's scoreboard: a chalk tally next to the cake, YOU and HOST, in groups of five strokes.
 * It lives in memory only (no storage of any kind) and starts empty on every visit.
 *
 * Exactly one update per cake played: a stroke for the winner, none for a dead heat. Past fifteen
 * on either side both rows show figures instead of strokes, so the tally never gets wider.
 */
import type { Winner } from '../half-baked/duel.ts'

/** Strokes are shown up to this many per side; beyond it both sides show figures. */
export const TALLY_STROKES_MAX = 15

export interface TallyScore {
  you: number
  host: number
}

export class Tally {
  you = 0
  host = 0

  /** Counts one cake: a stroke for the winner, nothing for a dead heat. Returns who scored. */
  record(winner: Winner): 'you' | 'host' | null {
    if (winner === 'you') this.you++
    else if (winner === 'host') this.host++
    return winner
  }

  get score(): TallyScore {
    return { you: this.you, host: this.host }
  }
}

/** The tally for assistive technology: "You 2, Host 1." */
export function tallyText(score: TallyScore): string {
  return `You ${score.you}, Host ${score.host}.`
}

/** Whether the tally shows figures instead of strokes. */
export function showsFigures(score: TallyScore): boolean {
  return score.you > TALLY_STROKES_MAX || score.host > TALLY_STROKES_MAX
}

/** Stroke size and spacing in virtual pixels. */
export const STROKE = { height: 9, step: 3, groupGap: 4 } as const

/** The width of the strokes for the most a row shows: three full groups. */
export const STROKES_WIDTH = 3 * (4 * STROKE.step + STROKE.groupGap)

/**
 * The strokes for `count` (at most TALLY_STROKES_MAX), as line segments [x0, y0, x1, y1] from the
 * row's top-left: four upright strokes, then the fifth across them, group after group.
 */
export function tallyStrokes(count: number): Array<[number, number, number, number]> {
  const n = Math.max(0, Math.min(TALLY_STROKES_MAX, Math.floor(count)))
  const out: Array<[number, number, number, number]> = []
  const groupW = 4 * STROKE.step + STROKE.groupGap
  for (let i = 0; i < n; i++) {
    const g = Math.floor(i / 5)
    const k = i % 5
    const x = g * groupW + 1
    if (k < 4) out.push([x + k * STROKE.step, 0, x + k * STROKE.step, STROKE.height - 1])
    else out.push([x - 1, STROKE.height - 2, x + 3 * STROKE.step + 1, 1])
  }
  return out
}
