/**
 * Browser checks against a running build (for example the Docker container or `npm run preview`).
 *
 *   npm run verify:browser -- [baseUrl]        default http://localhost:8080
 *
 * Uses headless Edge or Chrome via scripts/lib/cdp.mjs. Screenshots and a JSON summary go to
 * .verify/ (git-ignored). Exits 1 if any check fails.
 *
 * 1. Routes: /, /styleguide/ and /styleguide/capture/ open directly, without console errors and
 *    without a single request to another host.
 * 2. Palettes: for each of the three palettes, every pixel of every canvas is a color of that
 *    palette, and a screenshot with all text made transparent (so the browser's text
 *    anti-aliasing is excluded) contains only that palette's colors. The landing page is fixed to
 *    Chalkboard, so it is checked against Chalkboard whatever ?palette= says.
 * 3. Landing page at 360 x 800 (touch), 1366 x 768 and 1920 x 1080 (mouse), each with an
 *    ordinary (visibly poor) cut, an unequal cut that rounds to 50/50 and an exact one, on fixed
 *    cakes: from the top of the page and without scrolling, the headline, the whole cake and the
 *    aiming line are on screen before the cut, and the scale, the split, the reaction and an
 *    enabled "One more cake" after it; the split, the tilt, the counts and the reaction's pool
 *    agree; the scale reaches its final step before any number appears. Before the cut nothing is
 *    reserved under the stage, "Try one:" has its own line, and the Host and the Judge are drawn
 *    exactly as imported, beside the logo on phones and beside the stage (at its scale) above
 *    that. Reduced motion shows the result at once. Touch follows the finger until release and
 *    "One more cake" gives a new cake; at 1366 x 768 the keyboard alone (skip link, stage, cut,
 *    play again, every stop with a focus ring) does the same, also under reduced motion.
 *    Mode cards (shipped, and a fixture with a destination reached by Tab), the six games and
 *    "Playable here" back to the cake, and the link preview (og:image is the committed cover).
 * 4. Host loses: normal motion (cap above the head, then on it, then the stamp) and reduced motion
 *    (end state at once).
 * 5. Capture view: exactly 1280 x 720 CSS px at 4x, palette-only pixels.
 * 6. No horizontal overflow at 320 CSS px; the host scene is shown at 1x or more.
 */
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { launch, sleep } from './lib/cdp.mjs'

const require = createRequire(import.meta.url)
const { PNG } = require('pngjs')

const base = (process.argv[2] ?? 'http://localhost:8080').replace(/\/+$/, '')
const outDir = path.resolve('.verify')
fs.mkdirSync(outDir, { recursive: true })
const origin = new URL(base).origin

// Run with --experimental-strip-types (see package.json) so the palettes come from the source.
const { PALETTES: SOURCE, PALETTE_IDS } = await import('../src/profile/palettes.ts')
const PALETTES = Object.fromEntries(PALETTE_IDS.map((id) => [id, new Set(Object.values(SOURCE[id].colors))]))

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}
const hex = (r, g, b) => `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`

function offPaletteInPng(file, allowed) {
  const img = PNG.sync.read(fs.readFileSync(file))
  const counts = new Map()
  let total = 0
  for (let i = 0; i < img.data.length; i += 4) {
    total++
    const h = hex(img.data[i], img.data[i + 1], img.data[i + 2])
    if (!allowed.has(h)) counts.set(h, (counts.get(h) ?? 0) + 1)
  }
  const off = [...counts.values()].reduce((a, b) => a + b, 0)
  return { total, off, top: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5) }
}

/** Reads every canvas on the page and returns colors outside the palette. */
const CANVAS_PROBE = `(() => {
  const out = { canvases: 0, pixels: 0, off: {} }
  for (const c of document.querySelectorAll('canvas')) {
    if (!c.isConnected || c.width === 0) continue
    const ctx = c.getContext('2d')
    const d = ctx.getImageData(0, 0, c.width, c.height).data
    out.canvases++
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue
      out.pixels++
      const h = '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('') + (d[i + 3] === 255 ? '' : '/' + d[i + 3])
      out.off[h] = (out.off[h] || 0) + 1
    }
  }
  return out
})()`

async function shotFullPage(page, file, width) {
  const height = await page.evaluate('document.documentElement.scrollHeight')
  const slices = []
  for (let y = 0; y < height; y += 2500) {
    const f = `${file}-${slices.length}.png`
    await page.screenshot(f, { x: 0, y, width, height: Math.min(2500, height - y) })
    slices.push(f)
  }
  return slices
}

async function withPage(opts, fn) {
  const page = await launch(opts)
  try {
    return await fn(page)
  } finally {
    await page.close()
  }
}

const thirdParty = (urls) => urls.filter((u) => /^https?:/.test(u) && new URL(u).origin !== origin)

/* ---------- 1. Routes ---------- */
for (const route of ['/', '/styleguide/', '/styleguide/capture/']) {
  await withPage({ width: 1280, height: 900 }, async (page) => {
    await page.goto(`${base}${route}`)
    await page.evaluate('document.fonts.ready.then(() => true)')
    await sleep(800)
    const title = await page.evaluate('document.title')
    const canvases = await page.evaluate('document.querySelectorAll("canvas").length')
    check(`route ${route} opens directly`, title && canvases > 0, `title "${title}", ${canvases} canvases`)
    check(`route ${route}: no requests to other hosts`, thirdParty(page.requests).length === 0, `${page.requests.length} requests${thirdParty(page.requests).length ? `: ${thirdParty(page.requests).join(', ')}` : ''}`)
    check(`route ${route}: no console errors`, page.errors.length === 0, page.errors.join(' | '))
  })
}

