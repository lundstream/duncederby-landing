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
 * 2. Palettes: every canvas pixel is a color of the page's palette, and a screenshot with all text
 *    made transparent and the poster's painting hidden (the one painted exception) contains only
 *    that palette's colors. The landing page is fixed to Chalkboard.
 * 3. The first screen, measured after the fonts and the poster have loaded: at 360 x 800 (touch)
 *    the headline, the whole cake, the knife and the touch instruction are visible before any
 *    scrolling, and a cold load fetches only the phone poster file; at 1366 x 768 and 1920 x 1080
 *    the poster is at most 45 % of the screen's height and the cake and the instruction are on
 *    the first screen.
 * 4. The duel on fixed cakes: a visitor win (the cap on the Host), a Host win ("The cap is
 *    yours.", no cap on any figure), mirrored cuts that tie, identical cuts drawn as one line,
 *    equal shown splits with different winners and the explanation line; the panel's figures
 *    against splits computed here; the Host's cut the same before and after the cut and under
 *    mouse, touch and keyboard; the drawn cake has the scored pixels in every column.
 * 5. The tally after a win, a loss and a dead heat (one visit); "One more cake" mid-reveal.
 * 6. Keyboard only at 1366 x 768 (skip link, stage, cut, One more cake; focus rings), normal and
 *    reduced motion (the complete final state at once); touch at 360 x 800.
 * 7. The page: the modes (no "Coming"; a fixture destination), the games, the ask, the board
 *    (margins clear of the content, the ledge at the bottom), text on plates over the painting.
 * 8. Link preview, Host loses, the capture view, no overflow at 320 px.
 * Pictures for review are written to .verify/.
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

// Run with --experimental-strip-types (see package.json): the pure modules come from the source.
const { PALETTES: SOURCE, PALETTE_IDS, resolveColor } = await import('../src/profile/palettes.ts')
const { contrastRatio } = await import('../src/profile/color.ts')
const { generateCake, splitAt } = await import('../src/half-baked/cake.ts')
const { hostCut } = await import('../src/half-baked/host.ts')
const { judgeCut } = await import('../src/half-baked/scoring.ts')
const { judgeDuel, panelSplit, VERDICTS } = await import('../src/half-baked/duel.ts')
const { LINES } = await import('../src/half-baked/lines.ts')
const { CAKE_COLORS } = await import('../src/half-baked/render.ts')
const { hostCap } = await import('../src/profile/sprites/art/cast-poses.ts')
const { renderRgba } = await import('../src/profile/sprites/grid.ts')
const PALETTES = Object.fromEntries(PALETTE_IDS.map((id) => [id, new Set(Object.values(SOURCE[id].colors))]))
const CHALK = SOURCE.chalkboard

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}
const hex = (r, g, b) => `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`
/** '#rrggbb' from a computed 'rgb(r, g, b)'. */
const toHexRgb = (rgb) => hex(...rgb.match(/\d+/g).slice(0, 3).map(Number))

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
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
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
/** Waits for the fonts and the poster's picture, so measurements are final. */
const SETTLED = `(async () => { await document.fonts.ready; const img = document.querySelector('.poster__img'); if (img) { if (!img.complete) await new Promise((r) => img.addEventListener('load', r, { once: true })); await img.decode().catch(() => {}) } await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return true })()`
const open = async (page, url) => {
  await page.goto(url)
  await page.evaluate(SETTLED)
  await sleep(400)
}

