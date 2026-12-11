import { describe, expect, it } from 'vitest'
import { VERDICTS, duelDetail, duelSentence, imbalance, judgeDuel, panelLine } from './duel.ts'
import { judgeCut, splitParts } from './scoring.ts'

describe('the duel', () => {
  it('scores each cut by its imbalance; the lower wins and the Host wears the cap', () => {
    const d = judgeDuel(judgeCut(2400, 2600), judgeCut(3888, 1112))
    expect([d.youImbalance, d.hostImbalance]).toEqual([200, 2776])
    expect(d.winner).toBe('you')
    expect(d.verdict).toBe('The Host wears the cap.')
    expect(panelLine(d)).toBe('YOU 48 / 52 · HOST 78 / 22')
    expect(d.explanation).toBeNull()
  })

  it('gives the cap to the visitor when the Host was closer', () => {
    const d = judgeDuel(judgeCut(1550, 3450), judgeCut(2490, 2510))
    expect(d.winner).toBe('host')
    expect(d.verdict).toBe('The cap is yours.')
    expect(panelLine(d)).toBe('YOU 31 / 69 · HOST Almost 50/50')
  })

  it('calls mirrored cuts at different columns a dead heat, and so are identical cuts', () => {
    const mirrored = judgeDuel(judgeCut(2600, 2400), judgeCut(2400, 2600))
    expect(mirrored.winner).toBeNull()
    expect(mirrored.verdict).toBe('Dead heat.')
    expect(mirrored.explanation).toBeNull()
    const same = judgeDuel(judgeCut(2600, 2400), judgeCut(2600, 2400))
    expect(same.winner).toBeNull()
    expect(same.verdict).toBe(VERDICTS.tie)
    const perfect = judgeDuel(judgeCut(2500, 2500), judgeCut(2500, 2500))
    expect(perfect.winner).toBeNull()
  })

  it('explains the real difference when both splits look equally good but one is closer', () => {
    // Both read "Almost 50/50"; the visitor is 2 pixels of imbalance closer.
    const you = judgeDuel(judgeCut(2499, 2501), judgeCut(2502, 2498))
    expect(splitParts(you.you).main).toBe(splitParts(you.host).main)
    expect(you.looksEven).toBe(true)
    expect(you.winner).toBe('you')
    expect(you.explanation).toBe('Your cut was closer by 2 pixels of imbalance.')
    // Both read 48 / 52 (mirrored on screen: 52 / 48); the Host is 2 pixels closer. On one cake
    // imbalances always differ by an even number (each has the parity of the total).
    const host = judgeDuel(judgeCut(2400, 2599), judgeCut(2598, 2401))
    expect([splitParts(host.you).main, splitParts(host.host).main]).toEqual(['48 / 52', '52 / 48'])
    expect([you.looksEven, host.looksEven]).toEqual([true, true])
    expect(host.winner).toBe('host')
    expect(host.explanation).toBe("The Host's cut was closer by 2 pixels of imbalance.")
  })

  it('needs no explanation when the shown splits already tell who was closer', () => {
    const exactVsAlmost = judgeDuel(judgeCut(2500, 2500), judgeCut(2499, 2501))
    expect(exactVsAlmost.looksEven).toBe(false)
    expect(exactVsAlmost.winner).toBe('you')
    expect(exactVsAlmost.explanation).toBeNull()
    expect(panelLine(exactVsAlmost)).toBe('YOU Perfect 50/50 · HOST Almost 50/50')
    const apart = judgeDuel(judgeCut(2450, 2550), judgeCut(2400, 2600))
    expect(apart.explanation).toBeNull()
  })

  it('never compares cuts on different cakes', () => {
    expect(() => judgeDuel(judgeCut(10, 10), judgeCut(10, 11))).toThrowError(/same cake/)
  })

  it('tells screen readers both splits, the winner and the reaction in one sentence', () => {
    const d = judgeDuel(judgeCut(2400, 2600), judgeCut(3888, 1112))
    const s = duelSentence(d, 'A respectable cut with a visible lean.')
    expect(s).toBe(
      'You cut 48/52, the right half is heavier: 2600 pixels against 2400. The Host cut 78/22, the left half is heavier: 3888 pixels against 1112. Your cut was closer: the Host wears the cap. A respectable cut with a visible lean.',
    )
    const tie = duelSentence(judgeDuel(judgeCut(2600, 2400), judgeCut(2400, 2600)), 'x')
    expect(tie).toContain('Dead heat')
  })

  it('shows both cuts behind "How it\'s scored"', () => {
    const d = judgeDuel(judgeCut(2400, 2600), judgeCut(3888, 1112))
    expect(duelDetail(d)).toEqual([
      'Each cut is scored by how many pixels separate its two halves. Fewer wins; the same number is a dead heat.',
      'Your cut: 2400 pixels left, 2600 pixels right, 200 apart.',
      "The Host's cut: 3888 pixels left, 1112 pixels right, 2776 apart.",
    ])
    expect(imbalance(judgeCut(7, 3))).toBe(4)
  })
})