/* ---------- 2. Palettes ---------- */
for (const id of PALETTE_IDS) {
  for (const route of ['/', '/styleguide/']) {
    await withPage({ width: 1100, height: 900, reducedMotion: true }, async (page) => {
      await page.send('Page.setBypassCSP', { enabled: true })
      await page.goto(`${base}${route}?palette=${id}`)
      await page.evaluate('document.fonts.ready.then(() => true)')
      // Visit the whole page once, so scroll-triggered scenes have drawn.
      const h = await page.evaluate('document.documentElement.scrollHeight')
      for (let y = 0; y < h; y += 800) await page.evaluate(`scrollTo(0, ${y})`)
      await page.evaluate('scrollTo(0, 0)')
      await sleep(900)
      const probe = await page.evaluate(CANVAS_PROBE)
      // The landing page fixes Chalkboard (<html data-palette-fixed>): ?palette= must not change it.
      const fixed = route === '/' ? 'chalkboard' : null
      const expected = fixed ?? id
      const allowed = PALETTES[expected]
      const label = fixed ? `${route}?palette=${id} (fixed: ${fixed})` : `${route} in ${id}`
      if (fixed) {
        const attr = await page.evaluate('document.documentElement.dataset.palette')
        check(`${label}: stays ${fixed}`, attr === fixed, `data-palette="${attr}"`)
      }
      const off = Object.entries(probe.off).filter(([h]) => !allowed.has(h))
      check(`${label}: canvas pixels use only ${expected}`, off.length === 0, `${probe.canvases} canvases, ${probe.pixels} pixels${off.length ? `, off: ${off.slice(0, 5).map(([h, n]) => `${h} x${n}`).join(', ')}` : ''}`)
      // Authored UI colors: hide text so only boxes, borders, shadows and canvases remain. The
      // production CSP blocks the test's own injected <style>, so this page was opened with
      // Page.setBypassCSP (the routes check above runs with the real CSP).
      const hidden = await page.evaluate(`(async () => {
        const s = document.createElement('style')
        s.textContent = '*,*::before,*::after{color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;caret-color:transparent!important;transition:none!important}'
        document.head.append(s)
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        return getComputedStyle(document.querySelector('h1, h2')).color
      })()`)
      if (hidden !== 'rgba(0, 0, 0, 0)') throw new Error(`could not hide text for the UI color check (computed color: ${hidden})`)
      await sleep(200)
      const slices = await shotFullPage(page, path.join(outDir, `ui-${id}-${route === '/' ? 'landing' : 'styleguide'}`), 1100)
      let total = 0
      let offPx = 0
      const top = new Map()
      for (const f of slices) {
        const r = offPaletteInPng(f, allowed)
        total += r.total
        offPx += r.off
        for (const [h, n] of r.top) top.set(h, (top.get(h) ?? 0) + n)
      }
      check(`${label}: UI colors (text hidden) use only ${expected}`, offPx === 0, `${total} px checked${offPx ? `, ${offPx} off: ${[...top.entries()].slice(0, 5).map(([h, n]) => `${h} x${n}`).join(', ')}` : ''}`)
    })
  }
}

/* ---------- 3. Landing page: the opening, the demo and its result ---------- */
const stageInfo = `(() => { const host = document.getElementById('demo-stage'); const c = host.querySelector('canvas'); const r = c.getBoundingClientRect(); return { ...host.dataset, rect: { x: r.x, y: r.y, w: r.width, h: r.height }, scale: c.dataset.scale } })()`

/** The one instruction next to the cake, per input (src/half-baked/demo.ts, INSTRUCTIONS). */
const INSTRUCTION = {
  touch: 'Drag to aim. Release to cut.',
  mouse: 'Move to aim. Click to cut.',
  keyboard: 'Arrow keys to aim. Enter to cut.',
}

/** Everything the result checks need: texts, the stage's data and boxes in viewport coordinates. */
const resultInfo = `(() => {
  const q = (id) => document.getElementById(id)
  const box = (el) => { const b = el.getBoundingClientRect(); return b.width || b.height ? { top: b.top, bottom: b.bottom, left: b.left, right: b.right } : null }
  const host = q('demo-stage')
  const btn = q('new-cake')
  return {
    ...host.dataset,
    status: q('demo-status').textContent,
    split: q('demo-split').textContent,
    kind: q('demo-outcome').dataset.kind,
    reaction: q('demo-reaction').textContent,
    detail: q('demo-detail').textContent,
    howOpen: q('demo-how').open,
    detailVisible: q('demo-detail').checkVisibility(),
    outcomeShown: !q('demo-outcome').hidden,
    button: btn.textContent.trim(),
    hint: q('demo-hint').textContent,
    hintShown: q('demo-hint').checkVisibility(),
    // Every shown text on the page that tells how to aim or cut.
    instructions: [...document.querySelectorAll('main *')].filter((el) => el.children.length === 0 && el.checkVisibility() && /to aim|to cut\\b|drag|click|arrow keys|let go/i.test(el.textContent) && !/cut the cake in half/i.test(el.textContent)).length,
    buttonEnabled: !btn.disabled && btn.getAttribute('aria-disabled') !== 'true',
    active: document.activeElement && (document.activeElement.id || document.activeElement.className),
    scrollY: scrollY,
    vw: innerWidth,
    vh: innerHeight,
    box: {
      stage: box(host.querySelector('canvas')),
      h1: box(document.querySelector('h1')),
      hint: box(q('demo-hint')),
      split: box(q('demo-split')),
      reaction: box(q('demo-reaction')),
      button: box(btn),
      how: box(q('demo-how')),
      detail: box(q('demo-detail')),
    },
  }
})()`

/** The opening's boxes: the result block, the instruction, the heading's lines, the cast, the logo. */
const OPENING_INFO = `(() => {
  const box = (el) => { if (!el || !el.checkVisibility()) return null; const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, h: b.height } }
  const cast = (sel) => [...document.querySelectorAll(sel + ' canvas')].map((c) => { const b = box(c); return b && b.h ? { ...b, scale: c.dataset.scale } : null })
  const stage = document.querySelector('#demo-stage canvas')
  const task = document.querySelector('.demo__title-task')
  return {
    result: box(document.getElementById('demo-result')),
    hint: box(document.getElementById('demo-hint')),
    lead: box(document.querySelector('.hero__lead')),
    demoColumn: box(document.querySelector('.opening__demo')) ?? { bottom: NaN },
    logo: box(document.querySelector('#logo canvas')),
    stage: { ...box(stage), scale: stage.dataset.scale },
    heroCast: cast('.hero__cast'),
    sceneCast: cast('.demo__cast'),
    title: { taskLines: task.getClientRects().length, taskTop: task.getBoundingClientRect().top, leadBottom: document.querySelector('.demo__title-lead').getBoundingClientRect().bottom },
    canvases: document.querySelectorAll('canvas').length,
  }
})()`