/* ---------- 1. Routes ---------- */
for (const route of ['/', '/styleguide/', '/styleguide/capture/']) {
  await withPage({ width: 1280, height: 900 }, async (page) => {
    await open(page, `${base}${route}`)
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
    await withPage({ width: 1400, height: 900, reducedMotion: true }, async (page) => {
      await page.send('Page.setBypassCSP', { enabled: true })
      await open(page, `${base}${route}?palette=${id}`)
      const h = await page.evaluate('document.documentElement.scrollHeight')
      for (let y = 0; y < h; y += 800) await page.evaluate(`scrollTo(0, ${y})`)
      await page.evaluate('scrollTo(0, 0)')
      await sleep(900)
      const probe = await page.evaluate(CANVAS_PROBE)
      const fixed = route === '/' ? 'chalkboard' : null
      const expected = fixed ?? id
      const allowed = PALETTES[expected]
      const label = fixed ? `${route}?palette=${id} (fixed: ${fixed})` : `${route} in ${id}`
      if (fixed) {
        const attr = await page.evaluate('document.documentElement.dataset.palette')
        check(`${label}: stays ${fixed}`, attr === fixed, `data-palette="${attr}"`)
      }
      const off = Object.entries(probe.off).filter(([c]) => !allowed.has(c))
      check(`${label}: canvas pixels use only ${expected}`, off.length === 0, `${probe.canvases} canvases, ${probe.pixels} pixels${off.length ? `, off: ${off.slice(0, 5).map(([c, n]) => `${c} x${n}`).join(', ')}` : ''}`)
      // Authored UI colors: hide text (its anti-aliasing is not a palette color) and the poster's
      // painting (the one painted exception); everything else must be a palette color.
      const hidden = await page.evaluate(`(async () => {
        const s = document.createElement('style')
        s.textContent = '*,*::before,*::after{color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;caret-color:transparent!important;transition:none!important} .poster__img{visibility:hidden!important}'
        document.head.append(s)
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        return getComputedStyle(document.querySelector('h1, h2')).color
      })()`)
      if (hidden !== 'rgba(0, 0, 0, 0)') throw new Error(`could not hide text for the UI color check (computed color: ${hidden})`)
      await sleep(200)
      const slices = await shotFullPage(page, path.join(outDir, `ui-${id}-${route === '/' ? 'landing' : 'styleguide'}`), 1400)
      let total = 0
      let offPx = 0
      const top = new Map()
      for (const f of slices) {
        const r = offPaletteInPng(f, allowed)
        total += r.total
        offPx += r.off
        for (const [c, n] of r.top) top.set(c, (top.get(c) ?? 0) + n)
      }
      check(`${label}: UI colors (text and painting hidden) use only ${expected}`, offPx === 0, `${total} px checked${offPx ? `, ${offPx} off: ${[...top.entries()].slice(0, 5).map(([c, n]) => `${c} x${n}`).join(', ')}` : ''}`)
    })
  }
}

/* ---------- Helpers for the duel ---------- */
const STAGE = `(() => { const host = document.getElementById('demo-stage'); const c = host.querySelector('canvas'); const r = c.getBoundingClientRect(); return { ...host.dataset, rect: { x: r.x, y: r.y, w: r.width, h: r.height }, scale: c.dataset.scale } })()`
const INSTRUCTION = { touch: 'Drag to aim. Release to cut.', mouse: 'Move to aim. Click to cut.', keyboard: 'Arrow keys to aim. Enter to cut.' }

/** Texts and boxes of the result, in viewport coordinates. */
const RESULT = `(() => {
  const q = (id) => document.getElementById(id)
  const box = (el) => { if (!el || !el.checkVisibility()) return null; const b = el.getBoundingClientRect(); return b.width || b.height ? { top: b.top, bottom: b.bottom, left: b.left, right: b.right } : null }
  const vis = (el) => !!el && el.checkVisibility({ visibilityProperty: true })
  return {
    ...q('demo-stage').dataset,
    status: q('demo-status').textContent,
    panelYou: q('panel-you').textContent, panelHost: q('panel-host').textContent, verdict: q('panel-verdict').textContent,
    panelShown: !q('duel-panel').hidden,
    reaction: q('demo-reaction').textContent, reactionShown: vis(q('demo-reaction')),
    explain: q('demo-explain').textContent, explainShown: vis(q('demo-explain')),
    button: q('new-cake').textContent.trim(), buttonShown: vis(q('new-cake')),
    bubbleShown: !q('host-bubble').hidden, brag: q('host-brag').textContent,
    hint: q('demo-hint').textContent, hintShown: vis(q('demo-hint')),
    tally: q('tally').getAttribute('aria-label'),
    tallyShown: vis(q('tally')),
    collapsed: document.querySelector('.poster').dataset.collapsed === 'true',
    controlsOverflow: q('tally').parentElement.scrollWidth > q('tally').parentElement.clientWidth + 1,
    tallyBox: box(q('tally')),
    howBox: box(q('demo-how')),
    scale: q('demo-stage').querySelector('canvas').dataset.scale,
    active: document.activeElement && (document.activeElement.id || document.activeElement.className),
    scrollY, vw: innerWidth, vh: innerHeight,
    box: { stage: box(q('demo-stage').querySelector('canvas')), h1: box(document.querySelector('h1')), hint: box(q('demo-hint')), panel: box(q('duel-panel')), reaction: box(q('demo-reaction')), button: box(q('new-cake')), poster: box(document.querySelector('.poster__frame')) },
  }
})()`
const inView = (b, r) => !!b && b.top >= -0.5 && b.bottom <= r.vh + 0.5 && b.left >= -0.5 && b.right <= r.vw + 0.5
const overlap = (a, b) => !!a && !!b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5

/** The poster frame's outer edges and the outer edges of the row of mode cards. */
const FRAME_AND_CARDS = `(() => {
  const f = document.querySelector('.poster__frame').getBoundingClientRect()
  const cards = [...document.querySelectorAll('.modes .mode')].map((c) => c.getBoundingClientRect())
  const sc = document.getElementById('duel-scene')
  const s = sc.getBoundingClientRect()
  const pseudo = getComputedStyle(sc, '::before')
  const cv = document.querySelector('#demo-stage canvas').getBoundingClientRect()
  return { frame: { left: Math.round(f.left), right: Math.round(f.right) }, cards: { left: Math.round(Math.min(...cards.map((c) => c.left))), right: Math.round(Math.max(...cards.map((c) => c.right))) },
    band: { left: Math.round(s.left + parseFloat(pseudo.left)), right: Math.round(s.right - parseFloat(pseudo.right)), top: Math.round(s.top + parseFloat(pseudo.top)), bottom: Math.round(s.bottom - parseFloat(pseudo.bottom)), color: pseudo.backgroundColor },
    canvas: { left: Math.round(cv.left), right: Math.round(cv.right), top: Math.round(cv.top), bottom: Math.round(cv.bottom) } }
})()`

/**
 * The stage's band spans the column to the outer edges of the poster's and the cards' rings (the
 * frame's box plus the 2 px ring), as tall as the stage, in the stage's color, with the stage
 * centred in it; on a phone narrower than the stage the stage covers the band.
 */
function bandSpansColumn(a) {
  const ringL = a.frame.left - 2
  const ringR = a.frame.right + 2
  const stage = resolveColor(CHALK, 'stage')
  const color = toHexRgb(a.band.color) === stage
  const tall = Math.abs(a.band.top - a.canvas.top) <= 1 && Math.abs(a.band.bottom - a.canvas.bottom) <= 1
  if (a.canvas.right - a.canvas.left > a.band.right - a.band.left) return { ok: color && tall && a.canvas.left <= a.band.left && a.canvas.right >= a.band.right, detail: `stage ${a.canvas.left}-${a.canvas.right} covers the band ${a.band.left}-${a.band.right}` }
  // Centred in the band; on a phone, where the stage runs edge to edge and is centred on the
  // screen, the column's centre is 2 px left of the screen's (the cards' shadow is on the right).
  const off = (a.canvas.left + a.canvas.right) / 2 - (a.band.left + a.band.right) / 2
  const centred = Math.abs(off) <= (a.phone ? 2 : 1)
  return { ok: color && tall && Math.abs(a.band.left - ringL) <= 1 && Math.abs(a.band.right - ringR) <= 1 && centred, detail: `band ${a.band.left}-${a.band.right}, the rings ${ringL}-${ringR}, stage ${a.canvas.left}-${a.canvas.right}, ${off} px off the band's centre` }
}

/** The bubble, the stage and where the tail's tip points, in viewport coordinates. */
const BUBBLE = `(() => {
  const host = document.getElementById('demo-stage'); const c = host.querySelector('canvas'); const b = document.getElementById('host-bubble')
  const r = (el) => { const x = el.getBoundingClientRect(); return { left: x.left, right: x.right, top: x.top, bottom: x.bottom } }
  const s = getComputedStyle(b)
  return { ...host.dataset, canvas: r(c), bubble: r(b), side: b.dataset.side, tail: parseFloat(b.style.getPropertyValue('--tail')), tp: parseFloat(b.style.getPropertyValue('--tp')), pointer: s.pointerEvents, shown: !b.hidden, brag: document.getElementById('host-brag').textContent, tallyShown: document.getElementById('tally').checkVisibility() }
})()`

/**
 * The bubble belongs to the Host: inside the stage, clear of the cake, the aiming line and the
 * knife (the cake's columns, from the knife's tip to the plate's bottom), taking no pointer, and
 * the tip of its six-pixel tail on the Host (within two stage pixels of the layout's anchor on him).
 */
function bubbleBelongs(b) {
  const k = (b.canvas.right - b.canvas.left) / +b.stageWidth
  const vx = (x) => b.canvas.left + x * k
  const vy = (y) => b.canvas.top + y * k
  const inside = b.bubble.left >= b.canvas.left - 0.5 && b.bubble.right <= b.canvas.right + 0.5 && b.bubble.top >= b.canvas.top - 0.5 && b.bubble.bottom <= b.canvas.bottom + 0.5
  const play = { left: vx(+b.originX - 4), right: vx(+b.originX + +b.cakeWidth + 4), top: vy(+b.aimTop - 19), bottom: vy(+b.aimBottom) }
  const clear = !overlap(b.bubble, play)
  const tip = b.side === 'above' ? { x: b.bubble.left + b.tail, y: b.bubble.bottom + 6 * b.tp } : { x: b.bubble.left - 6 * b.tp, y: b.bubble.top + b.tail }
  const anchor = b.layout === 'wide' ? { x: vx(15), y: vy(59) } : { x: vx(23), y: vy(27) }
  const reach = Math.hypot(tip.x - anchor.x, tip.y - anchor.y) / k
  return { ok: b.shown && inside && clear && b.pointer === 'none' && reach <= 2.5, detail: `${b.layout}, inside the stage ${inside}, clear of cake, line and knife ${clear}, pointer-events ${b.pointer}, tail tip ${reach.toFixed(1)} stage px from the anchor on the Host` }
}
const rowsOnScreen = (r, top, bottom) => {
  const k = r.box.stage ? (r.box.stage.bottom - r.box.stage.top) / +r.stageHeight : 1
  return { ...r.box.stage, top: r.box.stage.top + top * k, bottom: r.box.stage.top + bottom * k }
}
const fmt = (b) => (b ? `${Math.round(b.top)}-${Math.round(b.bottom)}` : 'hidden')

/** Cuts at a cake column by touch (a short drag that ends on it), a mouse click, or the keyboard. */
async function cutAt(page, input, col) {
  const s = await page.evaluate(STAGE)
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
  } else if (input === 'mouse') {
    await page.mouse('mouseMoved', x, y)
    await sleep(50)
    await page.mouse('mousePressed', x, y, 'left')
    await page.mouse('mouseReleased', x, y, 'left')
  } else {
    await page.evaluate(`document.querySelector('#demo-stage canvas').focus()`)
    await page.key('Home')
    for (let i = 0; i < col; i++) await page.key('ArrowRight')
    await page.key('Enter')
  }
}

const done = (page, ms = 9000) => page.waitFor(`document.getElementById('demo-stage').dataset.state === 'done'`, ms)

/** Waits until the page has stopped moving (the result coming into view after the verdict). */
async function settle(page) {
  let last = null
  for (let i = 0; i < 30; i++) {
    await sleep(120)
    const y = await page.evaluate('scrollY')
    if (y === last) return y
    last = y
  }
  return last
}

/**
 * Logs every frame in the page: the scroll, whether the poster is collapsed, and where the logo
 * plate and the stage stand on screen. Read it back with FRAME_LOG.
 */
const START_FRAME_LOG = `(() => { window.__frames = []; const tick = () => { window.__frames.push({ y: scrollY, c: document.querySelector('.poster').dataset.collapsed === 'true', plate: document.querySelector('.poster__label').getBoundingClientRect().top, stage: document.getElementById('demo-stage').getBoundingClientRect().top, panel: !document.getElementById('duel-panel').hidden }); if (window.__frames.length < 600) requestAnimationFrame(tick) }; requestAnimationFrame(tick); return true })()`
const FRAME_LOG = 'window.__frames'

/** What the duel on a cake and column must show, computed here from the same pure functions. */
function expectedDuel(seed, col) {
  const cake = generateCake(seed)
  const h = hostCut(cake)
  const c = splitAt(cake, col)
  const d = judgeDuel(judgeCut(c.left, c.right), h.result)
  return { cake, host: h, duel: d }
}

/** The panel, the verdict, the explanation, the status and the reaction all agree with the duel. */
function duelAgrees(r, e) {
  const d = e.duel
  const pool = d.you.exact ? LINES.perfect : LINES[d.you.band]
  return (
    +r.left === d.you.left &&
    +r.right === d.you.right &&
    +r.hostCut === e.host.cut &&
    +r.hostLeft === d.host.left &&
    r.panelYou === panelSplit(d.you) &&
    r.panelHost === panelSplit(d.host) &&
    r.verdict === d.verdict &&
    r.winner === (d.winner ?? 'tie') &&
    r.explain === (d.explanation ?? '') &&
    pool.includes(r.reaction) &&
    r.status.includes(`The Host cut `) &&
    r.status.endsWith(r.reaction)
  )
}

/** The stage sampled once per virtual pixel: a hex color per pixel. */
const STAGE_PIXELS = `(() => {
  const c = document.querySelector('#demo-stage canvas'); const s = +c.dataset.scale
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  const w = c.width / s; const h = c.height / s; const px = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y * s + (s >> 1)) * c.width + x * s + (s >> 1)) * 4; px.push('#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')) }
  return { w, h, px }
})()`

/** Pixels of the cap's band (danger) where the cap rests on the Host. */
function capPixelsOnHost(stagePx, r) {
  const danger = resolveColor(CHALK, 'danger')
  const capX = +r.hostX + 5
  const capY = +r.capRestY
  let hits = 0
  let want = 0
  const rgba = renderRgba(hostCap, CHALK)
  for (let y = 0; y < hostCap.height; y++) {
    for (let x = 0; x < hostCap.width; x++) {
      const i = (y * hostCap.width + x) * 4
      if (!rgba[i + 3] || hex(rgba[i], rgba[i + 1], rgba[i + 2]) !== danger) continue
      want++
      const sx = capX + x
      const sy = capY + y
      if (sy >= 0 && stagePx.px[sy * stagePx.w + sx] === danger) hits++
    }
  }
  return { hits, want }
}

