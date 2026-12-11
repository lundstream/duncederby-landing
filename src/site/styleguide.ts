import '../profile/style.ts'
import './site.css'
import './styleguide.css'
import { bestCut, generateCake, splitAt } from '../half-baked/cake.ts'
import { cakeGrid, cutPieces, plateGrid } from '../half-baked/render.ts'
import { judgeCut } from '../half-baked/scoring.ts'
import { FONT_IDS, FONTS, TYPE_STEPS, formatPx, stepSize, type FontDef } from '../profile/fonts.ts'
import { prefersReducedMotion } from '../profile/motion.ts'
import { ALIASES, ALIAS_INFO, PALETTE_IDS, PALETTES, ROLES, ROLE_INFO, type Palette } from '../profile/palettes.ts'
import { PixelStage, smallViewportHeight, type StageMode } from '../profile/pixel-stage.ts'
import { clearTextCache, redrawWhenFontsLoad } from '../profile/pixel-text.ts'
import { HOST_LOSES_DURATION, HOST_LOSES_SIZE, drawHostLoses, hostLosesFrame } from '../profile/scenes/host-loses.ts'
import { mountGrid, mountSprite } from '../profile/sprite-view.ts'
import { sprite, spriteSource } from '../profile/sprites/bank.ts'
import { blit, emptyGrid } from '../profile/sprites/grid.ts'
import { SPRITES } from '../profile/sprites/manifest.ts'
import { avatarParts, composeAvatar } from '../profile/sprites/viewer-avatar.ts'
import { applyTheme, currentFont, currentPalette, currentTheme, fontReady, initTheme, onThemeChange, themeSearch, type Theme } from '../profile/theme.ts'
import { drawHostRevealMock, drawPhoneRevealMock } from './mocks.ts'

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id)
  if (!el) throw new Error(`#${id} is missing`)
  return el as T
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

/* ---------- Switcher ---------- */

function buildSwitcher(): void {
  const groups: Array<{ key: keyof Theme; ids: readonly string[]; label: (id: string) => string }> = [
    { key: 'palette', ids: PALETTE_IDS, label: (id) => PALETTES[id as keyof typeof PALETTES].name },
    { key: 'font', ids: FONT_IDS, label: (id) => FONTS[id as keyof typeof FONTS].name },
  ]
  for (const g of groups) {
    const box = document.querySelector<HTMLElement>(`[data-options="${g.key}"]`)
    if (!box) continue
    for (const id of g.ids) {
      const input = el('input', { type: 'radio', name: g.key, value: id })
      input.addEventListener('change', () => {
        if (input.checked) applyTheme({ [g.key]: id } as Partial<Theme>, { updateUrl: true })
      })
      box.append(el('label', { className: 'choice' }, input, el('span', {}, g.label(id))))
    }
  }
}

function syncSwitcher(theme: Theme): void {
  for (const key of ['palette', 'font'] as const) {
    const input = document.querySelector<HTMLInputElement>(`input[name="${key}"][value="${theme[key]}"]`)
    if (input) input.checked = true
  }
  const link = $<HTMLAnchorElement>('share-link')
  link.href = `${location.pathname}${themeSearch(theme)}`
  link.textContent = `Link to this combination: ${PALETTES[theme.palette].name} with ${FONTS[theme.font].name}`
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-keep-theme]')) {
    const url = new URL(a.href)
    a.href = `${url.pathname}${themeSearch(theme)}`
  }
}

/* ---------- Colors ---------- */

function renderColors(theme: Theme): void {
  const p = PALETTES[theme.palette]
  const list = $('swatches')
  list.replaceChildren(
    ...ROLES.map((role) => {
      const chip = el('span', { className: 'swatch__chip' })
      chip.style.setProperty('background', `var(--c-${role})`)
      chip.setAttribute('aria-hidden', 'true')
      return el(
        'li',
        { className: 'swatch' },
        chip,
        el('span', {}, el('span', { className: 'swatch__name' }, role), el('span', { className: 'swatch__hex' }, p.colors[role]), el('span', { className: 'swatch__use' }, ROLE_INFO[role])),
      )
    }),
  )
  const table = $<HTMLTableElement>('aliases')
  const head = el('tr', {}, el('th', { scope: 'col' }, 'Alias'), el('th', { scope: 'col' }, 'Role'), el('th', { scope: 'col' }, 'Use'))
  table.replaceChildren(
    el('caption', { className: 'visually-hidden' }, `Aliases in ${p.name}`),
    el('thead', {}, head),
    el('tbody', {}, ...ALIASES.map((a) => el('tr', {}, el('td', {}, a), el('td', {}, p.aliases[a]), el('td', {}, ALIAS_INFO[a])))),
  )
}

/* ---------- Type ---------- */