/** The cast canvases sampled once per virtual pixel: a hex color, or '' where transparent. */
const castPixels = (sel) => `[...document.querySelectorAll('${sel}')].map((el) => {
  const c = el.querySelector('canvas'); const s = +c.dataset.scale; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  const w = c.width / s; const h = c.height / s; const px = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y * s + (s >> 1)) * c.width + x * s + (s >> 1)) * 4; px.push(d[i + 3] ? '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('') : '') }
  return { id: el.dataset.cast, w, h, px }
})`
const { host48, judge48 } = await import('../src/profile/sprites/art/cast.ts')
const { renderRgba } = await import('../src/profile/sprites/grid.ts')
function expectedCastPixels(id) {
  const g = { 'host-48': host48, 'judge-48': judge48 }[id]
  const rgba = renderRgba(g, SOURCE.chalkboard)
  const px = []
  for (let i = 0; i < g.width * g.height; i++) px.push(rgba[i * 4 + 3] ? hex(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]) : '')
  return px
}

/** Rows of the stage (virtual pixels) in viewport coordinates. */
const rowsOnScreen = (r, top, bottom) => {
  const k = (r.box.stage.bottom - r.box.stage.top) / +r.stageHeight
  return { top: r.box.stage.top + top * k, bottom: r.box.stage.top + bottom * k }
}
const inView = (b, r) => !!b && b.top >= -0.5 && b.bottom <= r.vh + 0.5 && b.left >= -0.5 && b.right <= r.vw + 0.5
const fmt = (b) => (b ? `${Math.round(b.top)}-${Math.round(b.bottom)}` : 'hidden')

const { judgeCut } = await import('../src/half-baked/scoring.ts')
const { LINES } = await import('../src/half-baked/lines.ts')

/**
 * The split, the scale, the reaction and "How it's scored" all tell the same story: the reaction
 * comes from the pool of the band judgeCut gives these counts (the perfect pool only for equal
 * counts), and the screen reader hears the same line.
 */
function agrees(r) {
  const j = judgeCut(+r.left, +r.right)
  const pool = j.exact ? LINES.perfect : LINES[j.band]
  const reactionOk = pool.includes(r.reaction) && r.status.endsWith(r.reaction) && j.tilt === +r.tilt
  return reactionOk && numbersAgree(r)
}

function numbersAgree(r) {
  const left = +r.left
  const right = +r.right
  const tilt = +r.tilt
  if (left === right) return r.kind === 'exact' && tilt === 0 && r.split === 'Perfect 50/50' && /perfect 50\/50/i.test(r.status) && r.detail === `Both halves: ${left} pixels.`
  const heavier = left > right ? 'left' : 'right'
  if (Math.sign(tilt) !== (heavier === 'left' ? -1 : 1) || !r.status.includes(`the ${heavier} half is heavier`)) return false
  const counts = `Left half: ${left} pixels. Right half: ${right} pixels.`
  if (r.kind === 'almost') return Math.abs(tilt) === 1 && r.split === `Almost 50/50 · ${heavier} heavier` && r.detail === counts
  const [l, rr] = r.split.split(' / ').map(Number)
  return r.kind === 'split' && l + rr === 100 && (heavier === 'left' ? l > rr : rr > l) && r.detail === `The ${heavier} half is heavier. ${counts}`
}

/** Records, every frame from now until the reveal is done: time, state, drawn tilt, result shown. */
const RECORD = `(() => {
  const t = []
  window.__timeline = t
  const h = document.getElementById('demo-stage')
  const o = document.getElementById('demo-outcome')
  const f = () => { t.push([performance.now(), h.dataset.state, h.dataset.drawnTilt ?? null, !o.hidden]); if (h.dataset.state !== 'done') requestAnimationFrame(f) }
  requestAnimationFrame(f)
  return true
})()`

/** The result appears only after the scale has reached its final step and stayed there a beat. */
function scaleFirst(timeline, tilt, minBeat) {
  const shown = timeline.find((e) => e[3])
  const settled = timeline.find((e) => e[1] !== 'aim' && e[2] !== null && +e[2] === tilt)
  if (!shown || !settled) return { ok: false, detail: 'no result or no final tilt recorded' }
  const beat = Math.round(shown[0] - settled[0])
  return { ok: +shown[2] === tilt && beat >= minBeat, detail: `final tilt ${tilt} drawn ${beat} ms before the numbers` }
}

/** Cuts at a cake column with touch (a short drag that ends on the column) or a mouse click. */
async function cutAt(page, input, col) {
  const s = await page.evaluate(stageInfo)
  const k = s.rect.w / +s.stageWidth
  const x = s.rect.x + (+s.originX + col) * k
  const y = s.rect.y + (+s.originY + +s.cakeHeight * 0.6) * k
  if (input === 'touch') {
    await page.touch('touchStart', x - 24, y)
    for (let i = 1; i <= 6; i++) {
      await page.touch('touchMove', x - 24 + (24 * i) / 6, y)
      await sleep(20)
    }
    await page.touch('touchEnd', x, y)
  } else {
    await page.mouse('mouseMoved', x, y)
    await sleep(50)
    await page.mouse('mousePressed', x, y, 'left')
    await page.mouse('mouseReleased', x, y, 'left')
  }
}

const SIZES = [
  { w: 360, h: 800, input: 'touch' },
  { w: 1366, h: 768, input: 'mouse' },
  { w: 1920, h: 1080, input: 'mouse' },
]
// Fixed cakes and columns: an ordinary bad cut, an unequal cut that rounds to 50/50, an exact one.
const CASES = [
  { name: 'ordinary', cake: 4242, col: 31 },
  { name: 'near miss', cake: 1, col: 55 },
  { name: 'exact', cake: 402, col: 57 },
]

