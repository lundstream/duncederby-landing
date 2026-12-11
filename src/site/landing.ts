import '../profile/style.ts'
import './site.css'
import './landing.css'
import { HalfBakedDemo } from '../half-baked/demo.ts'
import { DEMO_LAYOUT } from '../half-baked/scene.ts'
import { smallViewportHeight, type PixelStage } from '../profile/pixel-stage.ts'
import { mountGrid, mountSprite } from '../profile/sprite-view.ts'
import { initTheme } from '../profile/theme.ts'
import { GAME_ICONS, isGameIconId } from './game-icons.ts'

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id)
  if (!el) throw new Error(`#${id} is missing`)
  return el as T
}

// The landing page is always Chalkboard (<html data-palette-fixed>); ?font= still works.
initTheme()

// The wordmark. The container carries the accessible name, the canvas is decoration. Smaller on
// phones, so the cake and its whole result fit on the first screen.
const wide = window.matchMedia('(min-width: 720px)')
mountSprite($('logo'), 'logo-wordmark', { mode: () => ({ kind: 'fit', maxCssScale: wide.matches ? 4 : 2 }) })

// ?cake=<number> starts with a known cake (handy for sharing and for tests).
const cakeParam = Number.parseInt(new URLSearchParams(location.search).get('cake') ?? '', 10)

const stageHost = $('demo-stage')
const result = $('demo-result')
const room = $('demo-room')

/**
 * The stage is as tall as the first screen allows, measured from the top of the page: the stage,
 * then the room its result will need and a small margin must fit in the viewport, so a visitor
 * never has to scroll to see how their cut went. The room is measured (#demo-room), not reserved,
 * so nothing empty sits under the stage before the cut. Never below 2 CSS px per virtual pixel; on
 * a very short screen the cake stays readable and the result scrolls.
 */
function stageMaxHeight(): number {
  const stage = stageHost.getBoundingClientRect()
  const gap = result.getBoundingClientRect().top - stage.bottom
  const fit = smallViewportHeight() - (stage.top + window.scrollY) - gap - room.getBoundingClientRect().height - 16
  return Math.max(fit, DEMO_LAYOUT.height * 2)
}

/** The Host and the Judge beside the stage, at exactly the stage's scale (from 720 px). */
const sceneCast: PixelStage[] = []

const demo = new HalfBakedDemo(
  {
    stageHost,
    status: $('demo-status'),
    outcome: $('demo-outcome'),
    split: $('demo-split'),
    reaction: $('demo-reaction'),
    newCake: $<HTMLButtonElement>('new-cake'),
    how: $<HTMLDetailsElement>('demo-how'),
    detail: $('demo-detail'),
    hint: $('demo-hint'),
  },
  {
    seed: Number.isFinite(cakeParam) && cakeParam >= 0 ? cakeParam : undefined,
    maxHeight: stageMaxHeight,
    // Runs on resize, after this module has finished (so pullCast exists by then).
    onFit: () => {
      for (const s of sceneCast) s.fit()
      pullCast()
    },
  },
)

// The cast is decoration (hidden from assistive technology); nobody on this page wears the cap.
// Phones: beside the logo, at the logo's scale. From 720 px: beside the cake, at the stage's scale.
for (const el of document.querySelectorAll<HTMLElement>('.hero__cast')) {
  mountSprite(el, el.dataset.cast as string, { mode: { kind: 'fit', maxCssScale: 2 } })
}
for (const el of document.querySelectorAll<HTMLElement>('.demo__cast')) {
  sceneCast.push(mountSprite(el, el.dataset.cast as string, { mode: () => ({ kind: 'fit', maxCssScale: demo.stageChoice.cssScale }) }))
}

// The game list's icons (decoration: the names carry the meaning). 2x on phones, 3x from 720 px.
for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) {
  const id = el.dataset.icon
  if (isGameIconId(id)) mountGrid(el, GAME_ICONS[id], { mode: () => ({ kind: 'fit', maxCssScale: wide.matches ? 3 : 2 }) })
}

// The stage is centered in its column; when its whole-number scale leaves part of the column
// empty, the cast steps in by that much, so they stand right beside the stage (--cast-pull).
const scene = $('demo')
const pullCast = (): void => {
  const pull = Math.max(0, Math.floor((stageHost.clientWidth - demo.stageChoice.cssWidth) / 2))
  scene.style.setProperty('--cast-pull', `${pull}px`)
}
new ResizeObserver(pullCast).observe(stageHost)
pullCast()