const SAMPLES: Record<string, string> = {
  display: 'Host vs Chat',
  h1: 'Somebody has to wear the cap.',
  h2: 'Try one: cut the cake in half.',
  h3: 'Three ways to play',
  lead: 'A pack of tiny games. Play solo, put your friends on the spot, or take on your own chat.',
  body: 'A free daily challenge. Just you and the Judge. You cut 47/53.',
  small: 'A Lundstream project. 0123456789',
}

function renderType(theme: Theme): void {
  const f = FONTS[theme.font]
  $('type-intro').textContent = `${f.name}: native size ${f.nativeLabel}, cap height ${f.capHeight} font pixels. ${f.character} License ${f.license.spdx}: ${f.license.copyright}.`
  const wide = window.matchMedia('(min-width: 720px)').matches
  $('type-scale').replaceChildren(
    ...[...TYPE_STEPS].reverse().map((step) => {
      const s = stepSize(f, step, wide)
      const sample = el('p', {}, SAMPLES[step] ?? step)
      sample.style.setProperty('font-size', `var(--fs-${step})`)
      sample.style.setProperty('line-height', `var(--lh-${step})`)
      return el('div', { className: 'type-row' }, el('span', { className: 'type-row__meta' }, `${step}: ${s.multiple}x = ${formatPx(s.size)} / line ${formatPx(s.line)}`), sample)
    }),
  )
}

/* ---------- Stages ---------- */

type DrawScene = (ctx: CanvasRenderingContext2D, palette: Palette, font: FontDef) => void

/** A pixel stage that redraws itself when the palette or the font changes. */
function mountScene(container: HTMLElement, width: number, height: number, mode: StageMode, draw: DrawScene, label: string, maxHeight?: () => number): { stage: PixelStage; redraw: () => void } {
  const stage = new PixelStage(container, { width, height, mode, maxHeight })
  stage.canvas.setAttribute('role', 'img')
  stage.canvas.setAttribute('aria-label', label)
  const redraw = (): void => {
    draw(stage.ctx, currentPalette(), currentFont())
    stage.present()
  }
  redraw()
  onThemeChange(() => {
    clearTextCache()
    redraw()
    void fontReady().then(() => {
      clearTextCache()
      redraw()
    })
  })
  void fontReady().then(() => {
    clearTextCache()
    redraw()
  })
  redrawWhenFontsLoad(redraw)
  return { stage, redraw }
}

function exactness(stage: PixelStage, what: string): string {
  const c = stage.choice
  const ratio = window.devicePixelRatio || 1
  const size = `${Math.round(c.cssWidth)} x ${Math.round(c.cssHeight)} CSS px`
  if (c.exact) return `${what}: ${size}, ${c.deviceScale} device pixels per virtual pixel. Pixel-exact.`
  return `${what}: ${size}. Your display scale (${ratio}x) makes this ${c.deviceScale.toFixed(2)} device pixels per virtual pixel, so it cannot be pixel-exact here; colors stay exact.`
}

function buildSprites(): void {
  $('sprites-dpr').textContent = `Device pixel ratio here: ${window.devicePixelRatio || 1}. A 1x view is pixel-exact when this is a whole number.`
  const box = $('sprites')
  for (const entry of SPRITES) {
    const g = sprite(entry.id)
    const small = el('div', { className: 'sprite-card__view' })
    const big = el('div', { className: 'sprite-card__view sprite-card__big' })
    const card = el(
      'figure',
      { className: 'sprite-card' },
      el('figcaption', { className: 'sprite-card__label' }, el('span', { className: 'sprite-card__name' }, entry.id), ` ${g.width} x ${g.height}, ${spriteSource(entry.id) === 'png' ? 'from a hand-made PNG' : entry.origin === 'imported' ? 'imported' : entry.origin === 'derived' ? 'derived from imported art' : 'code-drawn'}. ${entry.description}.`),
      el('div', { className: 'sprite-card__views' }, small, big),
    )
    box.append(card)
    mountSprite(small, entry.id, { mode: { kind: 'fixed', cssScale: 1 } })
    mountSprite(big, entry.id, { mode: { kind: 'fit', maxCssScale: 4 }, label: `${entry.id}, enlarged` })
  }
}

function buildAvatars(): void {
  const cols = 6
  const rows = 4
  mountGrid(
    $('avatars'),
    () => {
      const g = emptyGrid(cols * 18 - 2, rows * 18 - 2)
      for (let i = 0; i < cols * rows; i++) blit(g, composeAvatar(avatarParts(i + 1), sprite), (i % cols) * 18, Math.floor(i / cols) * 18)
      return g
    },
    { mode: { kind: 'fit', maxCssScale: 4 }, label: 'Twenty-four generated viewer avatars' },
  )
}

const CAKE_SEEDS = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233]
/** Space between the plate and the cut pieces, and between the two pieces, in the cake sheet. */
const SHEET_GAP = 10