for (const size of SIZES) {
  const label = `${size.w}x${size.h}`
  const touch = size.input === 'touch'
  for (const c of CASES) {
    await withPage({ width: size.w, height: size.h, dpr: touch ? 2 : 1, mobile: touch }, async (page) => {
      await page.goto(`${base}/?cake=${c.cake}`)
      await page.evaluate('document.fonts.ready.then(() => true)')
      await sleep(500)
      const before = await page.evaluate(resultInfo)
      const cake = rowsOnScreen(before, +before.originY, +before.originY + +before.cakeHeight)
      const aim = rowsOnScreen(before, +before.aimTop, +before.aimBottom)
      const firstScreen =
        before.scrollY === 0 &&
        inView(before.box.h1, before) &&
        inView(before.box.stage && { ...before.box.stage, ...cake }, before) &&
        inView(before.box.stage && { ...before.box.stage, ...aim }, before)
      if (c.name === 'ordinary') {
        check(`${label}: headline, whole cake and aiming line on the first screen, no scrolling`, firstScreen, `h1 ${fmt(before.box.h1)}, cake ${fmt(cake)}, knife to plate ${fmt(aim)}, viewport ${before.vh}`)
        if (!touch) check(`${label}: two columns, the text left of the cake`, before.box.h1.right <= before.box.stage.left && before.box.stage.top < before.box.h1.bottom, `h1 right ${Math.round(before.box.h1.right)}, stage left ${Math.round(before.box.stage.left)}`)
        const want = touch ? INSTRUCTION.touch : INSTRUCTION.mouse
        const nextToCake = before.box.hint && before.box.hint.top >= before.box.stage.bottom && before.box.hint.top - before.box.stage.bottom < 40
        check(`${label}: exactly one instruction, next to the cake, for ${touch ? 'touch' : 'a mouse'}`, before.hint === want && before.hintShown && before.instructions === 1 && nextToCake, `"${before.hint}" ${fmt(before.box.hint)} under the stage at ${Math.round(before.box.stage.bottom)}, ${before.instructions} instruction(s) shown`)
        const o = await page.evaluate(OPENING_INFO)
        // No empty band under the stage before the cut: nothing is reserved for the result.
        const noBand = o.result.h === 0 && (touch ? o.lead.top - o.hint.bottom <= 48 : Math.abs(o.demoColumn.bottom - o.hint.bottom) <= 1)
        check(`${label}: no empty space reserved under the stage before the cut`, noBand, `result block ${o.result.h} px high; ${touch ? `description starts ${Math.round(o.lead.top - o.hint.bottom)} px under the instruction` : `demo column ends ${Math.round(o.demoColumn.bottom - o.hint.bottom)} px under it`}`)
        check(`${label}: "Try one:" on its own line, "cut the cake in half." in one piece`, o.title.taskLines === 1 && o.title.leadBottom <= o.title.taskTop + 1, `task on ${o.title.taskLines} line(s)`)
        // The cast: beside the logo on phones, beside the stage at its scale from 720 px.
        const [host, judge] = touch ? o.heroCast : o.sceneCast
        const s = o.stage
        const castOk = touch
          ? host && judge && o.sceneCast.every((c) => !c) && host.right <= o.logo.left && judge.left >= o.logo.right && host.bottom <= before.vh && judge.bottom <= before.vh
          : host && judge && o.heroCast.every((c) => !c) && host.scale === s.scale && judge.scale === s.scale && Math.abs(host.bottom - s.bottom) <= 1 && Math.abs(judge.bottom - s.bottom) <= 1 && host.right <= s.left && s.left - host.right <= 12 && judge.left >= s.right && judge.left - s.right <= 12
        check(`${label}: the Host and the Judge ${touch ? 'flank the logo on the first screen' : 'stand beside the stage, at its scale, on its bottom edge'}`, castOk, `host ${host ? `${Math.round(host.left)}-${Math.round(host.right)} x ${host.scale}` : 'hidden'}, judge ${judge ? `${Math.round(judge.left)}-${Math.round(judge.right)} x ${judge.scale}` : 'hidden'}, ${touch ? `logo ${Math.round(o.logo.left)}-${Math.round(o.logo.right)}` : `stage ${Math.round(s.left)}-${Math.round(s.right)} x ${s.scale}`}`)
        // Raster artwork: every shown cast canvas is exactly the imported sprite in Chalkboard (so
        // nobody on this page wears the cap), and the page has no canvas beyond the known ones.
        const shown = await page.evaluate(castPixels(touch ? '.hero__cast' : '.demo__cast'))
        const castExact = shown.length === 2 && shown.every((c) => c.px.join() === expectedCastPixels(c.id).join())
        check(`${label}: the cast is drawn exactly as imported, in Chalkboard`, castExact && o.canvases === 12, `${shown.map((c) => `${c.id} ${c.w}x${c.h}`).join(', ')}; ${o.canvases} canvases (logo, 4 cast, stage, 6 icons)`)
      }
      if (touch) await page.screenshot(path.join(outDir, `landing-360-${c.name.replace(' ', '-')}-before.png`))
      await page.evaluate(RECORD)
      await cutAt(page, size.input, c.col)
      await page.waitFor(`document.getElementById('demo-stage').dataset.state === 'done'`, 8000)
      await sleep(150)
      const r = await page.evaluate(resultInfo)
      // The recorder logs on its own frames: wait for its entry of the finished state.
      await page.waitFor(`window.__timeline.length && window.__timeline[window.__timeline.length - 1][1] === 'done'`, 3000)
      const timeline = await page.evaluate('window.__timeline')
      const reveal = rowsOnScreen(r, +r.revealTop, +r.revealBottom)
      const together =
        r.scrollY === 0 &&
        inView(r.box.stage && { ...r.box.stage, ...reveal }, r) &&
        inView(r.box.split, r) &&
        inView(r.box.reaction, r) &&
        inView(r.box.button, r) &&
        r.button === 'One more cake' &&
        r.buttonEnabled
      check(`${label} ${c.name}: scale, split, reaction and "One more cake" on screen together, no scrolling`, together, `scale ${fmt(reveal)}, split ${fmt(r.box.split)}, reaction ${fmt(r.box.reaction)}, button ${fmt(r.box.button)}, scrollY ${r.scrollY}`)
      check(`${label} ${c.name}: the split, the scale and the counts agree`, +r.cut === c.col && agrees(r), `column ${r.cut}: "${r.split}", tilt ${r.tilt}, "${r.detail}"`)
      const sf = scaleFirst(timeline, +r.tilt, 400)
      check(`${label} ${c.name}: the scale tips before any number appears`, sf.ok, sf.detail)
      if (touch) await page.screenshot(path.join(outDir, `landing-360-${c.name.replace(' ', '-')}-after.png`))
      // For review by eye: the desktop result of a visibly poor cut.
      if (size.w === 1366 && c.name === 'ordinary') await page.screenshot(path.join(outDir, 'landing-1366-poor-cut-result.png'))
      if (size.w === 1366 && c.name === 'ordinary') {
        // "How it's scored" starts closed; opening it shows the counts without moving anything above.
        const closed = !r.howOpen && !r.detailVisible
        const sum = await page.evaluate(`(() => { const b = document.querySelector('#demo-how summary').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } })()`)
        await page.mouse('mousePressed', sum.x, sum.y, 'left')
        await page.mouse('mouseReleased', sum.x, sum.y, 'left')
        await sleep(100)
        const open = await page.evaluate(resultInfo)
        check(`${label}: "How it's scored" is closed at first and opens to the counts`, closed && open.howOpen && open.detailVisible && inView(open.box.detail, open) && open.box.split.top === r.box.split.top, `"${open.detail}"`)
      }
      check(`${label} ${c.name}: no requests to other hosts, no errors`, thirdParty(page.requests).length === 0 && page.errors.length === 0, page.errors.join(' | '))
    })
  }
}

