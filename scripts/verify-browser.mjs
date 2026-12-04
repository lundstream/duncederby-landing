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
 *    anti-aliasing is excluded) contains only that palette's colors.
 * 3. Landing page at 360 x 800 with touch: the cake is on screen, the cut follows the finger and
 *    can be adjusted before release, release cuts, and the result names the heavier side in
 *    agreement with the scale. Then the same with the keyboard only.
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
      const allowed = PALETTES[id]
      const off = Object.entries(probe.off).filter(([h]) => !allowed.has(h))
      check(`${route} in ${id}: canvas pixels use only the palette`, off.length === 0, `${probe.canvases} canvases, ${probe.pixels} pixels${off.length ? `, off: ${off.slice(0, 5).map(([h, n]) => `${h} x${n}`).join(', ')}` : ''}`)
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
      check(`${route} in ${id}: UI colors (text hidden) use only the palette`, offPx === 0, `${total} px checked${offPx ? `, ${offPx} off: ${[...top.entries()].slice(0, 5).map(([h, n]) => `${h} x${n}`).join(', ')}` : ''}`)
    })
  }
}

/* ---------- 3. Landing page at 360 x 800: touch, then keyboard ---------- */
const stageInfo = `(() => { const host = document.getElementById('demo-stage'); const c = host.querySelector('canvas'); const r = c.getBoundingClientRect(); return { ...host.dataset, rect: { x: r.x, y: r.y, w: r.width, h: r.height }, scale: c.dataset.scale } })()`
const resultInfo = `(() => ({ ...document.getElementById('demo-stage').dataset, status: document.getElementById('demo-status').textContent, reaction: document.getElementById('demo-reaction').textContent, newCake: !document.getElementById('new-cake').hidden, active: document.activeElement && (document.activeElement.id || document.activeElement.className) }))()`

function agrees(r) {
  const left = +r.left
  const right = +r.right
  const tilt = +r.tilt
  if (left === right) return tilt === 0 && /perfect 50\/50/i.test(r.status)
  const heavier = left > right ? 'left' : 'right'
  return Math.sign(tilt) === (heavier === 'left' ? -1 : 1) && r.status.includes(`The ${heavier} half is heavier`)
}

await withPage({ width: 360, height: 800, dpr: 2, mobile: true }, async (page) => {
  await page.goto(`${base}/?cake=4242`)
  await page.evaluate('document.fonts.ready.then(() => true)')
  await sleep(500)
  await page.screenshot(path.join(outDir, 'landing-360-first-screen.png'))
  // A first-time visitor scrolls to the demo.
  await page.evaluate(`document.getElementById('demo-title').scrollIntoView({ block: 'start' })`)
  await sleep(400)
  const s = await page.evaluate(stageInfo)
  const visible = s.rect.y >= 0 && s.rect.y + s.rect.h <= 800 + 1
  check('360x800: the whole demo stage fits on screen below its heading', visible, `stage ${Math.round(s.rect.w)}x${Math.round(s.rect.h)} CSS px at y ${Math.round(s.rect.y)}, scale ${s.scale} device px`)
  const toClient = (vx, vy) => ({ x: s.rect.x + (vx / 180) * s.rect.w, y: s.rect.y + (vy / 320) * s.rect.h })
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
  await sleep(100)
  await page.screenshot(path.join(outDir, 'touch-result.png'), await page.evaluate(`(() => { const b = document.querySelector('#demo-stage canvas').getBoundingClientRect(); return { x: b.x + scrollX, y: b.y + scrollY, width: b.width, height: b.height } })()`))
  check('touch: releasing cuts at the last finger position', +r.cut === cuts[cuts.length - 1], `cut at column ${r.cut}`)
  check('touch: the result names the heavier side and agrees with the scale', agrees(r), `"${r.status}" tilt ${r.tilt}; "${r.reaction}"`)
  check('touch: "New cake" is offered afterwards', r.newCake)
  check('touch: no requests to other hosts, no errors', thirdParty(page.requests).length === 0 && page.errors.length === 0, page.errors.join(' | '))
})

await withPage({ width: 360, height: 800, dpr: 2, mobile: false }, async (page) => {
  await page.goto(`${base}/?cake=4242`)
  await page.evaluate('document.fonts.ready.then(() => true)')
  await sleep(400)
  // Keyboard only: Tab to the skip link, follow it, Tab to the stage.
  await page.key('Tab')
  const first = await page.evaluate('document.activeElement.textContent.trim()')
  await page.key('Enter')
  await sleep(200)
  await page.key('Tab')
  const onStage = await page.evaluate(`document.activeElement && document.activeElement.classList.contains('half-baked__canvas')`)
  const role = await page.evaluate(`document.activeElement.getAttribute('role') + ' / ' + document.activeElement.getAttribute('aria-label')`)
  check('keyboard: Tab, Enter on "Skip to the cake", Tab reaches the stage', onStage, `first stop "${first}", then ${role}`)
  const before = +(await page.evaluate(`document.getElementById('demo-stage').dataset.cut`))
  for (let i = 0; i < 4; i++) await page.key('ArrowRight')
  await page.key('ArrowLeft')
  await page.key('ArrowRight', { shift: true })
  const after = +(await page.evaluate(`document.getElementById('demo-stage').dataset.cut`))
  check('keyboard: arrow keys move the cut one column, Shift+arrow five', after === before + 8, `${before} -> ${after}`)
  await page.key('Enter')
  await page.waitFor(`document.getElementById('demo-stage').dataset.state === 'done'`, 8000)
  const r = await page.evaluate(resultInfo)
  check('keyboard: Enter cuts and the result agrees with the scale', agrees(r), `"${r.status}" tilt ${r.tilt}`)
  check('keyboard: focus moves to "New cake"', r.active === 'new-cake', `active: ${r.active}`)
  await page.key('Enter')
  await sleep(200)
  const again = await page.evaluate(`({ state: document.getElementById('demo-stage').dataset.state, seed: document.getElementById('demo-stage').dataset.seed, onStage: document.activeElement.classList.contains('half-baked__canvas') })`)
  check('keyboard: Enter on "New cake" gives a new cake and returns focus to the stage', again.state === 'aim' && again.seed !== '4242' && again.onStage, JSON.stringify(again))
})

await withPage({ width: 1280, height: 900 }, async (page) => {
  await page.goto(`${base}/?cake=77`)
  await page.evaluate('document.fonts.ready.then(() => true)')
  await page.evaluate(`document.getElementById('demo-title').scrollIntoView({ block: 'start' })`)
  await sleep(400)
  const s = await page.evaluate(stageInfo)
  const x = s.rect.x + ((+s.originX + +s.cakeWidth * 0.4) / 180) * s.rect.w
  const y = s.rect.y + ((+s.originY + 10) / 320) * s.rect.h
  await page.mouse('mouseMoved', x, y)
  const aimed = +(await page.evaluate(`document.getElementById('demo-stage').dataset.cut`))
  await page.mouse('mousePressed', x, y, 'left')
  await page.mouse('mouseReleased', x, y, 'left')
  await page.waitFor(`document.getElementById('demo-stage').dataset.state === 'done'`, 8000)
  const r = await page.evaluate(resultInfo)
  check('mouse: move aims, click cuts, the result agrees with the scale', +r.cut === aimed && agrees(r), `column ${r.cut}: "${r.status}"`)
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
