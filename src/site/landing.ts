import '../profile/style.ts'
import './site.css'
import './landing.css'
import { HalfBakedDemo } from '../half-baked/demo.ts'
import { DEMO_LAYOUT } from '../half-baked/scene.ts'
import { smallViewportHeight } from '../profile/pixel-stage.ts'
import { mountGrid, mountSprite } from '../profile/sprite-view.ts'
import { sprite } from '../profile/sprites/bank.ts'
import { blit, emptyGrid } from '../profile/sprites/grid.ts'
import { avatarParts, composeAvatar } from '../profile/sprites/viewer-avatar.ts'
import { initTheme } from '../profile/theme.ts'

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id)
  if (!el) throw new Error(`#${id} is missing`)
  return el as T
}

initTheme()

// The wordmark. The container carries the accessible name, the canvas is decoration. Smaller on
// phones, so the cake and its whole result fit on the first screen.
const wide = window.matchMedia('(min-width: 720px)')
mountSprite($('logo'), 'logo-wordmark', { mode: () => ({ kind: 'fit', maxCssScale: wide.matches ? 4 : 2 }) })

// ?cake=<number> starts with a known cake (handy for sharing and for tests).
const cakeParam = Number.parseInt(new URLSearchParams(location.search).get('cake') ?? '', 10)

const stageHost = $('demo-stage')
const result = $('demo-result')

/**
 * The stage is as tall as the first screen allows, measured from the top of the page: the stage,
 * then its result (which reserves its full height before the cut) and a small margin must all fit
 * in the viewport, so a visitor never has to scroll to see how their cut went. Never below 2 CSS px
 * per virtual pixel; on a very short screen the cake stays readable and the result scrolls.
 */
function stageMaxHeight(): number {
  const top = stageHost.getBoundingClientRect().top + window.scrollY
  const below = result.getBoundingClientRect().bottom - stageHost.getBoundingClientRect().bottom
  const fit = smallViewportHeight() - top - below - 16
  return Math.max(fit, DEMO_LAYOUT.height * 2)
}

new HalfBakedDemo(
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
  },
)

// Step illustrations.
for (const el of document.querySelectorAll<HTMLElement>('[data-art]')) {
  const art = el.dataset.art
  const mode = { kind: 'fit', maxCssScale: 3 } as const
  if (art === 'host') mountSprite(el, 'host-avatar', { mode })
  else if (art === 'cap') mountSprite(el, 'dunce-cap-32', { mode })
  else if (art === 'viewers') {
    mountGrid(
      el,
      () => {
        const g = emptyGrid(16 * 3 + 4, 16)
        for (let i = 0; i < 3; i++) blit(g, composeAvatar(avatarParts(`landing-${i}`), sprite), i * 18, 0)
        return g
      },
      { mode },
    )
  }
}