// Reduced motion: the end state and the result at once.
await withPage({ width: 1366, height: 768, reducedMotion: true }, async (page) => {
  await page.goto(`${base}/?cake=4242`)
  await page.evaluate('document.fonts.ready.then(() => true)')
  await sleep(400)
  await page.evaluate(RECORD)
  await cutAt(page, 'mouse', 31)
  await page.waitFor(`document.getElementById('demo-stage').dataset.state === 'done'`, 3000)
  // The recorder logs on its own frames: wait for its entry of the finished state.
  await page.waitFor(`window.__timeline.length && window.__timeline[window.__timeline.length - 1][1] === 'done'`, 3000)
  const timeline = await page.evaluate('window.__timeline')
  const r = await page.evaluate(resultInfo)
  const firstReveal = timeline.findIndex((e) => e[1] !== 'aim')
  const shown = timeline.findIndex((e) => e[3])
  check('reduced motion: the final tilt and the result appear at once', shown >= 0 && shown - firstReveal <= 1 && +timeline[shown][2] === +r.tilt && agrees(r), `result ${shown - firstReveal} frame(s) after the cut, tilt ${timeline[shown]?.[2]}`)
})

// Touch at 360 x 800 from the top of the page: the cut follows the finger and waits for release.
await withPage({ width: 360, height: 800, dpr: 2, mobile: true }, async (page) => {
  await page.goto(`${base}/?cake=4242`)
  await page.evaluate('document.fonts.ready.then(() => true)')
  await sleep(500)
  await page.screenshot(path.join(outDir, 'landing-360-first-screen.png'))
  const s = await page.evaluate(stageInfo)
  const toClient = (vx, vy) => ({ x: s.rect.x + (vx / +s.stageWidth) * s.rect.w, y: s.rect.y + (vy / +s.stageHeight) * s.rect.h })
  const ox = +s.originX
  const oy = +s.originY
  const cw = +s.cakeWidth
  const ch = +s.cakeHeight
  const a = toClient(ox + cw * 0.25, oy + ch * 0.6)
  const b = toClient(ox + cw * 0.7, oy + ch * 0.6)
  const c = toClient(ox + cw * 0.52, oy + ch * 0.6)
  await page.touch('touchStart', a.x, a.y)
  const cuts = []
  // Browsers deliver pointer moves with the next animation frame, so wait a frame before reading.
  const readCut = async () => {
    await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
    return +(await page.evaluate(`document.getElementById('demo-stage').dataset.cut`))
  }
  for (let i = 1; i <= 6; i++) {
    await page.touch('touchMove', a.x + ((b.x - a.x) * i) / 6, a.y)
    cuts.push(await readCut())
  }
  for (let i = 1; i <= 4; i++) {
    await page.touch('touchMove', b.x + ((c.x - b.x) * i) / 4, a.y)
    cuts.push(await readCut())
  }
  const stillAiming = (await page.evaluate(`document.getElementById('demo-stage').dataset.state`)) === 'aim'
  const shotRect = await page.evaluate(`(() => { const b = document.querySelector('#demo-stage canvas').getBoundingClientRect(); return { x: b.x + scrollX, y: b.y + scrollY, width: b.width, height: b.height } })()`)
  await page.screenshot(path.join(outDir, 'touch-aiming.png'), shotRect)
  const movedBothWays = cuts.some((v, i) => i > 0 && v > cuts[i - 1]) && cuts.some((v, i) => i > 0 && v < cuts[i - 1])
  check('touch: the cut follows the finger both ways and nothing is cut before release', movedBothWays && stillAiming, `columns ${cuts.join(' ')}`)
  await page.touch('touchEnd', c.x, c.y)
  await page.waitFor(`document.getElementById('demo-stage').dataset.state === 'done'`, 8000)
  const r = await page.evaluate(resultInfo)
  check('touch: releasing cuts at the last finger position', +r.cut === cuts[cuts.length - 1], `cut at column ${r.cut}`)
  check('touch: the page did not scroll by itself', r.scrollY === 0, `scrollY ${r.scrollY}`)
  const read = r.outcomeShown && inView(r.box.split, r) && inView(r.box.reaction, r) && inView(r.box.button, r) && agrees(r)
  check('touch: the split, the scale and the reaction are on screen and agree', read, `"${r.split}", tilt ${r.tilt}, "${r.reaction}"`)
  // Play again: tap "One more cake".
  const btn = await page.evaluate(`(() => { const b = document.getElementById('new-cake').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } })()`)
  await page.touch('touchStart', btn.x, btn.y)
  await page.touch('touchEnd', btn.x, btn.y)
  await sleep(300)
  const again = await page.evaluate(resultInfo)
  check('touch: tapping "One more cake" gives a new cake to cut, without scrolling', again.state === 'aim' && again.seed !== r.seed && !again.outcomeShown && again.hintShown && again.hint === INSTRUCTION.touch && again.scrollY === 0, `state ${again.state}, cake ${r.seed} -> ${again.seed}, instruction "${again.hint}", scrollY ${again.scrollY}`)
})