/** Whether anything but the stage color is drawn in the cap's room above the Host's head. */
function capRoomEmpty(stagePx, r) {
  const stage = resolveColor(CHALK, 'surface')
  const x0 = +r.hostX + 5
  let other = 0
  for (let y = Math.max(0, +r.capRestY); y < +r.hostY; y++) for (let x = x0; x < x0 + hostCap.width; x++) if (stagePx.px[y * stagePx.w + x] !== stage) other++
  return other === 0
}

/* ---------- 3. The first screen ---------- */
await withPage({ width: 360, height: 800, dpr: 2, mobile: true }, async (page) => {
  await open(page, `${base}/?cake=4242`)
  const r = await page.evaluate(RESULT)
  const cake = rowsOnScreen(r, +r.originY, +r.originY + +r.cakeHeight)
  const aim = rowsOnScreen(r, +r.aimTop, +r.aimBottom)
  const firstScreen = r.scrollY === 0 && inView(r.box.h1, r) && inView(cake, r) && inView(aim, r) && inView(r.box.hint, r) && r.hint === INSTRUCTION.touch && inView(r.box.poster, r)
  check('360x800 (touch, after fonts and poster): poster, headline, whole cake, knife and touch instruction before any scrolling', firstScreen, `poster ${fmt(r.box.poster)}, h1 ${fmt(r.box.h1)}, cake ${fmt(cake)}, knife to plate ${fmt(aim)}, "${r.hint}" ${fmt(r.box.hint)}, viewport ${r.vh}`)
  const posters = page.requests.filter((u) => /\/assets\/poster-/.test(u))
  check('360x800: a cold load fetches only the phone poster file', posters.length === 1 && /poster-phone-\d+-[^/]*\.avif$/.test(posters[0]), posters.map((u) => u.split('/').pop()).join(', '))
  const sizes = await page.evaluate(`performance.getEntriesByType('resource').filter((e) => /\\/assets\\//.test(e.name) || /\\.(png|ico)$/.test(e.name)).map((e) => ({ name: e.name.split('/').pop(), bytes: e.encodedBodySize || e.transferSize }))`)
  const nav = await page.evaluate(`(() => { const n = performance.getEntriesByType('navigation')[0]; return n.encodedBodySize || n.transferSize })()`)
  const total = nav + sizes.reduce((a, s) => a + s.bytes, 0)
  fs.writeFileSync(path.join(outDir, 'cold-phone-load.json'), JSON.stringify({ html: nav, files: sizes, total }, null, 2))
  check('360x800: what a cold load fetches, and its weight (recorded)', total > 0, `${sizes.length + 1} files, ${Math.round(total / 1024)} KB: index.html ${Math.round(nav / 1024)} KB, ${sizes.map((s) => `${s.name} ${Math.round(s.bytes / 1024)} KB`).join(', ')}`)
  await page.screenshot(path.join(outDir, 'landing-360-top.png'))
  check('360x800: the first cake opens with "Mine\'s dead center."; no tally yet; only the visitor\'s line is drawn', r.bubbleShown && r.brag === "Mine's dead center." && !r.tallyShown && r.layout === 'tall' && r.fingerDown === 'false' && r.capY === '' && r.compare === undefined, `layout ${r.layout}, brag "${r.brag}", tally shown ${r.tallyShown}`)
  const bub = bubbleBelongs(await page.evaluate(BUBBLE))
  check('360x800: the bubble belongs to the Host: in the stage, its tail on him, clear of the cake, the line and the knife, no pointer', bub.ok, bub.detail)
  const align = await page.evaluate(FRAME_AND_CARDS)
  check('360x800: the poster frame lines up with the mode cards', Math.abs(align.frame.left - align.cards.left) <= 1 && Math.abs(align.frame.right - align.cards.right) <= 1, JSON.stringify(align))
  const band = bandSpansColumn({ ...align, phone: true })
  check('360x800: the stage is wider than the column, so it covers its band and runs edge to edge', band.ok, band.detail)
})

/* A phone wider than the stage (412 px): the stage's band takes the column, the stage centred in it. */
await withPage({ width: 412, height: 915, dpr: 2, mobile: true }, async (page) => {
  await open(page, `${base}/?cake=4242`)
  const align = await page.evaluate(FRAME_AND_CARDS)
  const band = bandSpansColumn({ ...align, phone: true })
  check('412x915: the stage\'s band spans the column to the cards\' outer edges, the stage centred in it', band.ok && Math.abs(align.frame.left - align.cards.left) <= 1, band.detail)
})

for (const size of [
  { w: 1366, h: 768 },
  { w: 1920, h: 1080 },
]) {
  await withPage({ width: size.w, height: size.h }, async (page) => {
    await open(page, `${base}/?cake=4242`)
    const r = await page.evaluate(RESULT)
    const cake = rowsOnScreen(r, +r.originY, +r.originY + +r.cakeHeight)
    const aim = rowsOnScreen(r, +r.aimTop, +r.aimBottom)
    const share = r.box.poster ? (r.box.poster.bottom - r.box.poster.top) / r.vh : 1
    check(`${size.w}x${size.h} (after fonts and poster): the headline, the whole cake, the knife and its instruction before any scrolling; the poster under 45 %`, r.scrollY === 0 && share <= 0.45 && inView(r.box.h1, r) && inView(cake, r) && inView(aim, r) && inView(r.box.hint, r) && r.hint === INSTRUCTION.mouse, `poster ${Math.round(share * 100)} %, h1 ${fmt(r.box.h1)}, cake ${fmt(cake)}, knife to plate ${fmt(aim)}, "${r.hint}" ${fmt(r.box.hint)}, stage ${r.scale}x (${r.layout})`)
    const align = await page.evaluate(FRAME_AND_CARDS)
    check(`${size.w}x${size.h}: the poster frame lines up with the mode cards, and the wide poster carries the logo, the tagline and the status beside the picture`, Math.abs(align.frame.left - align.cards.left) <= 1 && Math.abs(align.frame.right - align.cards.right) <= 1 && (await page.evaluate(`(() => { const l = document.querySelector('.poster__label').getBoundingClientRect(); const p = document.querySelector('.poster__picture').getBoundingClientRect(); return l.right <= p.left + 1 && Math.abs(l.top - p.top) <= 1 })()`)), JSON.stringify(align))
    const band = bandSpansColumn(align)
    check(`${size.w}x${size.h}: the stage's band spans the column to the poster's and the cards' outer edges; the stage keeps its scale, centred in it`, band.ok, band.detail)
    const bub = bubbleBelongs(await page.evaluate(BUBBLE))
    check(`${size.w}x${size.h}: the first brag is "Mine's dead center."; the bubble belongs to the Host; no tally yet`, r.brag === "Mine's dead center." && bub.ok && !r.tallyShown, bub.detail)
    const posters = page.requests.filter((u) => /\/assets\/poster-/.test(u)).map((u) => u.split('/').pop())
    check(`${size.w}x${size.h}: the desktop poster file, nothing of the phone's`, posters.length === 1 && /poster-wide-\d+-[^/]*\.avif$/.test(posters[0]), posters.join(', '))
    await page.screenshot(path.join(outDir, `landing-${size.w}-top.png`))
    if (size.w === 1920) {
      const height = await page.evaluate('document.documentElement.scrollHeight')
      await page.screenshot(path.join(outDir, 'landing-1920-full-page.png'), { x: 0, y: 0, width: 1920, height })
      check('1920x1080: the stage is 3x and the whole page was captured for review', r.scale === '3', `stage ${r.scale}x, page ${height} px tall`)
    }
  })
}

