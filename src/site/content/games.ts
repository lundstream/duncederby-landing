/**
 * "What would you make them play?": the landing page's game list. The one place to edit it.
 *
 * Each entry keeps its name, one-line instruction, status and icon together. To add a game, add an
 * entry; it may reuse any icon (GAME_ICON_IDS in src/site/game-icons.ts). The list wraps by itself,
 * so no layout change is needed. "Playable here" links back to the cake on this page; the other
 * statuses are plain text.
 */
import type { GameIconId } from '../game-icons.ts'

export type GameStatus = 'playable' | 'building' | 'idea'

export const GAME_STATUS_LABELS: Readonly<Record<GameStatus, string>> = {
  playable: 'Playable here',
  building: 'Being built',
  idea: 'Idea',
}

export interface GameEntry {
  name: string
  /** One line: what everyone does. */
  line: string
  status: GameStatus
  icon: GameIconId
}

export const GAMES: readonly GameEntry[] = [
  { name: 'Half Baked', line: 'Cut the cake in half. You get one cut.', status: 'playable', icon: 'cake' },
  { name: "The Judge's Rule", line: "Test cards, work out the Judge's secret rule, then call it.", status: 'building', icon: 'cards' },
  { name: 'Draw Blind', line: 'Draw a circle without seeing your line.', status: 'idea', icon: 'blind' },
  { name: 'Margin of Error', line: 'The splat disappears. Draw the smallest box it will fit inside when it returns.', status: 'idea', icon: 'splat' },
  { name: 'Chalk Auction', line: 'Split six chalk sticks between three prizes. Highest bid takes each.', status: 'idea', icon: 'chalk' },
  { name: 'Fix the Route', line: "Turn one arrow to send the parcel to the Judge's desk.", status: 'idea', icon: 'route' },
]