// Keyboard only, at 1366 x 768: skip link, stage, cut, result, play again. Every stop must show a
// focus ring. Once with normal motion, once with reduced motion (the result at once).
const FOCUS = `(() => { const a = document.activeElement; const s = getComputedStyle(a); const b = a.getBoundingClientRect(); return { id: a.id || a.className, text: a.textContent.trim().slice(0, 40), ring: a.matches(':focus-visible') && s.outlineStyle === 'solid' && parseFloat(s.outlineWidth) >= 2, inView: b.top >= 0 && b.bottom <= innerHeight } })()`
for (const reduced of [false, true]) {
  const tag = reduced ? 'keyboard, reduced motion' : 'keyboard'
  await withPage({ width: 1366, height: 768, dpr: 1, reducedMotion: reduced }, async (page) => {
    await page.goto(`${base}/?cake=4242`)
    await page.evaluate('document.fonts.ready.then(() => true)')
    await sleep(400)
    const hintText = `document.getElementById('demo-hint').textContent`
    // Tab to the skip link, follow it, Tab to the stage.
    await page.key('Tab')
    const skip = await page.evaluate(FOCUS)
    const unfocused = await page.evaluate(hintText)
    await page.key('Enter')
    await sleep(200)
    await page.key('Tab')
    const stage = await page.evaluate(FOCUS)
    const onStage = await page.evaluate(`document.activeElement.classList.contains('half-baked__canvas') && document.activeElement.getAttribute('role') === 'slider'`)
    check(`${tag}: Tab shows "Skip to the cake" with a focus ring; Enter, then Tab reaches the stage with a ring`, skip.text === 'Skip to the cake' && skip.ring && skip.inView && onStage && stage.ring && stage.inView, `first stop "${skip.text}" (ring ${skip.ring}), then the stage (ring ${stage.ring})`)
    const focused = await page.evaluate(hintText)
    if (!reduced) check('keyboard: the keyboard instruction shows only while the stage has keyboard focus', unfocused === INSTRUCTION.mouse && focused === INSTRUCTION.keyboard, `before "${unfocused}", on the stage "${focused}"`)
    const before = +(await page.evaluate(`document.getElementById('demo-stage').dataset.cut`))
    for (let i = 0; i < 4; i++) await page.key('ArrowRight')
    await page.key('ArrowLeft')
    await page.key('ArrowRight', { shift: true })
    const after = +(await page.evaluate(`document.getElementById('demo-stage').dataset.cut`))
    if (!reduced) check('keyboard: arrow keys move the cut one column, Shift+arrow five', after === before + 8, `${before} -> ${after}`)
    await page.evaluate(RECORD)
    await page.key('Enter')
    const announced = await page.evaluate(`document.getElementById('demo-status').textContent`)
    if (!reduced) check('keyboard: screen readers get the whole result in one sentence when the cut is made', /^You cut [^.]+\.\s/.test(announced) && (await page.evaluate(`document.getElementById('demo-stage').dataset.state`)) === 'reveal', `"${announced}"`)
    await page.waitFor(`document.getElementById('demo-stage').dataset.state === 'done'`, 8000)
    await page.waitFor(`window.__timeline.length && window.__timeline[window.__timeline.length - 1][1] === 'done'`, 3000)
    const timeline = await page.evaluate('window.__timeline')
    const r = await page.evaluate(resultInfo)
    const button = await page.evaluate(FOCUS)
    const onScreen = inView(r.box.split, r) && inView(r.box.reaction, r) && inView(r.box.button, r) && r.scrollY === 0
    check(`${tag}: Enter cuts; the split, the scale and the reaction agree and are on screen; focus moves to "One more cake" with a ring`, agrees(r) && onScreen && r.active === 'new-cake' && button.ring, `"${r.split}" tilt ${r.tilt}, "${r.reaction}", active ${r.active} (ring ${button.ring})`)
    if (reduced) {
      const firstReveal = timeline.findIndex((e) => e[1] !== 'aim')
      const shown = timeline.findIndex((e) => e[3])
      check('keyboard, reduced motion: the final tilt and the result appear at once', shown >= 0 && shown - firstReveal <= 1 && +timeline[shown][2] === +r.tilt, `result ${shown - firstReveal} frame(s) after the cut`)
    }
    await page.key('Enter')
    await sleep(200)
    const again = await page.evaluate(`({ state: document.getElementById('demo-stage').dataset.state, seed: document.getElementById('demo-stage').dataset.seed, onStage: document.activeElement.classList.contains('half-baked__canvas'), resultHidden: document.getElementById('demo-outcome').hidden })`)
    const ring = await page.evaluate(FOCUS)
    check(`${tag}: Enter on "One more cake" gives a new cake and returns focus to the stage`, again.state === 'aim' && again.seed !== '4242' && again.onStage && again.resultHidden && ring.ring, JSON.stringify({ ...again, ring: ring.ring }))
  })
}

