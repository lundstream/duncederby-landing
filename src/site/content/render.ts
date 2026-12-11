/**
 * Renders the landing page's data-driven sections to HTML at build time (see
 * src/site/vite/landing-content.ts), so the text is in the page without script. Pure functions:
 * the unit tests and the browser check render fixtures with them.
 */
import { isGameIconId } from '../game-icons.ts'
import { GAME_STATUS_LABELS, type GameEntry } from './games.ts'
import type { PlayMode } from './modes.ts'

/** Where "Playable here" leads: the cake at the top of this page. */
export const DEMO_ANCHOR = '#demo'

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ESCAPES[c] as string)
}

/**
 * A mode's destination, checked: a path on this site or an https URL. Empty or whitespace counts as
 * no destination. Anything else (another scheme, a protocol-relative URL) is an error.
 */
export function modeDestination(mode: PlayMode): string | null {
  const d = mode.destination?.trim() ?? ''
  if (d === '') return null
  if ((d.startsWith('/') && !d.startsWith('//')) || /^https:\/\/[^/\s]+/.test(d)) return d
  throw new Error(`Mode "${mode.name}": destination must be a path on this site ("/party/") or an https URL, got "${d}"`)
}

/** The link text for a mode that can be played. */
export function playLabel(mode: PlayMode): string {
  return `Play ${mode.name}`
}

/**
 * The three mode cards: the name and the line, and a real "Play <name>" link when a destination
 * is set. A mode without one shows no status of its own: the section says once, above the cards,
 * that the full game is in the making.
 */
export function renderModes(modes: readonly PlayMode[]): string {
  const ids = new Set<string>()
  const cards = modes.map((m) => {
    if (ids.has(m.id)) throw new Error(`Mode id "${m.id}" is used twice`)
    ids.add(m.id)
    const dest = modeDestination(m)
    const action = dest ? `<p class="mode__action"><a class="btn mode__link" href="${escapeHtml(dest)}">${escapeHtml(playLabel(m))}</a></p>` : ''
    return [
      `<li class="mode panel" data-mode="${escapeHtml(m.id)}">`,
      `<h3 class="mode__name">${escapeHtml(m.name)}</h3>`,
      `<p class="mode__text">${escapeHtml(m.text)}</p>`,
      action,
      '</li>',
    ].join('')
  })
  return `<ul class="modes" role="list">${cards.join('')}</ul>`
}

/**
 * The game list: per entry its icon (drawn by landing.ts from data-icon), name, line and status.
 * Every status is a bordered tag; "Playable here" is a link to the cake, every other one plain text.
 */
export function renderGames(games: readonly GameEntry[]): string {
  const items = games.map((g) => {
    if (!isGameIconId(g.icon)) throw new Error(`Game "${g.name}": unknown icon "${String(g.icon)}"`)
    const label = GAME_STATUS_LABELS[g.status]
    if (!label) throw new Error(`Game "${g.name}": unknown status "${String(g.status)}"`)
    const status = g.status === 'playable' ? `<a class="tag tag--link game__play" href="${DEMO_ANCHOR}">${escapeHtml(label)}</a>` : `<span class="tag">${escapeHtml(label)}</span>`
    return [
      `<li class="game" data-status="${g.status}">`,
      `<div class="game__icon" data-icon="${g.icon}"></div>`,
      '<div class="game__body">',
      `<h3 class="game__name">${escapeHtml(g.name)}</h3>`,
      `<p class="game__line">${escapeHtml(g.line)}</p>`,
      `<p class="game__status">${status}</p>`,
      '</div>',
      '</li>',
    ].join('')
  })
  return `<ul class="games" role="list">${items.join('')}</ul>`
}
