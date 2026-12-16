import { generateCake, bestCut, splitAt } from '../src/half-baked/cake.ts'
import { hostCut } from '../src/half-baked/host.ts'
import { opponent } from '../src/site/opponent.ts'
import { judgeDuel } from '../src/half-baked/duel.ts'
import { judgeCut } from '../src/half-baked/scoring.ts'

const scores = {}
for (let seed=1;seed<=10000;seed++) {
  const cake = generateCake(seed)
  const best = bestCut(cake).cut, mid = Math.floor(cake.width/2)
  const direction = Math.sign(mid-best) || 1
  const strategies = {mid,half:Math.round((mid+best)/2),two:best+2*direction,four:best+4*direction,best}
  for (const profile of [hostCut,opponent]) {
    const host = profile(cake).result
    for (const [name,cut] of Object.entries(strategies)) {
      const row = scores[profile.name+' '+name] ??= {you:0,tie:0,host:0}
      const {left,right} = splitAt(cake,cut)
      row[judgeDuel(judgeCut(left,right),host).winner ?? 'tie']++
    }
  }
}
console.table(scores)
