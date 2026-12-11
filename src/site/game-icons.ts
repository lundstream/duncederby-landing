/**
 * Small pixel icons for the landing page's game list ("What would you make them play?"). Original
 * art, 16 x 16, palette roles only (legend in src/profile/sprites/grid.ts). Landing-only: the
 * games they stand for are ideas, not part of the graphic profile.
 *
 * Objects (cake, cards, pencil, parcel, chalk sticks) have an outline; chalk marks on the board
 * (the dashed ring, the box, the arrow) are plain strokes, like chalk.
 */
import { gridFromRows, type PixelGrid } from '../profile/sprites/grid.ts'

export const GAME_ICON_IDS = ['cake', 'cards', 'blind', 'splat', 'chalk', 'route'] as const
export type GameIconId = (typeof GAME_ICON_IDS)[number]

export function isGameIconId(value: unknown): value is GameIconId {
  return typeof value === 'string' && (GAME_ICON_IDS as readonly string[]).includes(value)
}

const ROWS: Record<GameIconId, string[]> = {
  // Half Baked: the demo's cake cut in half, the halves pulled apart: crust edge, icing, sponge on
  // the cut faces, a piped blob and a berry.
  cake: [
    '................',
    '....CCC..CCC....',
    '...CpcC..CcpC...',
    '..CppcC..CcppC..',
    '.CpppcC..CcpppC.',
    'CppppcC..CcprrpC',
    'CppppcC..CcprrpC',
    'CppppcC..CcppppC',
    'CppppcC..CcppppC',
    'CpyypcC..CcppppC',
    'CpyypcC..CcppppC',
    '.CpppcC..CcpppC.',
    '..CppcC..CcppC..',
    '...CpcC..CcpC...',
    '....CCC..CCC....',
    '................',
  ],
  // The Judge's Rule: a test card in front of the deck.
  cards: [
    '................',
    '.#########......',
    '.#bbbbbbb#......',
    '.#bbbb#########.',
    '.#bbbb#ppppppp#.',
    '.#bbbb#ppprppp#.',
    '.#bbbb#pprrrpp#.',
    '.#bbbb#prrrrrp#.',
    '.#bbbb#pprrrpp#.',
    '.#bbbb#ppprppp#.',
    '.#bbbb#ppppppp#.',
    '.######ppppppp#.',
    '......#ppppppp#.',
    '......#########.',
    '................',
    '................',
  ],
  // Draw Blind: a pencil drawing a circle you cannot see (dashed chalk).
  blind: [
    '............##..',
    '...........#ff#.',
    '...........#ll#.',
    '...........#yc#.',
    '...........#yc#.',
    '......bb...#yc#.',
    '...b.......#cc#.',
    '..b.......b.##..',
    '...........b....',
    '................',
    '.b..............',
    '.b.........b....',
    '...........b....',
    '................',
    '...b............',
    '....b..bb.......',
  ],
  // Margin of Error: a splat inside the smallest box that holds it.
  splat: [
    '................',
    '.yyy..yyyy..yyy.',
    '.y............y.',
    '.y............y.',
    '......rr..rr....',
    '......rrrrrr....',
    '.y..rffrrrr...y.',
    '.y...rrrrrrr..y.',
    '.y...rrrrrr...y.',
    '.y..rrrrrrrr..y.',
    '......rrrr......',
    '......rr..rr....',
    '.y............y.',
    '.y............y.',
    '.yyy..yyyy..yyy.',
    '................',
  ],
  // Chalk Auction: chalk sticks standing like bids, the highest takes it.
  chalk: [
    '................',
    '................',
    '.......##.......',
    '......#bb#......',
    '......#bb#......',
    '......#bb#......',
    '..##..#bb#......',
    '.#pp#.#bb#......',
    '.#pp#.#bb#......',
    '.#pp#.#bb#..##..',
    '.#pp#.#bb#.#ff#.',
    '.#pp#.#bb#.#ff#.',
    '.#pp#.#bb#.#ff#.',
    '.#pp#.#bb#.#ff#.',
    '.####.####.####.',
    '................',
  ],
  // Fix the Route: a parcel and the arrow that sends it on.
  route: [
    '................',
    '...........yy...',
    '..........yyyy..',
    '.........yyyyyy.',
    '...........yy...',
    '...........yy...',
    '...........yy...',
    '...........yy...',
    '...........yy...',
    '#######....yy...',
    '#ccpcc#....yy...',
    '#pppppyyyyyyy...',
    '#ccpccyyyyyyy...',
    '#ccpcc#.........',
    '#######.........',
    '................',
  ],
}

export const GAME_ICONS: Readonly<Record<GameIconId, PixelGrid>> = Object.fromEntries(
  GAME_ICON_IDS.map((id) => [id, gridFromRows(ROWS[id], {}, `game-icon-${id}`)]),
) as Record<GameIconId, PixelGrid>