/* ---------- Mode cards: the shipped data, then a fixture with a destination ---------- */
const { renderModes } = await import('../src/site/content/render.ts')
const { MODES } = await import('../src/site/content/modes.ts')
const { MODES_FIXTURE } = await import('../src/site/content/fixtures.ts')
const MODE_INFO = `[...document.querySelectorAll('.modes .mode')].map((c) => ({
  name: c.querySelector('.mode__name').textContent,
  status: c.querySelector('.mode__status')?.textContent ?? null,
  links: [...c.querySelectorAll('a, button')].map((a) => ({ text: a.textContent, href: a.getAttribute('href') })),
}))`
await withPage({ width: 1366, height: 768 }, async (page) => {
  await page.goto(`${base}/`)
  await page.evaluate('document.fonts.ready.then(() => true)')
  const shipped = await page.evaluate(MODE_INFO)
  check(
    'modes: Solo, Party and Stream ship as "Coming", with no link or button',
    shipped.map((m) => m.name).join() === MODES.map((m) => m.name).join() && shipped.every((m) => m.status === 'Coming' && m.links.length === 0),
    shipped.map((m) => `${m.name}: ${m.status ?? m.links.map((l) => l.text)}`).join(', '),
  )
  // The fixture, rendered by the same function the build uses, in the real page and stylesheet.
  await page.evaluate(`(() => { document.querySelector('.modes').outerHTML = ${JSON.stringify(renderModes(MODES_FIXTURE))}; document.getElementById('modes-title').scrollIntoView(); return true })()`)
  const fixture = await page.evaluate(MODE_INFO)
  const open = fixture.find((m) => m.name === 'Party')
  const closed = fixture.filter((m) => m.name !== 'Party')
  check(
    'modes (fixture): a destination becomes a real "Play Party" link, the others stay "Coming" with no empty link',
    open.status === null && open.links.length === 1 && open.links[0].text === 'Play Party' && open.links[0].href === '/party/' && closed.every((m) => m.status === 'Coming' && m.links.length === 0),
    fixture.map((m) => `${m.name}: ${m.status ?? m.links.map((l) => `${l.text} -> ${l.href}`)}`).join(', '),
  )
  // Keyboard: from the section heading, Tab lands on the link, with a visible focus ring.
  await page.evaluate(`(() => { const h = document.getElementById('modes-title'); h.tabIndex = -1; h.focus(); return true })()`)
  await page.key('Tab')
  const focus = await page.evaluate(`(() => { const a = document.activeElement; const s = getComputedStyle(a); return { text: a.textContent, tag: a.tagName, visible: a.matches(':focus-visible'), outline: s.outlineStyle + ' ' + s.outlineWidth } })()`)
  await sleep(100)
  const rect = await page.evaluate(`(() => { const b = document.querySelector('.modes').getBoundingClientRect(); return { x: b.x + scrollX - 8, y: b.y + scrollY - 8, width: b.width + 16, height: b.height + 16 } })()`)
  await page.screenshot(path.join(outDir, 'modes-fixture-focus.png'), rect)
  check('modes (fixture): Tab reaches "Play Party" with a visible focus ring', focus.tag === 'A' && focus.text === 'Play Party' && focus.visible && /solid/.test(focus.outline) && parseFloat(focus.outline.split(' ')[1]) >= 2, `${focus.tag} "${focus.text}", outline ${focus.outline}`)
})

/* ---------- Game list: every entry, and "Playable here" back to the cake ---------- */
const { GAMES, GAME_STATUS_LABELS } = await import('../src/site/content/games.ts')
const GAME_INFO = `[...document.querySelectorAll('.games .game')].map((g) => {
  const c = g.querySelector('.game__icon canvas')
  const link = g.querySelector('.game__status a')
  return {
    name: g.querySelector('.game__name').textContent,
    line: g.querySelector('.game__line').textContent,
    status: g.querySelector('.game__status').textContent,
    href: link ? link.getAttribute('href') : null,
    controls: g.querySelectorAll('a, button').length,
    icon: c ? { w: c.getBoundingClientRect().width, opaque: [...c.getContext('2d').getImageData(0, 0, c.width, c.height).data].filter((v, i) => i % 4 === 3 && v === 255).length } : null,
  }
})`
for (const size of [
  { w: 360, h: 800, touch: true },
  { w: 1366, h: 768, touch: false },
]) {
  await withPage({ width: size.w, height: size.h, dpr: size.touch ? 2 : 1, mobile: size.touch }, async (page) => {
    await page.goto(`${base}/?cake=4242`)
    await page.evaluate('document.fonts.ready.then(() => true)')
    await sleep(400)
    const games = await page.evaluate(GAME_INFO)
    const expected = GAMES.map((g) => `${g.name}|${g.line}|${GAME_STATUS_LABELS[g.status]}`)
    const listed = games.map((g) => `${g.name}|${g.line}|${g.status}`)
    const iconsOk = games.every((g) => g.icon && g.icon.w >= 32 && g.icon.opaque > 0)
    const linksOk = games.every((g, i) => (GAMES[i].status === 'playable' ? g.href === '#demo' && g.controls === 1 : g.controls === 0))
    check(`${size.w}x${size.h}: the six games, with their lines, statuses and icons`, listed.join() === expected.join() && iconsOk && linksOk, games.map((g) => `${g.name}: ${g.status}${g.href ? ` -> ${g.href}` : ''}, icon ${g.icon ? `${Math.round(g.icon.w)} px` : 'missing'}`).join('; '))
    // Follow "Playable here" from far down the page: the cake comes back into view.
    await page.evaluate(`document.querySelector('.game__play').scrollIntoView({ block: 'center' })`)
    await sleep(200)
    if (size.touch) {
      const at = await page.evaluate(`(() => { const b = document.querySelector('.game__play').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } })()`)
      await page.touch('touchStart', at.x, at.y)
      await page.touch('touchEnd', at.x, at.y)
    } else {
      await page.evaluate(`document.querySelector('.game__play').focus()`)
      await page.key('Enter')
    }
    await sleep(500)
    const view = await page.evaluate(`(() => { const s = document.querySelector('#demo-stage canvas').getBoundingClientRect(); const h = document.getElementById('demo-title').getBoundingClientRect(); return { hash: location.hash, stageTop: s.top, stageBottom: s.bottom, titleTop: h.top, vh: innerHeight } })()`)
    const cakeInView = view.stageTop >= -1 && view.stageTop < view.vh / 2
    check(`${size.w}x${size.h}: "Playable here" ${size.touch ? '(tap)' : '(keyboard)'} brings the cake back into view`, view.hash === '#demo' && cakeInView && (!size.touch || view.titleTop >= -1), `hash ${view.hash}, stage top ${Math.round(view.stageTop)}, heading top ${Math.round(view.titleTop)}`)
  })
}

/* ---------- Link preview: the cover, only in the metadata ---------- */
const { COVER } = await import('../src/site/social.ts')
await withPage({ width: 1280, height: 900 }, async (page) => {
  await page.goto(`${base}/`)
  const meta = await page.evaluate(`(() => {
    const m = (p) => document.querySelector('meta[property="' + p + '"]')?.content ?? null
    return { image: m('og:image'), w: m('og:image:width'), h: m('og:image:height'), alt: m('og:image:alt'), type: m('og:image:type'), title: m('og:title'), onPage: [...document.querySelectorAll('img, picture, [style], canvas')].some((e) => /cover/.test(e.outerHTML)) }
  })()`)
  const path = meta.image ? new URL(meta.image).pathname : null
  const res = path ? await fetch(`${base}${path}`) : null
  const bytes = res && res.ok ? Buffer.from(await res.arrayBuffer()) : null
  const img = bytes ? PNG.sync.read(bytes) : null
  const committed = fs.readFileSync(COVER.derived)
  check(
    'link preview: og:image is the committed cover, 1200 x 630 as declared, with an alt text, and not shown on the page',
    path === `/${COVER.fileName}` && res.headers.get('content-type') === 'image/png' && img.width === 1200 && img.height === 630 && meta.w === '1200' && meta.h === '630' && meta.alt && meta.alt.length > 20 && bytes.equals(committed) && !meta.onPage,
    `${meta.image} -> ${res?.status} ${res?.headers.get('content-type')}, ${img?.width}x${img?.height}, declared ${meta.w}x${meta.h}, same bytes as ${COVER.derived}: ${bytes?.equals(committed)}`,
  )
  check('link preview: the title says the cake is playable now', /cut the cake in half/i.test(meta.title) && /playable now/i.test(meta.title), meta.title)
})

