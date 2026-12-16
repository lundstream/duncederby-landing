// Production landing, social preview and profile regression checks.
import { painted } from './painted-browser.mjs'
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
const SETTLED = 'document.fonts.ready.then(()=>true)'
await painted(base)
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
  for (const route of ['/styleguide/']) {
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
        s.textContent = '*,*::before,*::after{color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;caret-color:transparent!important;transition:none!important}'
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
      const stage = await page.evaluate(`(() => { const c = document.querySelector('#cake'); return { w: c.getBoundingClientRect().width, scale: +c.dataset.cell/3 } })()`)
      check('320 px: the duel stage is shown at 1x or more (never downscaled)', stage.w >= 180, `${stage.w} CSS px wide, ${stage.scale} CSS px per cell`)
    }
  })
}

fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify({ base, when: new Date().toISOString(), results }, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed. Screenshots in ${outDir}`)
process.exit(failed.length ? 1 : 0)
