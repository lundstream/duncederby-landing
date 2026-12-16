import type { DuelResult } from '../half-baked/duel.ts'
import type { CutResult } from '../half-baked/scoring.ts'

export function splits({you,host,winner}:DuelResult) {
  const small = (r:CutResult) => Math.round(Math.min(r.left,r.right)*1000/r.total)
  const label = (r:CutResult) => {
    const n = r.left<=r.right ? small(r) : 1000-small(r)
    return (n/10).toFixed(1)+'% / '+((1000-n)/10).toFixed(1)+'%'
  }
  const note = winner && small(you)===small(host) ? ' Closer before rounding.' :
    you.exact ? ' Perfect split!' : ''
  return {you:label(you),host:label(host),note}
}
