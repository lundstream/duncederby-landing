import { describe, expect, it } from 'vitest'
import { generateCake, splitAt } from '../half-baked/cake.ts'
import { cakeTransform, discOnCake, edibleRuns, placeOrnaments } from '../half-baked/painted-geometry.ts'
import { judgeDuel } from '../half-baked/duel.ts'
import { judgeCut } from '../half-baked/scoring.ts'
import { opponent } from './opponent.ts'
import { splits } from './splits.ts'

describe('painted duel', () => {
  it('distinguishes almost even from exact and explains rounding collisions', () => {
    const exact = judgeCut(3000,3000)
    const near = judgeCut(2999,3001)
    expect(splits(judgeDuel(near,exact)).note).toContain('Closer before rounding')
    expect(splits(judgeDuel(near,near)).note).toBe('')
    expect(splits(judgeDuel(exact,exact)).note).toContain('Perfect split')
    expect(splits(judgeDuel(judgeCut(2000,4000),near)).you).toBe('33.3% / 66.7%')
  })

  it.each([4,45,11,4242,125])('paints exactly the mask with inset ornaments for seed %i',seed => {
    const cake = generateCake(seed)
    const first = opponent(cake)
    const t = cakeTransform(cake,500,500,7)
    const mask = new Uint8Array(cake.mask.length)
    for (const {x,y,w} of edibleRuns(cake,t)) {
      const start = ((y-t.oy)*cake.width+x-t.ox)/7
      mask.fill(1,start,start+w/7)
    }
    expect(mask).toEqual(cake.mask)
    const {berries,rosettes} = placeOrnaments(cake)
    for (const {x,y,r} of [...berries,...rosettes]) expect(discOnCake(cake,x,y,r)).toBe(true)
    for(let i=1;i<cake.width;i++) {
      const {left,right} = splitAt(cake,i)
      expect(splits(judgeDuel(judgeCut(left,right),first.result)).you).toBeTruthy()
    }
    expect(opponent(cake)).toEqual(first)
  })
})