/* ---------- 4. Host loses ---------- */
const sceneCounts = (id) => `(() => {
  const c = document.querySelector('#host-loses canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  const s = +c.dataset.scale
  const counts = {}
  for (let y = 0; y < c.height; y += s) for (let x = 0; x < c.width; x += s) { const i = (y * c.width + x) * 4; const h = '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join(''); counts[h] = (counts[h] || 0) + 1 }
  return counts
})()`
const paletteSrcColor = (id, role) => SOURCE[id].colors[role]
for (const reduced of [false, true]) {
  await withPage({ width: 1100, height: 900, reducedMotion: reduced }, async (page) => {
    await page.goto(`${base}/styleguide/`)
    await page.evaluate('document.fonts.ready.then(() => true)')
    await page.evaluate(`document.getElementById('host-loses').scrollIntoView({ block: 'center' })`)
    await sleep(300)
    const rect = await page.evaluate(`(() => { const b = document.querySelector('#host-loses canvas').getBoundingClientRect(); return { x: b.x + scrollX, y: b.y + scrollY, width: b.width, height: b.height } })()`)
    const paper = paletteSrcColor('chalkboard', 'paper')
    const danger = paletteSrcColor('chalkboard', 'danger')
    if (reduced) {
      const counts = await page.evaluate(sceneCounts())
      await page.screenshot(path.join(outDir, 'host-loses-reduced.png'), rect)
      check('host loses (reduced motion): end state at once, cap and stamp shown', (counts[paper] ?? 0) > 50 && (counts[danger] ?? 0) > 200, `paper px ${counts[paper] ?? 0}, danger px ${counts[danger] ?? 0}`)
    } else {
      await page.evaluate(`document.getElementById('loses-replay').click()`)
      await sleep(150)
      const frozen = await page.evaluate(sceneCounts())
      await page.screenshot(path.join(outDir, 'host-loses-1-freeze.png'), rect)
      await sleep(550)
      await page.screenshot(path.join(outDir, 'host-loses-2-drop.png'), rect)
      await page.waitFor(`document.getElementById('host-loses').dataset.playing === 'false'`, 6000)
      const end = await page.evaluate(sceneCounts())
      await page.screenshot(path.join(outDir, 'host-loses-3-end.png'), rect)
      // Viewers use paper and danger too, so compare the frozen start with the end: the cap adds
      // paper pixels, the stamp adds a large block of danger.
      const capAdded = (end[paper] ?? 0) - (frozen[paper] ?? 0)
      const stampAdded = (end[danger] ?? 0) - (frozen[danger] ?? 0)
      check('host loses (normal): freezes without cap and stamp, then both land', capAdded > 150 && stampAdded > 1500, `paper +${capAdded} px (cap), danger +${stampAdded} px (stamp)`)
      check('host loses: labelled "Host loses", no score', await page.evaluate(`(() => { const l = document.querySelector('#host-loses canvas').getAttribute('aria-label'); return l.startsWith('Host loses') && !/\\d-\\d|Chat \\d/.test(l) })()`))
    }
  })
}

/* ---------- 5. Capture view ---------- */
await withPage({ width: 1400, height: 900, dpr: 1 }, async (page) => {
  await page.goto(`${base}/styleguide/capture/`)
  await page.evaluate('document.fonts.ready.then(() => true)')
  await sleep(500)
  const c = await page.evaluate(`(() => { const c = document.querySelector('#capture-stage canvas'); const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, bw: c.width, bh: c.height, exact: c.dataset.exact } })()`)
  check('capture view: exactly 1280 x 720 at 4x, pixel-exact', c.w === 1280 && c.h === 720 && c.bw === 1280 && c.bh === 720 && c.exact === 'true' && c.x === 0 && c.y === 0, JSON.stringify(c))
  const file = path.join(outDir, 'capture-1280x720.png')
  await page.screenshot(file, { x: 0, y: 0, width: 1280, height: 720 })
  const r = offPaletteInPng(file, PALETTES[PALETTE_IDS[0]])
  check('capture view: every pixel of the 1280 x 720 picture is a palette color', r.off === 0, `${r.total} px, ${r.off} off`)
})

/* ---------- 6. Narrow screens ---------- */
for (const route of ['/', '/styleguide/', '/styleguide/capture/']) {
  await withPage({ width: 320, height: 640, dpr: 2, mobile: true }, async (page) => {
    await page.goto(`${base}${route}`)
    await page.evaluate('document.fonts.ready.then(() => true)')
    await sleep(500)
    const sw = await page.evaluate('document.documentElement.scrollWidth')
    if (route === '/styleguide/capture/') {
      check(`320 px: ${route} scrolls horizontally only inside the fixed 1280 px capture (expected)`, sw >= 1280, `scrollWidth ${sw}`)
      return
    }
    check(`320 px: ${route} has no horizontal page overflow`, sw <= 320, `scrollWidth ${sw}`)
    if (route === '/styleguide/') {
      const host = await page.evaluate(`(() => { const c = document.querySelector('#stream-host canvas'); return { w: c.getBoundingClientRect().width, scale: c.dataset.scale } })()`)
      check('320 px: host scene shown at 1x or more (never downscaled)', host.w >= 320, `${host.w} CSS px wide, ${host.scale} device px per pixel`)
    }
  })
}

fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify({ base, when: new Date().toISOString(), results }, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed. Screenshots in ${outDir}`)
process.exit(failed.length ? 1 : 0)
