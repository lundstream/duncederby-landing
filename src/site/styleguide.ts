import '../profile/style.ts'
import './site.css'
import './styleguide.css'
import { FONT_IDS, FONTS, TYPE_STEPS, formatPx, stepSize } from '../profile/fonts.ts'
import { ALIASES, ALIAS_INFO, PALETTE_IDS, PALETTES, ROLES, ROLE_INFO } from '../profile/palettes.ts'
import { applyTheme, currentTheme, initTheme, onThemeChange, themeSearch, type Theme } from '../profile/theme.ts'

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

/* ---------- Colours ---------- */

function renderColours(theme: Theme): void {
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
  display: 'Host 2-1 Chat',
  h1: 'Can you beat your own chat?',
  h2: 'Try one: cut the cake in half.',
  h3: 'How it works',
  lead: 'A live party game for streamers and their viewers.',
  body: 'Everyone plays the same 20-second challenge on their phone. You cut 47/53.',
  small: 'A Lundstream project. 0123456789',
}

function renderType(theme: Theme): void {
  const f = FONTS[theme.font]
  $('type-intro').textContent = `${f.name}: native size ${f.nativeLabel}, cap height ${f.capHeight} font pixels. ${f.character} Licence ${f.license.spdx}: ${f.license.copyright}.`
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
  renderColours(theme)
  renderType(theme)
}

initTheme()
buildSwitcher()
renderAll(currentTheme())
onThemeChange(renderAll)
window.matchMedia('(min-width: 720px)').addEventListener('change', () => renderType(currentTheme()))
$('stamp-replay').addEventListener('click', landStamp)
