import '../profile/style.ts'
import './site.css'
import './landing.css'
import { HalfBakedDemo } from '../half-baked/demo.ts'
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
// phones, so the playable cake starts on the first screen.
const wide = window.matchMedia('(min-width: 720px)')
mountSprite($('logo'), 'logo-wordmark', { mode: () => ({ kind: 'fit', maxCssScale: wide.matches ? 6 : 4 }) })

// ?cake=<number> starts with a known cake (handy for sharing and for tests).
const cakeParam = Number.parseInt(new URLSearchParams(location.search).get('cake') ?? '', 10)

new HalfBakedDemo(
  {
    stageHost: $('demo-stage'),
    status: $('demo-status'),
    reaction: $('demo-reaction'),
    newCake: $<HTMLButtonElement>('new-cake'),
    hint: $('demo-hint'),
  },
  {
    seed: Number.isFinite(cakeParam) && cakeParam >= 0 ? cakeParam : undefined,
    maxHeight: () => Math.floor(smallViewportHeight() * 0.78),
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