/* ---------- 4. The duel on fixed cakes ---------- */
const FIXTURES = [
  { name: 'visitor win', seed: 4, col: 46, winner: 'you' },
  { name: 'Host win', seed: 4242, col: 40, winner: 'host' },
  { name: 'mirrored cuts tie', seed: 45, col: 42, winner: 'tie' },
  { name: 'identical cuts', seed: 1, col: 57, winner: 'tie' },
  { name: 'equal shown splits, visitor closer', seed: 1, col: 54, winner: 'you', explain: true },
  { name: 'equal shown splits, Host closer', seed: 2, col: 52, winner: 'host', explain: true },
]
for (const f of FIXTURES) {
  for (const size of [
    { w: 1366, h: 768, input: 'mouse' },
    { w: 360, h: 800, input: 'touch' },
  ]) {
    if (size.w === 360 && !['visitor win', 'Host win'].includes(f.name)) continue
    await withPage({ width: size.w, height: size.h, dpr: size.input === 'touch' ? 2 : 1, mobile: size.input === 'touch' }, async (page) => {
      await open(page, `${base}/?cake=${f.seed}`)
      const label = `${size.w}x${size.h} ${f.name} (cake ${f.seed}, column ${f.col})`
      const e = expectedDuel(f.seed, f.col)
      const before = await page.evaluate(STAGE)
      await cutAt(page, size.input, f.col)
      // The comparison: both cuts on the intact cake, labelled; one line for the same cut.
      await page.waitFor(`document.getElementById('demo-stage').dataset.phase === 'compare' && document.getElementById('demo-stage').dataset.compare`, 3000)
      const cmp = await page.evaluate(STAGE)
      const wantCompare = f.col === e.host.cut ? `YOU + HOST:${f.col}` : `YOU:${f.col} HOST:${e.host.cut}`
      if (size.w === 1366) {
        await page.screenshot(path.join(outDir, `duel-${f.seed}-${f.col}-compare.png`), { x: cmp.rect.x, y: cmp.rect.y, width: cmp.rect.w, height: cmp.rect.h })
        check(`${label}: the comparison shows ${f.col === e.host.cut ? 'one line, "YOU + HOST"' : 'both lines, YOU and HOST'}; the Host lowers his finger`, cmp.compare === wantCompare && cmp.fingerDown === 'true' && cmp.signUp === 'false', `"${cmp.compare}", finger down ${cmp.fingerDown}`)
      }
      await done(page)
      await settle(page)
      const r = await page.evaluate(RESULT)
      const agree = duelAgrees(r, e) && r.winner === f.winner && +before.hostCut === e.host.cut
      check(`${label}: panel, verdict, explanation, status and reaction agree with the splits computed here`, agree, `YOU "${r.panelYou}" HOST "${r.panelHost}", "${r.verdict}", explanation "${r.explain}", winner ${r.winner}`)
      if (f.explain) check(`${label}: the explanation line is shown with the real difference`, r.explainShown && r.explain === e.duel.explanation && r.panelYou !== '' && e.duel.looksEven, `"${r.explain}"`)
      const px = await page.evaluate(STAGE_PIXELS)
      if (f.winner === 'you') {
        const cap = capPixelsOnHost(px, r)
        check(`${label}: the cap is on the Host's head`, r.capY === r.capRestY && cap.hits === cap.want && cap.want > 10 && r.verdict === VERDICTS.you, `cap at row ${r.capY}, ${cap.hits} of ${cap.want} band pixels where they belong`)
      } else {
        check(`${label}: nobody wears the cap`, r.capY === '' && capRoomEmpty(px, r) && r.verdict === (f.winner === 'host' ? VERDICTS.host : VERDICTS.tie), `"${r.verdict}", the cap's room above him empty`)
      }
      const onScreen = inView(r.box.stage, r) && inView(r.box.panel, r) && r.signUp === 'true' && r.panelShown
      check(`${label}: the scale, the Judge's raised sign, the result panel, the reaction and "One more cake" are on screen together, without scrolling by hand`, onScreen && inView(r.box.reaction, r) && inView(r.box.button, r), `panel ${fmt(r.box.panel)}, reaction ${fmt(r.box.reaction)}, button ${fmt(r.box.button)}, scrollY ${r.scrollY}, poster ${r.collapsed ? 'collapsed' : 'whole'}`)
      if (['visitor win', 'Host win'].includes(f.name)) await page.screenshot(path.join(outDir, `duel-${size.w}-${f.winner === 'you' ? 'win' : 'loss'}.png`))
      if (size.w === 1366 && f.name === 'visitor win') {
        // A cut cake close up: the stage at its device pixels.
        await page.screenshot(path.join(outDir, 'cut-cake-close-up.png'), { x: r.box.stage.left, y: r.box.stage.top + r.scrollY, width: r.box.stage.right - r.box.stage.left, height: r.box.stage.bottom - r.box.stage.top })
        // "How it's scored": closed at first, a static picture of both cuts and the counts.
        const sum = await page.evaluate(`(() => { const b = document.querySelector('#demo-how summary').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } })()`)
        const closed = await page.evaluate(`!document.getElementById('demo-how').open`)
        await page.evaluate(`document.querySelector('#demo-how summary').scrollIntoView({ block: 'center' })`)
        await page.evaluate(`document.querySelector('#demo-how summary').click()`)
        await sleep(200)
        const how = await page.evaluate(`(() => ({ open: document.getElementById('demo-how').open, lines: document.getElementById('demo-detail').innerText, picture: document.querySelector('#demo-compare canvas')?.getAttribute('aria-label') ?? null }))()`)
        check(`${label}: "How it's scored" opens to a picture of both cuts and both counts`, closed && how.open && how.picture && how.lines.includes(`Your cut: ${e.duel.you.left} pixels left`) && how.lines.includes(`${e.duel.hostImbalance} apart`), `${how.picture}; ${sum ? 'opened' : ''}`)
      }
      check(`${label}: no requests to other hosts, no errors`, thirdParty(page.requests).length === 0 && page.errors.length === 0, page.errors.join(' | '))
    })
  }
}

/* The Host's cut: the same before and after the cut, under mouse, touch and keyboard. */
{
  const seen = []
  for (const input of ['mouse', 'touch', 'keyboard']) {
    const touch = input === 'touch'
    await withPage({ width: touch ? 360 : 1366, height: touch ? 800 : 768, dpr: touch ? 2 : 1, mobile: touch }, async (page) => {
      await open(page, `${base}/?cake=4242`)
      const before = +(await page.evaluate(`document.getElementById('demo-stage').dataset.hostCut`))
      // Aim around first: moving the knife must not change his cut.
      await cutAt(page, input, input === 'keyboard' ? 20 : 30)
      await done(page)
      const after = await page.evaluate(RESULT)
      seen.push({ input, before, after: +after.hostCut, hostLeft: +after.hostLeft })
    })
  }
  const want = hostCut(generateCake(4242))
  check("the Host's cut for a cake is the same before and after the cut, under mouse, touch and keyboard", seen.every((s) => s.before === want.cut && s.after === want.cut && s.hostLeft === want.result.left), seen.map((s) => `${s.input} ${s.before}->${s.after}`).join(', ') + `, expected ${want.cut} (${want.kind})`)
}

/* The decoration changes no score: the drawn cake has the scored pixels in every column. */
await withPage({ width: 1366, height: 768, dpr: 1 }, async (page) => {
  await open(page, `${base}/?cake=4242`)
  await page.evaluate(`document.querySelector('#demo-stage canvas').focus()`)
  await page.key('Home')
  await sleep(100)
  const s = await page.evaluate(STAGE)
  const px = await page.evaluate(STAGE_PIXELS)
  const cake = generateCake(4242)
  const cakeHex = new Set(CAKE_COLORS.map((n) => resolveColor(CHALK, n)))
  const perColumn = []
  for (let x = 0; x < cake.width; x++) {
    let n = 0
    for (let y = 0; y < cake.height; y++) if (cakeHex.has(px.px[(+s.originY + y) * px.w + +s.originX + x])) n++
    perColumn.push(n)
  }
  const same = perColumn.every((n, x) => n === cake.columns[x])
  check('the drawn cake on the page has exactly the scored pixels in every column (decoration changes no score)', same, `${cake.width} columns, ${perColumn.reduce((a, b) => a + b, 0)} drawn cake pixels, ${cake.area} scored`)
})

