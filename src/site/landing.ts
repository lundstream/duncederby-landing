import '../profile/style.ts'
import './site.css'
import './landing.css'
import { HalfBakedDemo } from '../half-baked/demo.ts'
import { DUEL_TALL, DUEL_WIDE, type DuelLayout } from '../half-baked/scene.ts'
import { smallViewportHeight } from '../profile/pixel-stage.ts'
import { mountGrid, mountSprite } from '../profile/sprite-view.ts'
import { initTheme } from '../profile/theme.ts'
import { TallyView, mountBoard } from './board.ts'
import { mountFollow } from './follow.ts'
import { GAME_ICONS, isGameIconId } from './game-icons.ts'
import { PIN, TAPE } from './poster-art.ts'

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id)
  if (!el) throw new Error(`#${id} is missing`)
  return el as T
}

// The landing page is always Chalkboard (<html data-palette-fixed>); ?font= still works.
initTheme()

// The poster's wordmark: 3x in the wide poster's field (the frame at least 900 px, as in the CSS
// container query), 2x on the plate under the picture. The container carries the accessible name,
// the canvas is decoration. The pins and the tape that hold the poster: 2x on phones, 3x above.
const wide = window.matchMedia('(min-width: 720px)')
const posterFrame = document.querySelector<HTMLElement>('.poster__frame')
const POSTER_FIELD_FROM = 900
const logoScale = (): number => (wide.matches && (posterFrame?.clientWidth ?? 0) - 8 >= POSTER_FIELD_FROM ? 3 : 2)
const logo = mountSprite($('logo'), 'logo-wordmark', { mode: () => ({ kind: 'fixed', cssScale: logoScale() }) })
new ResizeObserver(() => logo.fit()).observe(posterFrame ?? document.body)
for (const el of document.querySelectorAll<HTMLElement>('[data-poster-art]')) {
  mountGrid(el, el.dataset.posterArt === 'tape' ? TAPE : PIN, { mode: () => ({ kind: 'fixed', cssScale: wide.matches ? 3 : 2 }) })
}

// ?cake=<number> starts with a known cake (handy for sharing and for tests); ?cake=4,4242,45 gives
// the first cake and the next ones in order, then random cakes (repeatable checks of the tally).
const cakeSeeds = (new URLSearchParams(location.search).get('cake') ?? '')
  .split(',')
  .map((s) => Number.parseInt(s, 10))
  .filter((n) => Number.isFinite(n) && n >= 0)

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

// The visit's tally lives with the result controls, beside "One more cake" (under it on phones),
// and appears from the first win or loss on. No empty YOU and HOST before that.
const tally = new TallyView($('tally'))

// The explanation line ("Your cut was closer by 2 pixels of imbalance."): in the result panel
// beside the stage from 1100 px, where it belongs to the outcome and keeps "One more cake" on the
// first screen; under the reaction on phones, where the panel in the band has no room for it.
const explain = $('demo-explain')
const placeExplain = (): void => {
  if (sideBySide.matches) $('duel-panel').append(explain)
  else $('demo-reaction').after(explain)
}
sideBySide.addEventListener('change', placeExplain)
placeExplain()

// After the cut on a short screen: the verdict and "One more cake" come into view on their own,
// the poster keeping only its logo plate from then on (src/site/follow.ts).
const poster = document.querySelector<HTMLElement>('.poster')
const follow =
  poster && posterFrame
    ? mountFollow({
        poster,
        picture: posterFrame.querySelector<HTMLElement>('.poster__picture') ?? posterFrame,
        label: posterFrame.querySelector<HTMLElement>('.poster__label') ?? posterFrame,
        below: $('demo-title'),
        stage: stageHost,
        hint,
        controls: () => [$('duel-panel'), $('demo-reaction'), $('demo-explain'), $('new-cake'), $('tally')],
      })
    : null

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
    seeds: cakeSeeds,
    layout,
    maxHeight: stageMaxHeight,
    onVerdict: (duel) => tally.record(duel.winner),
    onCut: (duel) => {
      tally.reserve(duel.winner)
      follow?.cut()
    },
    onShown: () => follow?.shown(),
    onNewCake: () => follow?.newCake(),
  },
)

// The stage is sized from where it starts on the page: size it again once the fonts are in (the
// headline above it may change height) and whenever the poster above it changes size. Not when the
// poster collapses after a cut: the stage keeps its size (a resize of the window still refits).
const refit = (): void => {
  demo.refit()
}
void document.fonts.ready.then(refit)
if (posterFrame) new ResizeObserver(() => follow?.collapsed || refit()).observe(posterFrame)

// The used chalkboard: doodles in the margins and the gaps, the ledge at the bottom.
mountBoard($('demo'), $('invite-title').closest<HTMLElement>('section') ?? undefined)

// The game list's icons (decoration: the names carry the meaning): 3x, about two lines of body text.
for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) {
  const id = el.dataset.icon
  if (isGameIconId(id)) mountGrid(el, GAME_ICONS[id], { mode: () => ({ kind: 'fit', maxCssScale: 3 }) })
}
