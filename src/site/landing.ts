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
import { PIN, TAPE } from './poster-art.ts'

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id)
  if (!el) throw new Error(`#${id} is missing`)
  return el as T
}

// The landing page is always Chalkboard (<html data-palette-fixed>); ?font= still works.
initTheme()

// The poster's wordmark: 2x, or 3x on a large poster. The container carries the accessible name,
// the canvas is decoration. The pins and the tape that hold the poster: 2x on phones, 3x above.
const wide = window.matchMedia('(min-width: 720px)')
const posterFrame = document.querySelector<HTMLElement>('.poster__frame')
const logoScale = (): number => (wide.matches && (posterFrame?.clientWidth ?? 0) >= 820 ? 3 : 2)
const logo = mountSprite($('logo'), 'logo-wordmark', { mode: () => ({ kind: 'fixed', cssScale: logoScale() }) })
// A large poster puts the tagline's plate right of the logo: tell the CSS how wide the logo is.
const logoWidth = (): void => posterFrame?.style.setProperty('--logo-w', `${logo.choice.cssWidth}px`)
new ResizeObserver(() => {
  logo.fit()
  logoWidth()
}).observe(posterFrame ?? document.body)
logoWidth()
for (const el of document.querySelectorAll<HTMLElement>('[data-poster-art]')) {
  mountGrid(el, el.dataset.posterArt === 'tape' ? TAPE : PIN, { mode: () => ({ kind: 'fixed', cssScale: wide.matches ? 3 : 2 }) })
}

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

const demo = new HalfBakedDemo(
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

// The stage is sized from where it starts on the page: size it again once the fonts are in (the
// headline above it may change height) and whenever the poster above it changes size.
const refit = (): void => {
  demo.refit()
  placeTally()
}
void document.fonts.ready.then(refit)
if (posterFrame) new ResizeObserver(refit).observe(posterFrame)

// The used chalkboard: doodles in the margins and the gaps, the ledge at the bottom.
mountBoard($('demo'))

// The game list's icons (decoration: the names carry the meaning). 2x on phones, 3x from 720 px.
for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) {
  const id = el.dataset.icon
  if (isGameIconId(id)) mountGrid(el, GAME_ICONS[id], { mode: () => ({ kind: 'fit', maxCssScale: wide.matches ? 3 : 2 }) })
}