/* ---------- 4b. The first outcome of a visit: win, loss, opening tie ---------- */
// For each, on a phone (touch) and at 1366 x 768 (mouse): nothing moves between the cut and the
// verdict (measured as the comparison starts, as the weighing starts and just before the verdict).
// After it, at 1366 nothing moves at all; on the phone the stage, the Judge's panel, the reaction
// and "One more cake" (and the tally after a win or a loss) are on screen without scrolling by
// hand, the poster down to its logo plate. The tally shows only after a win or a loss, never for an
// opening tie, it does not overlap the button or overflow its row, and the panel keeps clear of
// the cast.
const WAIT_PHASE = (p) => `document.getElementById('demo-stage').dataset.phase === '${p}'`
for (const size of [
  { w: 1366, h: 768, input: 'mouse' },
  { w: 360, h: 800, input: 'touch' },
]) {
  for (const f of [
    { name: 'first win', seed: 4, col: 46, winner: 'you' },
    { name: 'first loss', seed: 4242, col: 40, winner: 'host' },
    { name: 'opening tie', seed: 45, col: 42, winner: 'tie' },
  ]) {
    await withPage({ width: size.w, height: size.h, dpr: size.input === 'touch' ? 2 : 1, mobile: size.input === 'touch' }, async (page) => {
      await open(page, `${base}/?cake=${f.seed}`)
      await cutAt(page, size.input, f.col)
      await page.waitFor(WAIT_PHASE('compare'), 3000)
      const snaps = [await page.evaluate(RESULT)]
      await page.waitFor(WAIT_PHASE('weigh'), 4000)
      snaps.push(await page.evaluate(RESULT))
      await sleep(900)
      const late = await page.evaluate(RESULT)
      if (!late.panelShown) snaps.push(late)
      await done(page)
      await settle(page)
      const end = await page.evaluate(RESULT)
      const same = (a, b) => (!a && !b) || (a && b && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5)
      const keys = (r) => [r.box.button, r.box.reaction, r.howBox, r.box.stage, r.box.h1, r.tallyBox]
      const untilVerdict = snaps.every((s) => s.scrollY === snaps[0].scrollY && !s.collapsed && keys(s).every((b, i) => same(b, keys(snaps[0])[i])))
      const tallyOk = f.winner === 'tie' ? !end.tallyShown && end.verdict === 'Dead heat.' : end.tallyShown && end.tally === `Tally for this visit: You ${f.winner === 'you' ? 1 : 0}, Host ${f.winner === 'host' ? 1 : 0}.` && !overlap(end.tallyBox, end.box.button) && !end.controlsOverflow
      const cast = await page.evaluate(`(() => { const d = document.getElementById('demo-stage').dataset; const c = document.querySelector('#demo-stage canvas').getBoundingClientRect(); const k = c.width / +d.stageWidth; const p = document.getElementById('duel-panel').getBoundingClientRect(); return { host: { left: c.left + +d.hostX * k, right: c.left + (+d.hostX + 33) * k, top: c.top + +d.hostY * k, bottom: c.top + (+d.hostY + 48) * k }, panel: { left: p.left, right: p.right, top: p.top, bottom: p.bottom } } })()`)
      const allInView = inView(end.box.stage, end) && inView(end.box.panel, end) && inView(end.box.reaction, end) && inView(end.box.button, end) && (f.winner === 'tie' || inView(end.tallyBox, end))
      const after = size.w === 360 ? end.collapsed && allInView : !end.collapsed && end.scrollY === 0 && keys(end).slice(0, 5).every((b, i) => same(b, keys(snaps[0])[i]))
      check(`${size.w}x${size.h} ${f.name}: nothing moves between the cut and the verdict (${snaps.length} looks)`, untilVerdict, `button ${snaps.map((s) => fmt(s.box.button)).join(', ')}, scroll ${snaps.map((s) => s.scrollY).join(', ')}`)
      check(`${size.w}x${size.h} ${f.name}: ${size.w === 360 ? 'after the verdict the stage, the panel, the reaction, "One more cake"' + (f.winner === 'tie' ? '' : ' and the tally') + ' on screen with no scrolling by hand, the poster down to its plate' : 'nothing moves after the verdict either'}; ${f.winner === 'tie' ? '"Dead heat." and no tally' : 'the tally beside the button, unclipped'}; the panel clear of the Host`, after && tallyOk && !overlap(cast.panel, cast.host) && !end.bubbleShown, `scroll ${end.scrollY}, poster ${end.collapsed ? 'collapsed' : 'whole'}, stage ${fmt(end.box.stage)}, panel ${fmt(end.box.panel)}, reaction ${fmt(end.box.reaction)}, button ${fmt(end.box.button)}, tally ${end.tallyShown ? fmt(end.tallyBox) : 'hidden'} "${end.tally}", "${end.verdict}"`)
      check(`${size.w}x${size.h} ${f.name}: no requests to other hosts, no errors`, thirdParty(page.requests).length === 0 && page.errors.length === 0, page.errors.join(' | '))
    })
  }
}

/* The phone after the cut: one glide, then the swap to the collapsed poster without a jump. */
for (const reduced of [false, true]) {
  await withPage({ width: 360, height: 800, dpr: 2, mobile: true, reducedMotion: reduced }, async (page) => {
    await open(page, `${base}/?cake=4242`)
    await page.evaluate(START_FRAME_LOG)
    await cutAt(page, 'touch', 40)
    await done(page)
    await settle(page)
    await sleep(300)
    const frames = await page.evaluate(FRAME_LOG)
    const swap = frames.findIndex((f) => f.c)
    const before = frames[swap - 1]
    const atSwap = frames[swap]
    const glided = frames.filter((f) => !f.c && f.y > 0)
    const firstShown = frames.findIndex((f) => f.panel)
    const stillUntilShown = frames.slice(0, Math.max(0, firstShown)).every((f) => f.y === 0 && Math.abs(f.stage - frames[0].stage) < 0.5)
    const r = await page.evaluate(RESULT)
    if (!reduced) {
      check('360x800 touch: after the verdict the page glides up (no scrolling before it), then swaps to the poster\'s plate with nothing on screen moving', swap > 0 && stillUntilShown && glided.length >= 2 && Math.abs(before.plate - atSwap.plate) < 1 && Math.abs(before.stage - atSwap.stage) < 1 && r.scrollY === 0, `${glided.length} frames of glide to ${Math.round(before?.y ?? -1)}, then scroll ${Math.round(atSwap?.y ?? -1)}; plate ${Math.round(before?.plate ?? 0)} -> ${Math.round(atSwap?.plate ?? 0)}, stage ${Math.round(before?.stage ?? 0)} -> ${Math.round(atSwap?.stage ?? 0)}`)
    } else {
      check('360x800 touch, reduced motion: the page jumps to the result with no glide; the poster down to its plate; the result readable on screen', swap > 0 && glided.length === 0 && r.collapsed && inView(r.box.panel, r) && inView(r.box.reaction, r) && inView(r.box.button, r) && inView(r.tallyBox, r), `swap at frame ${swap}, ${glided.length} frames of glide, scroll ${r.scrollY}, button ${fmt(r.box.button)}, tally ${fmt(r.tallyBox)}`)
    }
    // A new cake after that: the page stays, the cake and the instruction are in view.
    const btn = await page.evaluate(`(() => { const r = document.getElementById('new-cake').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, inView: r.top >= 0 && r.bottom <= innerHeight } })()`)
    await page.touch('touchStart', btn.x, btn.y)
    await page.touch('touchEnd', btn.x, btn.y)
    await sleep(600)
    const next = await page.evaluate(RESULT)
    const k = (next.box.stage.bottom - next.box.stage.top) / +next.stageHeight
    const aim = { ...next.box.stage, top: next.box.stage.top + (+next.aimTop - 19) * k, bottom: next.box.stage.top + +next.aimBottom * k }
    check(`360x800 touch${reduced ? ', reduced motion' : ''}: "One more cake" is tapped where it stands; the new cake, its knife and the touch instruction are in view and the page does not move`, btn.inView && next.state === 'aim' && next.scrollY === r.scrollY && next.collapsed && inView(aim, next) && inView(next.box.hint, next) && next.hint === INSTRUCTION.touch, `scroll ${r.scrollY} -> ${next.scrollY}, knife to plate ${fmt(aim)}, hint ${fmt(next.box.hint)}`)
  })
}

/* ---------- Captures for review, at their stated viewport sizes (device pixel ratio 1) ---------- */
// The phone captures are 360 x 800 pictures with touch emulation, taken exactly as the page leaves
// them after the verdict: nobody scrolls by hand.
await withPage({ width: 360, height: 800, dpr: 1, mobile: true }, async (page) => {
  await open(page, `${base}/?cake=4242`)
  await page.screenshot(path.join(outDir, 'landing-360-top.png'))
  await cutAt(page, 'touch', 40)
  await done(page)
  await settle(page)
  const r = await page.evaluate(RESULT)
  await page.screenshot(path.join(outDir, 'landing-360-result.png'))
  check('capture: landing-360-result.png, the visitor losing on a phone, as the page leaves it: the stage, the Judge\'s outcome, the reaction, "One more cake" and the tally in one view', r.winner === 'host' && r.verdict === VERDICTS.host && r.collapsed && inView(r.box.stage, r) && inView(r.box.panel, r) && inView(r.box.reaction, r) && inView(r.box.button, r) && inView(r.tallyBox, r), `scroll ${r.scrollY} (set by the page), stage ${fmt(r.box.stage)}, panel ${fmt(r.box.panel)}, button ${fmt(r.box.button)}, tally ${fmt(r.tallyBox)}`)
})
await withPage({ width: 360, height: 800, dpr: 1, mobile: true }, async (page) => {
  await open(page, `${base}/?cake=4`)
  await cutAt(page, 'touch', 46)
  await done(page)
  await settle(page)
  const r = await page.evaluate(RESULT)
  await page.screenshot(path.join(outDir, 'landing-360-win.png'))
  check('capture: landing-360-win.png, the visitor winning on a phone, as the page leaves it: the Host in the cap, the panel, the reaction, "One more cake" and the tally in one view', r.winner === 'you' && r.verdict === VERDICTS.you && r.capY === r.capRestY && r.collapsed && inView(r.box.stage, r) && inView(r.box.panel, r) && inView(r.box.reaction, r) && inView(r.box.button, r) && inView(r.tallyBox, r), `scroll ${r.scrollY} (set by the page), stage ${fmt(r.box.stage)}, panel ${fmt(r.box.panel)}, button ${fmt(r.box.button)}, tally ${fmt(r.tallyBox)}`)
})
await withPage({ width: 1366, height: 768, dpr: 1 }, async (page) => {
  await open(page, `${base}/?cake=4`)
  await cutAt(page, 'mouse', 46)
  await done(page)
  await settle(page)
  const r = await page.evaluate(RESULT)
  await page.screenshot(path.join(outDir, 'landing-1366-result.png'))
  check('capture: landing-1366-result.png, the Host losing and wearing the cap, the panel, the reaction, "One more cake" and the tally on the first screen', r.winner === 'you' && r.capY === r.capRestY && inView(r.box.panel, r) && inView(r.box.reaction, r) && inView(r.box.button, r) && inView(r.tallyBox, r) && r.scrollY === 0 && !r.collapsed, `panel ${fmt(r.box.panel)}, button ${fmt(r.box.button)}, tally ${fmt(r.tallyBox)}`)
})

