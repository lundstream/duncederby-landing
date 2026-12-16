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
  { name: "Half Baked", line: "Cut it in half. You get one cut.", status: 'playable', icon: 'cake' },
  { name: "The Judge's Rule", line: "Show the Judge a card. He says yes or no. Spot his rule.", status: 'building', icon: 'cards' },
  { name: "Think Like Everyone Else", line: "Pick what you think everyone else picks.", status: 'building', icon: 'crowd' },
  { name: "Hold My Chalk", line: "Stop the chalk as close to the edge as you dare.", status: 'idea', icon: 'chalk' },
  { name: "Don't Be Obvious", line: "Pick the hiding spot nobody else picks.", status: 'idea', icon: 'hide' },
  { name: "Back of the Class", line: "Rebuild a face from memory. Badly.", status: 'idea', icon: 'face' },
  { name: "Sign Here", line: "Forge the principal's signature in one stroke.", status: 'idea', icon: 'pen' },
  { name: "Head Count", line: "How many students are still awake?", status: 'idea', icon: 'sleep' },
]