function buildCakes(): void {
  const box = $('cakes')
  for (const seed of CAKE_SEEDS) {
    const cake = generateCake(seed)
    const plate = plateGrid(cake)
    const whole = cakeGrid(cake)
    const best = bestCut(cake)
    // Left: the cake on its plate, as before the cut. Right: its two pieces at the best cut, pulled
    // apart so the cut faces show, each piece at its own place in the cake.
    const piecesX = plate.grid.width + SHEET_GAP
    const g = emptyGrid(piecesX + cake.width + SHEET_GAP, plate.grid.height)
    blit(g, plate.grid, 0, 0)
    blit(g, whole, -plate.offsetX, -plate.offsetY)
    const { left, right } = cutPieces(cake, best.cut, whole)
    if (left) blit(g, left.grid, piecesX + left.dx, -plate.offsetY + left.dy)
    if (right) blit(g, right.grid, piecesX + SHEET_GAP + right.dx, -plate.offsetY + right.dy)
    const s = splitAt(cake, best.cut)
    const r = judgeCut(s.left, s.right)
    const view = el('div', { className: 'stage-frame' })
    box.append(
      el(
        'figure',
        { className: 'cake-card' },
        view,
        el(
          'figcaption',
          { className: 'cake-card__label' },
          `Seed ${seed}: ${cake.width} x ${cake.height}, ${cake.area} px. Best cut ${r.headline} at column ${best.cut} of ${cake.width}, pieces ${s.left} and ${s.right} px.`,
        ),
      ),
    )
    mountGrid(view, g, { mode: { kind: 'fit', maxCssScale: 2 }, label: `Cake from seed ${seed} on its plate, and its two pieces at the best cut` })
  }
}

function buildHostLoses(): void {
  let start = performance.now()
  let forceReduced = false
  let raf = 0
  const { width, height } = HOST_LOSES_SIZE
  const scene = mountScene(
    $('host-loses'),
    width,
    height,
    { kind: 'fit' },
    (ctx, palette, font) => drawHostLoses(ctx, hostLosesFrame(performance.now() - start, forceReduced || prefersReducedMotion()), palette, font),
    'Host loses: the host in a dunce cap, stamped ROTTED, surrounded by the chat.',
  )
  const play = (reduced: boolean): void => {
    cancelAnimationFrame(raf)
    forceReduced = reduced
    start = performance.now()
    $('host-loses').dataset.playing = 'true'
    const tick = (): void => {
      scene.redraw()
      if (performance.now() - start < HOST_LOSES_DURATION && !(forceReduced || prefersReducedMotion())) raf = requestAnimationFrame(tick)
      else $('host-loses').dataset.playing = 'false'
    }
    tick()
  }
  $('loses-replay').addEventListener('click', () => play(false))
  $('loses-reduced').addEventListener('click', () => play(true))
  // Start once the section scrolls into view, so the sequence is not over before anyone sees it.
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      io.disconnect()
      play(false)
    }
  })
  io.observe($('host-loses'))
}

function buildStream(): void {
  const fit = mountScene($('stream-host'), 320, 180, { kind: 'fit' }, drawHostRevealMock, 'Host stage: the host cut 81/19, the scale tips far to the left. Label: Host vs Chat.')
  const thumb = mountScene($('stream-thumb'), 320, 180, { kind: 'fixed', cssScale: 1 }, drawHostRevealMock, 'The same host stage at thumbnail size.')
  const captions = (): void => {
    $('stream-host-caption').textContent = exactness(fit.stage, 'Shown at the largest whole scale that fits')
    $('stream-thumb-caption').textContent = exactness(thumb.stage, 'Thumbnail at 1x')
  }
  captions()
  window.addEventListener('resize', captions)
  mountScene(
    $('phone-mock'),
    180,
    320,
    { kind: 'fit' },
    drawPhoneRevealMock,
    'Phone stage: you cut 49/51, the host cut 81/19. Label: Host vs Chat.',
    () => Math.floor(smallViewportHeight() * 0.85),
  )
}

/* ---------- Stamp replay ---------- */

function landStamp(): void {
  const stamp = $('stamp-specimen')
  stamp.classList.remove('stamp--land')
  void stamp.offsetWidth // restart the animation
  stamp.classList.add('stamp--land')
}

/* ---------- Start ---------- */

function renderAll(theme: Theme): void {
  syncSwitcher(theme)
  renderColors(theme)
  renderType(theme)
}

initTheme()
buildSwitcher()
renderAll(currentTheme())
onThemeChange(renderAll)
window.matchMedia('(min-width: 720px)').addEventListener('change', () => renderType(currentTheme()))
$('stamp-replay').addEventListener('click', landStamp)
buildSprites()
buildAvatars()
buildCakes()
buildHostLoses()
buildStream()