/* ---------- 5. The tally, and "One more cake" during a reveal ---------- */
await withPage({ width: 1366, height: 768, reducedMotion: true }, async (page) => {
  await open(page, `${base}/?cake=4,4242,45`)
  const tally = []
  for (const [col, want] of [
    [46, 'you'],
    [40, 'host'],
    [42, 'tie'],
  ]) {
    await cutAt(page, 'keyboard', col)
    await done(page, 3000)
    const r = await page.evaluate(RESULT)
    tally.push(`${r.seed}:${r.winner}${r.winner === want ? '' : ' (expected ' + want + ')'} -> ${r.tally}`)
    await page.evaluate(`document.getElementById('new-cake').click()`)
    await sleep(150)
  }
  const final = await page.evaluate(`(() => { const t = document.getElementById('tally'); return { label: t.getAttribute('aria-label'), you: t.dataset.you, host: t.dataset.host, mode: t.dataset.strokes } })()`)
  check('the tally after a win, a loss and a dead heat reads 1 and 1, with its text', final.label === 'Tally for this visit: You 1, Host 1.' && final.you === '1' && final.host === '1' && final.mode === 'strokes', `${tally.join('; ')}; final "${final.label}"`)
})
await withPage({ width: 1366, height: 768 }, async (page) => {
  await open(page, `${base}/?cake=4,4242`)
  await cutAt(page, 'mouse', 46)
  await sleep(300)
  const mid = await page.evaluate(RESULT)
  const t0 = Date.now()
  await page.evaluate(`document.getElementById('new-cake').click()`)
  const after = await page.evaluate(RESULT)
  const ms = Date.now() - t0
  const tally = await page.evaluate(`document.getElementById('tally').getAttribute('aria-label')`)
  check('"One more cake" is there at the cut and starts the next cake at once, mid-reveal; the cake still counts once', mid.state === 'reveal' && mid.buttonShown && after.state === 'aim' && after.seed === '4242' && after.bubbleShown && !after.panelShown && tally === 'Tally for this visit: You 1, Host 0.', `${mid.phase} -> ${after.state} in ${ms} ms, ${tally}`)
})

/* ---------- 6. Keyboard only (1366 x 768) and touch (360 x 800) ---------- */
const FOCUS = `(() => { const a = document.activeElement; const s = getComputedStyle(a); const b = a.getBoundingClientRect(); return { id: a.id || a.className, text: a.textContent.trim().slice(0, 40), ring: a.matches(':focus-visible') && s.outlineStyle === 'solid' && parseFloat(s.outlineWidth) >= 2, inView: b.top >= 0 && b.bottom <= innerHeight } })()`
for (const reduced of [false, true]) {
  const tag = reduced ? 'keyboard, reduced motion' : 'keyboard'
  await withPage({ width: 1366, height: 768, dpr: 1, reducedMotion: reduced }, async (page) => {
    await open(page, `${base}/?cake=4`)
    const hintText = `document.getElementById('demo-hint').textContent`
    await page.key('Tab')
    const skip = await page.evaluate(FOCUS)
    const unfocused = await page.evaluate(hintText)
    await page.key('Enter')
    await sleep(300)
    const landed = await page.evaluate(`(() => { const h = document.getElementById('demo-title').getBoundingClientRect(); const s = document.querySelector('#demo-stage canvas').getBoundingClientRect(); return { hash: location.hash, titleTop: h.top, stageBottom: s.bottom, vh: innerHeight } })()`)
    await page.key('Tab')
    const stage = await page.evaluate(FOCUS)
    const onStage = await page.evaluate(`document.activeElement.classList.contains('half-baked__canvas') && document.activeElement.getAttribute('role') === 'slider' && document.activeElement.getAttribute('aria-label') === 'Knife position'`)
    check(`${tag}: Tab shows "Skip to the cake" ahead of the poster; Enter lands on the demo; Tab reaches the stage; rings at every stop`, skip.text === 'Skip to the cake' && skip.ring && landed.hash === '#demo' && landed.titleTop >= -1 && landed.titleTop < 60 && landed.stageBottom <= landed.vh && onStage && stage.ring && stage.inView, `skip ring ${skip.ring}; headline at ${Math.round(landed.titleTop)}, stage bottom ${Math.round(landed.stageBottom)}; stage ring ${stage.ring}`)
    const focused = await page.evaluate(hintText)
    if (!reduced) check('keyboard: the keyboard instruction shows only while the stage has keyboard focus', unfocused === INSTRUCTION.mouse && focused === INSTRUCTION.keyboard, `before "${unfocused}", on the stage "${focused}"`)
    await page.key('Home')
    for (let i = 0; i < 46; i++) await page.key('ArrowRight')
    await page.key('Enter')
    const announced = await page.evaluate(`document.getElementById('demo-status').textContent`)
    const e = expectedDuel(4, 46)
    check(`${tag}: screen readers get the whole outcome when the cut is made: both splits, the Host's included, and the winner`, announced.startsWith('You cut 48/52') && announced.includes('The Host cut 85/15') && announced.includes('Your cut was closer: the Host wears the cap.'), `"${announced}"`)
    if (reduced) {
      const r = await page.evaluate(RESULT)
      const px = await page.evaluate(STAGE_PIXELS)
      const cap = capPixelsOnHost(px, r)
      check('keyboard, reduced motion: the complete final state at once: the scale, the sign up, the panel, the cap on the Host', r.state === 'done' && r.signUp === 'true' && r.panelShown && cap.hits === cap.want && duelAgrees(r, e), `state ${r.state} right after Enter, cap ${cap.hits}/${cap.want}`)
    }
    await done(page)
    await sleep(200)
    const r = await page.evaluate(RESULT)
    const button = await page.evaluate(FOCUS)
    check(`${tag}: after the verdict focus is on "One more cake", with a ring, in view; the panel, the reaction and the tally readable on screen`, r.active === 'new-cake' && button.ring && button.inView && duelAgrees(r, e) && inView(r.box.panel, r) && inView(r.box.reaction, r) && r.tallyShown && inView(r.tallyBox, r) && r.tally === 'Tally for this visit: You 1, Host 0.', `active ${r.active}, ring ${button.ring}, in view ${button.inView}, tally ${fmt(r.tallyBox)} "${r.tally}"`)
    await page.key('Enter')
    await sleep(200)
    const again = await page.evaluate(`({ state: document.getElementById('demo-stage').dataset.state, seed: document.getElementById('demo-stage').dataset.seed, onStage: document.activeElement.classList.contains('half-baked__canvas'), panel: !document.getElementById('duel-panel').hidden })`)
    const ring = await page.evaluate(FOCUS)
    check(`${tag}: Enter on "One more cake" gives a new cake and returns focus to the stage`, again.state === 'aim' && again.seed !== '4' && again.onStage && !again.panel && ring.ring, JSON.stringify({ ...again, ring: ring.ring }))
  })
}

