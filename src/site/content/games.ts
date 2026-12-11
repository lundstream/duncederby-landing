/**
 * "Inside the pack": the landing page's game list. The one place to edit it.
 *
 * Each entry keeps its name, one-line instruction, status and icon together. To add a game, add an
 * entry; it may reuse any icon (GAME_ICON_IDS in src/site/game-icons.ts). The list wraps by itself,
 * so no layout change is needed. Every status is a bordered tag; "Playable here" links back to the
 * cake on this page, the other statuses are plain text.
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
  { name: 'Chalk Auction', line: 'Secretly bid on three prizes. Who blew all their chalk on one?', status: 'idea', icon: 'chalk' },
  { name: 'Draw Blind', line: 'Draw a circle without seeing your line.', status: 'idea', icon: 'blind' },
  { name: "The Judge's Rule", line: 'Show the Judge a card. He says yes or no. Can you spot his rule?', status: 'building', icon: 'cards' },
  { name: 'Margin of Error', line: 'The splat disappears. Draw the smallest box it will fit inside when it returns.', status: 'idea', icon: 'splat' },
  { name: 'Fix the Route', line: "Turn one arrow to send the parcel to the Judge's desk.", status: 'idea', icon: 'route' },
]
