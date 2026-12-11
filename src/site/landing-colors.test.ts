import { describe, expect, it } from 'vitest'
import { contrastRatio } from '../profile/color.ts'
import { PALETTES, resolveColor, type ColorName } from '../profile/palettes.ts'

/**
 * The landing page is always Chalkboard and uses a few text pairings beyond the profile's tested
 * ones (src/profile/palettes.test.ts). Each must meet WCAG AA (4.5:1) in Chalkboard.
 */
const LANDING_TEXT_PAIRS: Array<[ColorName, ColorName, string]> = [
  ['primary', 'surface', 'mode names on their cards, game names'],
  ['primary', 'bg', 'game names in the list, HOST in the tally'],
  ['outline', 'paper', "the Host's bubble"],
  ['outline', 'ink', 'the result panel: the splits, the verdict, the explanation'],
  ['danger', 'ink', 'HOST in the result panel'],
  ['ink', 'bg', 'YOU in the tally, the poster plate'],
  ['ink', 'danger', 'the HOST label on its line (on-danger)'],
  ['outline', 'ink', 'the YOU and YOU + HOST labels'],
]

describe('landing page text colors (Chalkboard)', () => {
  const p = PALETTES.chalkboard
  it.each(LANDING_TEXT_PAIRS)('%s on %s meets AA (%s)', (fg, bg) => {
    expect(contrastRatio(resolveColor(p, fg), resolveColor(p, bg))).toBeGreaterThanOrEqual(4.5)
  })
})
