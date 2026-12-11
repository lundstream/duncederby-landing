import { describe, expect, it } from 'vitest'
import { STROKES_WIDTH, TALLY_STROKES_MAX, Tally, showsFigures, tallyStrokes, tallyText } from './tally.ts'

describe('the tally', () => {
  it('starts empty and counts one stroke for the winner of each cake, none for a dead heat', () => {
    const t = new Tally()
    expect(t.score).toEqual({ you: 0, host: 0 })
    t.record('you')
    t.record('host')
    t.record(null)
    // A visitor win, a Host win and a dead heat read 1 and 1.
    expect(t.score).toEqual({ you: 1, host: 1 })
    expect(tallyText(t.score)).toBe('You 1, Host 1.')
    t.record('you')
    expect(tallyText(t.score)).toBe('You 2, Host 1.')
  })

  it('groups strokes in fives: four upright, the fifth across them', () => {
    const five = tallyStrokes(5)
    expect(five).toHaveLength(5)
    for (const s of five.slice(0, 4)) expect(s[0]).toBe(s[2])
    const across = five[4] as [number, number, number, number]
    expect(across[0]).toBeLessThan(five[0]![0])
    expect(across[2]).toBeGreaterThan(five[3]![0])
    expect(tallyStrokes(6)[5]![0]).toBeGreaterThan(across[2])
  })

  it('never gets wider: fifteen strokes fit, and past fifteen it shows figures', () => {
    const all = tallyStrokes(TALLY_STROKES_MAX)
    expect(all).toHaveLength(15)
    for (const s of all) expect(Math.max(s[0], s[2])).toBeLessThan(STROKES_WIDTH)
    expect(tallyStrokes(40)).toHaveLength(15)
    expect(showsFigures({ you: 15, host: 3 })).toBe(false)
    expect(showsFigures({ you: 16, host: 3 })).toBe(true)
    expect(showsFigures({ you: 2, host: 16 })).toBe(true)
  })
})