await withPage({ width: 360, height: 800, dpr: 2, mobile: true }, async (page) => {
  await open(page, `${base}/?cake=4242`)
  const s = await page.evaluate(STAGE)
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
  const movedBothWays = cuts.some((v, i) => i > 0 && v > cuts[i - 1]) && cuts.some((v, i) => i > 0 && v < cuts[i - 1])
  check('touch: the cut follows the finger both ways and nothing is cut before release', movedBothWays && stillAiming, `columns ${cuts.join(' ')}`)
  const whileAiming = await page.evaluate('scrollY')
  await page.touch('touchEnd', c.x, c.y)
  const atRelease = await page.evaluate('scrollY')
  await done(page)
  await settle(page)
  const r = await page.evaluate(RESULT)
  const e = expectedDuel(4242, +r.cut)
  check('touch: releasing cuts at the last finger position; the page did not move while aiming or at the release; after the verdict the panel and "One more cake" are on screen and agree', +r.cut === cuts[cuts.length - 1] && whileAiming === 0 && atRelease === 0 && inView(r.box.panel, r) && inView(r.box.button, r) && duelAgrees(r, e), `cut at column ${r.cut}, "${r.panelYou}" vs "${r.panelHost}", scroll ${whileAiming} aiming, ${atRelease} at release, ${r.scrollY} after`)
  // Tapped where it stands: nobody scrolls by hand.
  const btn = await page.evaluate(`(() => { const r = document.getElementById('new-cake').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
  await page.touch('touchStart', btn.x, btn.y)
  await page.touch('touchEnd', btn.x, btn.y)
  await sleep(300)
  const again = await page.evaluate(RESULT)
  check('touch: tapping "One more cake" gives a new cake with the touch instruction back, in view', again.state === 'aim' && again.seed !== r.seed && again.hintShown && again.hint === INSTRUCTION.touch && again.bubbleShown && inView(again.box.hint, again), `cake ${r.seed} -> ${again.seed}, "${again.hint}" ${fmt(again.box.hint)}`)
})

/* ---------- 7. The page ---------- */
const { renderModes } = await import('../src/site/content/render.ts')
const { MODES } = await import('../src/site/content/modes.ts')
const { MODES_FIXTURE } = await import('../src/site/content/fixtures.ts')
const { GAMES, GAME_STATUS_LABELS } = await import('../src/site/content/games.ts')
const MODE_INFO = `[...document.querySelectorAll('.modes .mode')].map((c) => ({ name: c.querySelector('.mode__name').textContent, text: c.querySelector('.mode__text').textContent, tags: c.querySelectorAll('.tag').length, links: [...c.querySelectorAll('a, button')].map((a) => ({ text: a.textContent, href: a.getAttribute('href') })) }))`
await withPage({ width: 1366, height: 768 }, async (page) => {
  await open(page, `${base}/`)
  const head = await page.evaluate(`(() => { const h = document.getElementById('modes-title'); return { heading: h.textContent, line: h.nextElementSibling.textContent } })()`)
  const shipped = await page.evaluate(MODE_INFO)
  const body = await page.evaluate('document.body.innerText')
  check('modes: "Somebody has to wear the cap.", one line once, Solo, Party and Stream with no tag, link or button', head.heading === 'Somebody has to wear the cap.' && head.line === 'The cake is playable now. The full game is in the making.' && body.split('The full game is in the making.').length === 2 && !/\bComing\b/.test(body) && shipped.map((m) => `${m.name}|${m.text}`).join() === MODES.map((m) => `${m.name}|${m.text}`).join() && shipped.every((m) => m.tags === 0 && m.links.length === 0), shipped.map((m) => m.name).join(', '))
  await page.evaluate(`(() => { document.querySelector('.modes').outerHTML = ${JSON.stringify(renderModes(MODES_FIXTURE))}; document.getElementById('modes-title').scrollIntoView(); return true })()`)
  const fixture = await page.evaluate(MODE_INFO)
  const openMode = fixture.find((m) => m.name === 'Party')
  await page.evaluate(`(() => { const h = document.getElementById('modes-title'); h.tabIndex = -1; h.focus(); return true })()`)
  await page.key('Tab')
  const focus = await page.evaluate(`(() => { const a = document.activeElement; const s = getComputedStyle(a); return { text: a.textContent, tag: a.tagName, visible: a.matches(':focus-visible'), outline: s.outlineStyle + ' ' + s.outlineWidth } })()`)
  check('modes (fixture): a destination still becomes a real "Play Party" link, reached by Tab with a ring; the others have none', openMode.links.length === 1 && openMode.links[0].text === 'Play Party' && openMode.links[0].href === '/party/' && fixture.filter((m) => m.name !== 'Party').every((m) => m.links.length === 0) && focus.tag === 'A' && focus.visible && /solid/.test(focus.outline), `${focus.tag} "${focus.text}", ${focus.outline}`)
})

const GAME_INFO = `[...document.querySelectorAll('.games .game')].map((g) => {
  const c = g.querySelector('.game__icon canvas'); const tag = g.querySelector('.game__status .tag'); const s = getComputedStyle(tag)
  return { name: g.querySelector('.game__name').textContent, line: g.querySelector('.game__line').textContent, status: tag.textContent, link: tag.tagName === 'A' ? tag.getAttribute('href') : null, bordered: s.boxShadow !== 'none', small: Math.abs(parseFloat(s.fontSize) - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs-small'))) < 0.05, controls: g.querySelectorAll('a, button').length, icon: c ? c.getBoundingClientRect().height : 0 }
})`
for (const size of [
  { w: 360, h: 800, touch: true },
  { w: 1366, h: 768, touch: false },
]) {
  await withPage({ width: size.w, height: size.h, dpr: size.touch ? 2 : 1, mobile: size.touch }, async (page) => {
    await open(page, `${base}/?cake=4242`)
    const heading = await page.evaluate(`document.getElementById('games-title').textContent`)
    const games = await page.evaluate(GAME_INFO)
    const lineHeight = await page.evaluate(`parseFloat(getComputedStyle(document.querySelector('.game__line')).lineHeight)`)
    const body = await page.evaluate(`parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lh-body'))`)
    const expected = GAMES.map((g) => `${g.name}|${g.line}|${GAME_STATUS_LABELS[g.status]}`)
    const listed = games.map((g) => `${g.name}|${g.line}|${g.status}`)
    const tagsOk = games.every((g, i) => g.bordered && g.small && (GAMES[i].status === 'playable' ? g.link === '#demo' && g.controls === 1 : g.link === null && g.controls === 0))
    const iconsOk = games.every((g) => Math.abs(g.icon - 2 * body) <= 4)
    check(`${size.w}x${size.h}: "Inside the pack": six games in order, statuses as bordered small tags, icons about two body lines tall`, heading === 'Inside the pack' && listed.join() === expected.join() && tagsOk && iconsOk, `icons ${games.map((g) => Math.round(g.icon)).join('/')} px for body lines of ${body} px (lead ${lineHeight})`)
    await page.evaluate(`document.getElementById('games-title').scrollIntoView()`)
    await sleep(200)
    if (!size.touch) {
      const rect = await page.evaluate(`(() => { const s = document.getElementById('games-title').closest('section').getBoundingClientRect(); return { x: 0, y: s.y + scrollY, width: innerWidth, height: s.height } })()`)
      await page.screenshot(path.join(outDir, 'games-section-1366.png'), rect)
    }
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
    const view = await page.evaluate(`(() => { const s = document.querySelector('#demo-stage canvas').getBoundingClientRect(); const h = document.getElementById('demo-title').getBoundingClientRect(); return { hash: location.hash, stageTop: s.top, titleTop: h.top, vh: innerHeight } })()`)
    check(`${size.w}x${size.h}: "Playable here" ${size.touch ? '(tap)' : '(keyboard)'} brings the headline and the cake back into view`, view.hash === '#demo' && view.titleTop >= -1 && view.stageTop < view.vh / 2, `headline top ${Math.round(view.titleTop)}, stage top ${Math.round(view.stageTop)}`)
  })
}

// The ask, the board and text over the painting.
for (const size of [
  { w: 1920, h: 1080 },
  { w: 360, h: 800, touch: true },
]) {
  await withPage({ width: size.w, height: size.h, dpr: size.touch ? 2 : 1, mobile: !!size.touch }, async (page) => {
    await open(page, `${base}/`)
    await page.evaluate('scrollTo(0, document.documentElement.scrollHeight)')
    await sleep(500)
    const info = await page.evaluate(`(() => {
      const rect = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top + scrollY, bottom: b.bottom + scrollY } }
      const content = rect(document.getElementById('demo'))
      const sides = [...document.querySelectorAll('.board__side canvas')].map(rect)
      const gaps = document.querySelectorAll('[data-chalk-gap], .chalk-gap').length
      // The margins' colors, every pixel: wiping and a little chalk dust only.
      const colors = {}
      for (const c of document.querySelectorAll('.board__side canvas')) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const h = '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join(''); colors[h] = (colors[h] || 0) + 1 } }
      const askTop = document.getElementById('invite-title').getBoundingClientRect().top + scrollY
      const askHeading = getComputedStyle(document.getElementById('invite-title')).color
      let quietPixels = 0
      for (const c of document.querySelectorAll('.board__side canvas')) { const top = c.getBoundingClientRect().top + scrollY; const k = c.getBoundingClientRect().height / c.height; const from = Math.max(0, Math.floor((askTop - 40 - top) / k)); const d = c.getContext('2d').getImageData(0, from, c.width, Math.max(1, c.height - from)).data; for (let i = 3; i < d.length; i += 4) if (d[i]) quietPixels++ }
      const ledge = document.querySelector('[data-chalk-ledge] canvas')
      const page = document.documentElement.scrollHeight
      const texts = [...document.querySelectorAll('main h1, main h2, main h3, main p, main li, .site-footer p')].filter((e) => e.checkVisibility()).map(rect)
      const overlaps = sides.some((s) => texts.some((t) => t.left < s.right && t.right > s.left && t.top < s.bottom && t.bottom > s.top))
      const ask = document.getElementById('invite-title').closest('section')
      return { sides: sides.length, colors, askTop, askHeading, quietPixels, sideInside: sides.every((s) => s.right <= content.left + 1 || s.left >= content.right - 1), gaps, ledgeBottom: ledge ? rect(ledge).bottom : null, page, overlaps, ask: { heading: document.getElementById('invite-title').textContent, paras: [...ask.querySelectorAll('p')].map((p) => p.textContent), controls: ask.querySelectorAll('a, button, form, input').length } }
    })()`)
    const tag = `${size.w}x${size.h}`
    const surface = resolveColor(CHALK, 'surface')
    const dust = resolveColor(CHALK, 'muted')
    const quiet = Object.keys(info.colors).every((c) => c === surface || c === dust) && (info.colors[dust] ?? 0) < (info.colors[surface] ?? 0) / 3
    const yellow = toHexRgb(info.askHeading) === resolveColor(CHALK, 'primary')
    if (!size.touch) check(`${tag}: both margins wiped down the page in the quiet tones (mostly lighter board green, a little chalk dust), clear of the content and every text and of the invitation's area; no marks between sections; the ledge at the very bottom`, info.sides === 2 && quiet && info.sideInside && !info.overlaps && info.gaps === 0 && info.quietPixels === 0 && Math.abs(info.ledgeBottom - info.page) <= 2, `${info.sides} margins, colors ${JSON.stringify(info.colors)}, ${info.quietPixels} px beside the invitation, ledge bottom ${Math.round(info.ledgeBottom)} of ${info.page}`)
    else check(`${tag}: on a phone no margins and no marks between sections, the ledge at the bottom`, info.sides === 0 && info.gaps === 0 && Math.abs(info.ledgeBottom - info.page) <= 2, `${info.sides} margins, ${info.gaps} gaps`)
    check(`${tag}: "What's the next cake?" is in the yellow of the other names`, yellow, info.askHeading)
    check(`${tag}: the ask is one heading and one paragraph, with no control`, info.ask.heading === "What's the next cake?" && info.ask.paras.length === 1 && info.ask.paras[0] === 'What could everyone try on their phone that would look ridiculous on the TV? Tell me next time we talk.' && info.ask.controls === 0, info.ask.paras.join(' | '))
    // Text over the painting sits on a solid plate in the palette, with AA contrast.
    await page.evaluate('scrollTo(0, 0)')
    await sleep(200)
    const plate = await page.evaluate(`(() => {
      const r = (el) => el.getBoundingClientRect()
      const pic = r(document.querySelector('.poster__picture'))
      const plate = document.querySelector('.poster__plate'); const label = document.querySelector('.poster__label')
      const box = getComputedStyle(label).display === 'contents' ? plate : label
      const holder = r(box)
      const texts = [...document.querySelectorAll('.poster__tagline, .poster__status .badge')].map(r)
      const over = (a) => a.left < pic.right && a.right > pic.left && a.top < pic.bottom && a.bottom > pic.top
      return { onPicture: texts.some(over), inPlate: texts.every((t) => t.left >= holder.left - 1 && t.right <= holder.right + 1 && t.top >= holder.top - 1 && t.bottom <= holder.bottom + 1), bg: getComputedStyle(box).backgroundColor, ink: getComputedStyle(document.querySelector('.poster__tagline')).color }
    })()`)
    const toHex = (rgb) => hex(...rgb.match(/\d+/g).slice(0, 3).map(Number))
    const ratio = contrastRatio(toHex(plate.ink), toHex(plate.bg))
    check(`${tag}: the tagline and the status sit on a solid palette plate${plate.onPicture ? ' over the painting' : ' under the painting'}, readable`, plate.inPlate && PALETTES.chalkboard.has(toHex(plate.bg)) && ratio >= 4.5, `plate ${toHex(plate.bg)}, text ${toHex(plate.ink)}, contrast ${ratio.toFixed(1)}:1`)
  })
}

/* The board runs to the bottom edge at every window height: the ledge's wood, then the board's green. */
for (const size of [
  { w: 1920, h: 1080 },
  { w: 1280, h: 3200 },
  { w: 360, h: 800, mobile: true },
]) {
  await withPage({ width: size.w, height: size.h, dpr: 1, mobile: !!size.mobile }, async (page) => {
    await open(page, `${base}/`)
    await sleep(400)
    const m = await page.evaluate(`(() => { const f = document.querySelector('.site-footer').getBoundingClientRect(); return { doc: document.documentElement.scrollHeight, footerBottom: Math.round(f.bottom + scrollY), vh: innerHeight } })()`)
    const file = path.join(outDir, `bottom-${size.w}x${size.h}.png`)
    await page.screenshot(file, { x: 0, y: m.doc - 40, width: size.w, height: 40 })
    const png = PNG.sync.read(fs.readFileSync(file))
    const hexAt = (x, y) => {
      const i = (y * png.width + x) * 4
      return hex(png.data[i], png.data[i + 1], png.data[i + 2])
    }
    const row = (y, color) => {
      for (let x = 4; x < png.width - 4; x += 5) if (hexAt(x, y) !== color) return false
      return true
    }
    const bg = resolveColor(CHALK, 'bg')
    const wood = resolveColor(CHALK, 'cake-shade')
    const bottom = [1, 2, 3, 4].every((k) => row(png.height - k, bg))
    let woodRow = -1
    for (let y = png.height - 1; y >= png.height - 16 && woodRow < 0; y--) if (row(y, wood)) woodRow = y
    const greenBelow = woodRow >= 0 && [...Array(png.height - 1 - woodRow).keys()].every((k) => row(woodRow + 1 + k, bg))
    check(`${size.w}x${size.h}: under the ledge's wood the board's green runs to the bottom edge, no dark strip; the footer ends ${m.doc > m.vh ? 'the page' : 'the window, taller than the page'}`, bottom && greenBelow && m.footerBottom === m.doc && m.doc >= m.vh, `page ${m.doc}, window ${m.vh}, footer bottom ${m.footerBottom}, ${png.height - 1 - woodRow} px of green under the wood`)
  })
}

/* ---------- 8. Link preview, Host loses, capture view, narrow screens ---------- */
const { COVER } = await import('../src/site/social.ts')
await withPage({ width: 1280, height: 900 }, async (page) => {
  await page.goto(`${base}/`)
  const meta = await page.evaluate(`(() => {
    const m = (p) => document.querySelector('meta[property="' + p + '"]')?.content ?? null
    return { image: m('og:image'), w: m('og:image:width'), h: m('og:image:height'), alt: m('og:image:alt'), title: m('og:title'), onPage: document.body.innerHTML.includes('${COVER.fileName}') }
  })()`)
  const p = meta.image ? new URL(meta.image).pathname : null
  const res = p ? await fetch(`${base}${p}`) : null
  const bytes = res && res.ok ? Buffer.from(await res.arrayBuffer()) : null
  const img = bytes ? PNG.sync.read(bytes) : null
  const committed = fs.readFileSync(COVER.derived)
  check('link preview: og:image is still the committed cover, 1200 x 630 as declared, with an alt text, not shown on the page', p === `/${COVER.fileName}` && res.headers.get('content-type') === 'image/png' && img.width === 1200 && img.height === 630 && meta.w === '1200' && meta.h === '630' && meta.alt && bytes.equals(committed) && !meta.onPage, `${meta.image} -> ${res?.status}, same bytes: ${bytes?.equals(committed)}`)
})

const sceneCounts = () => `(() => {
  const c = document.querySelector('#host-loses canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  const s = +c.dataset.scale; const counts = {}
  for (let y = 0; y < c.height; y += s) for (let x = 0; x < c.width; x += s) { const i = (y * c.width + x) * 4; const h = '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join(''); counts[h] = (counts[h] || 0) + 1 }
  return counts
})()`
for (const reduced of [false, true]) {
  await withPage({ width: 1100, height: 900, reducedMotion: reduced }, async (page) => {
    await open(page, `${base}/styleguide/`)
    await page.evaluate(`document.getElementById('host-loses').scrollIntoView({ block: 'center' })`)
    await sleep(300)
    const paper = CHALK.colors.paper
    const danger = CHALK.colors.danger
    if (reduced) {
      const counts = await page.evaluate(sceneCounts())
      check('host loses (reduced motion): end state at once, cap and stamp shown', (counts[paper] ?? 0) > 50 && (counts[danger] ?? 0) > 200, `paper px ${counts[paper] ?? 0}, danger px ${counts[danger] ?? 0}`)
    } else {
      await page.evaluate(`document.getElementById('loses-replay').click()`)
      await sleep(150)
      const frozen = await page.evaluate(sceneCounts())
      await page.waitFor(`document.getElementById('host-loses').dataset.playing === 'false'`, 6000)
      const end = await page.evaluate(sceneCounts())
      check('host loses (normal): freezes without cap and stamp, then both land', (end[paper] ?? 0) - (frozen[paper] ?? 0) > 150 && (end[danger] ?? 0) - (frozen[danger] ?? 0) > 1500)
    }
  })
}

await withPage({ width: 1400, height: 900, dpr: 1 }, async (page) => {
  await open(page, `${base}/styleguide/capture/`)
  const c = await page.evaluate(`(() => { const c = document.querySelector('#capture-stage canvas'); const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, bw: c.width, bh: c.height, exact: c.dataset.exact } })()`)
  check('capture view: exactly 1280 x 720 at 4x, pixel-exact', c.w === 1280 && c.h === 720 && c.bw === 1280 && c.bh === 720 && c.exact === 'true' && c.x === 0 && c.y === 0, JSON.stringify(c))
  const file = path.join(outDir, 'capture-1280x720.png')
  await page.screenshot(file, { x: 0, y: 0, width: 1280, height: 720 })
  const r = offPaletteInPng(file, PALETTES[PALETTE_IDS[0]])
  check('capture view: every pixel of the 1280 x 720 picture is a palette color', r.off === 0, `${r.total} px, ${r.off} off`)
})

for (const route of ['/', '/styleguide/', '/styleguide/capture/']) {
  await withPage({ width: 320, height: 640, dpr: 2, mobile: true }, async (page) => {
    await open(page, `${base}${route}`)
    const sw = await page.evaluate('document.documentElement.scrollWidth')
    if (route === '/styleguide/capture/') {
      check(`320 px: ${route} scrolls horizontally only inside the fixed 1280 px capture (expected)`, sw >= 1280, `scrollWidth ${sw}`)
      return
    }
    check(`320 px: ${route} has no horizontal page overflow`, sw <= 320, `scrollWidth ${sw}`)
    if (route === '/') {
      const stage = await page.evaluate(`(() => { const c = document.querySelector('#demo-stage canvas'); return { w: c.getBoundingClientRect().width, scale: +c.dataset.scale } })()`)
      check('320 px: the duel stage is shown at 1x or more (never downscaled)', stage.w >= 180, `${stage.w} CSS px wide, ${stage.scale} device px per pixel`)
    }
  })
}

fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify({ base, when: new Date().toISOString(), results }, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed. Screenshots in ${outDir}`)
process.exit(failed.length ? 1 : 0)
