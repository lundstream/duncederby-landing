import '../profile/style.ts'
import './site.css'
import './landing.css'
import { HalfBakedDemo } from '../half-baked/demo.ts'
import { DUEL_TALL, DUEL_WIDE, type DuelLayout } from '../half-baked/scene.ts'
import { smallViewportHeight } from '../profile/pixel-stage.ts'
import { mountGrid, mountSprite } from '../profile/sprite-view.ts'
import { initTheme } from '../profile/theme.ts'
import { TallyView, mountBoard } from './board.ts'
import { GAME_ICONS, isGameIconId } from './game-icons.ts'

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id)
  if (!el) throw new Error(`#${id} is missing`)
  return el as T
}

// The landing page is always Chalkboard (<html data-palette-fixed>); ?font= still works.
initTheme()

// The wordmark. The container carries the accessible name, the canvas is decoration.
const wide = window.matchMedia('(min-width: 720px)')
mountSprite($('logo'), 'logo-wordmark', { mode: () => ({ kind: 'fit', maxCssScale: wide.matches ? 4 : 2 }) })

// ?cake=<number> starts with a known cake (handy for sharing and for tests).
const cakeParam = Number.parseInt(new URLSearchParams(location.search).get('cake') ?? '', 10)

/**
 * The duel's layout: from 1100 px the Host, the cake and the Judge stand in one row with the
 * bubble and the result panel beside the stage; below that the two of them stand over the plate.
 */
const sideBySide = window.matchMedia('(min-width: 1100px)')
const layout = (): DuelLayout => (sideBySide.matches ? DUEL_WIDE : DUEL_TALL)

const stageHost = $('demo-stage')
const hint = $('demo-hint')

/**
 * The stage is as tall as the first screen allows, measured from the top of the page: the cake,
 * the knife and the instruction under the stage must be on screen before any scrolling. Never
 * below 2 CSS px per virtual pixel (on a short screen the instruction then scrolls).
 */
function stageMaxHeight(l: DuelLayout): number {
  const top = stageHost.getBoundingClientRect().top + window.scrollY
  const below = hint.getBoundingClientRect().height + 24
  return Math.max(smallViewportHeight() - top - below, l.height * 2)
}

// The visit's tally, next to the cake: under the result on phones, in the column left of the stage
// from 1100 px (under the Host's bubble).
const tallyEl = $('tally')
const tally = new TallyView(tallyEl)
const placeTally = (): void => {
  if (!sideBySide.matches) {
    tallyEl.style.right = ''
    $('demo-result').after(tallyEl)
    return
  }
  // Beside the stage's bottom-left corner, a little away from it.
  const scene = $('duel-scene')
  scene.append(tallyEl)
  const canvas = stageHost.querySelector('canvas')
  if (canvas) tallyEl.style.right = `${Math.round(scene.getBoundingClientRect().right - canvas.getBoundingClientRect().left + 24)}px`
}
sideBySide.addEventListener('change', placeTally)
window.addEventListener('resize', placeTally)

new HalfBakedDemo(
  {
    stageHost,
    scene: $('duel-scene'),
    status: $('demo-status'),
    hint,
    bubble: $('host-bubble'),
    brag: $('host-brag'),
    panel: $('duel-panel'),
    panelYou: $('panel-you'),
    panelHost: $('panel-host'),
    panelVerdict: $('panel-verdict'),
    outcome: $('demo-outcome'),
    reaction: $('demo-reaction'),
    explanation: $('demo-explain'),
    newCake: $<HTMLButtonElement>('new-cake'),
    how: $<HTMLDetailsElement>('demo-how'),
    detail: $('demo-detail'),
    compare: $('demo-compare'),
  },
  {
    seed: Number.isFinite(cakeParam) && cakeParam >= 0 ? cakeParam : undefined,
    layout,
    maxHeight: stageMaxHeight,
    onVerdict: (duel) => tally.record(duel.winner),
    onFit: () => placeTally(),
  },
)
placeTally()

// The used chalkboard: doodles in the margins and the gaps, the ledge at the bottom.
mountBoard($('demo'))

// The game list's icons (decoration: the names carry the meaning). 2x on phones, 3x from 720 px.
for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) {
  const id = el.dataset.icon
  if (isGameIconId(id)) mountGrid(el, GAME_ICONS[id], { mode: () => ({ kind: 'fit', maxCssScale: wide.matches ? 3 : 2 }) })
}
