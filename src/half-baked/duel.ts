/**
 * The duel: the visitor's cut against the Host's, on the same cake. Pure functions.
 *
 * Each cut is scored by its imbalance: the absolute difference between its left and right pixel
 * counts. Lower wins. Equal imbalances are a dead heat, mirrored cuts at different columns
 * included. The splits are shown with the existing formatter (splitParts), and when both splits
 * look equally good on screen but the imbalances differ, a short explanation gives the real
 * difference.
 */
import { resultSentence, splitParts, type CutResult } from './scoring.ts'

export type Winner = 'you' | 'host' | null

export interface DuelResult {
  you: CutResult
  host: CutResult
  /** |left - right| in pixels: each cut's score. Lower wins. */
  youImbalance: number
  hostImbalance: number
  /** Who wins; null is a dead heat. */
  winner: Winner
  /** Both splits look equally good on screen (the same distance from 50/50, both exact or neither). */
  looksEven: boolean
  /** The real difference, only when the splits look equally good but the imbalances differ. */
  explanation: string | null
  /** The one verdict line: "The Host wears the cap.", "The cap is yours." or "Dead heat." */
  verdict: string
}

export const VERDICTS = {
  you: 'The Host wears the cap.',
  host: 'The cap is yours.',
  tie: 'Dead heat.',
} as const

/** The score of a cut: how many pixels one half has more than the other. */
export function imbalance(r: CutResult): number {
  return Math.abs(r.left - r.right)
}

/** How far the shown split is from 50/50, in percentage points (0 for 50/50, almost or exact). */
function shownGap(r: CutResult): number {
  return Math.abs(r.leftPct - r.rightPct)
}

const pixels = (n: number): string => `${n} ${n === 1 ? 'pixel' : 'pixels'}`

export function judgeDuel(you: CutResult, host: CutResult): DuelResult {
  if (you.total !== host.total) throw new RangeError(`Both cuts must be on the same cake (${you.total} and ${host.total} pixels)`)
  const youImbalance = imbalance(you)
  const hostImbalance = imbalance(host)
  const winner: Winner = youImbalance < hostImbalance ? 'you' : hostImbalance < youImbalance ? 'host' : null
  const looksEven = shownGap(you) === shownGap(host) && you.exact === host.exact
  const margin = Math.abs(youImbalance - hostImbalance)
  const explanation =
    looksEven && winner !== null
      ? winner === 'you'
        ? `Your cut was closer by ${pixels(margin)} of imbalance.`
        : `The Host's cut was closer by ${pixels(margin)} of imbalance.`
      : null
  const verdict = winner === 'you' ? VERDICTS.you : winner === 'host' ? VERDICTS.host : VERDICTS.tie
  return { you, host, youImbalance, hostImbalance, winner, looksEven, explanation, verdict }
}

/** The split as shown in the result panel: the formatter's main part ("48 / 52", "Almost 50/50"). */
export function panelSplit(r: CutResult): string {
  return splitParts(r).main
}

/** The panel in one line, as read aloud and checked: "YOU 48 / 52 · HOST 81 / 19". */
export function panelLine(d: DuelResult): string {
  return `YOU ${panelSplit(d.you)} · HOST ${panelSplit(d.host)}`
}

/** Who was closer, in one sentence. */
export function winnerSentence(d: DuelResult): string {
  if (d.winner === 'you') return 'Your cut was closer: the Host wears the cap.'
  if (d.winner === 'host') return "The Host's cut was closer: the cap is yours."
  return 'Dead heat: both cuts are exactly as close, and nobody gets the cap.'
}

/**
 * The whole outcome for screen readers, in one update when the cut is made: both cuts, the
 * winner, the explanation if there is one, and the Judge's reaction.
 */
export function duelSentence(d: DuelResult, reaction: string): string {
  return [resultSentence(d.you), resultSentence(d.host, 'The Host'), winnerSentence(d), d.explanation, reaction].filter(Boolean).join(' ')
}

/** The text under "How it's scored". */
export function duelDetail(d: DuelResult): string[] {
  const line = (who: string, r: CutResult, n: number): string => `${who}: ${pixels(r.left)} left, ${pixels(r.right)} right, ${n} apart.`
  return [
    'Each cut is scored by how many pixels separate its two halves. Fewer wins; the same number is a dead heat.',
    line('Your cut', d.you, d.youImbalance),
    line("The Host's cut", d.host, d.hostImbalance),
  ]
}
