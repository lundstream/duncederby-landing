/**
 * Checks the production build in dist/ for things the profile forbids. Exits 1 on any finding.
 *
 *   npm run build && npm run check:dist
 *
 * 1. Third-party hosts: every absolute URL in HTML, CSS and JS must point at the site itself
 *    (SITE_URL, used by Open Graph) or be an XML namespace that is never requested.
 * 2. Authored colors: a color literal in CSS may only appear as a `--c-<role>` token inside the
 *    block of the palette it belongs to, with exactly that palette's value. Every other color in
 *    CSS must be a var(--c-...) token, `transparent` or `currentColor`. JS may only contain hex
 *    colors that are palette colors (the palette data itself), and no rgb()/hsl() colors.
 *    No inline style attributes in HTML (the CSP would block them anyway).
 * 3. Images: every pixel of the favicon and the touch icon is in the default palette, fully opaque
 *    or fully transparent. The one exception is the social preview, a painted cover: it must be
 *    byte for byte the committed assets/social/cover-1200x630.png (1200 x 630, no metadata chunks).
 *    og:image on every page points at a file of the build with the declared size and an alt text.
 * 3b. The poster (painted): its AVIF and JPEG files must be byte for byte the committed ones,
 *    each within its budget; no other photo or painting ships.
 * 4. Only the site's own file types; nothing from docs/reference/.
 * 5. The imported cast (Host and Judge) is in the bundle, built from the committed role grids.
 * Rendered colors per palette are checked in a real browser by scripts/verify-browser.mjs.
 */
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, relative } from 'node:path'
import { rgbToHex } from '../src/profile/color.ts'
import { DEFAULT_PALETTE } from '../src/profile/defaults.ts'
import { PALETTE_IDS, PALETTES, ROLES } from '../src/profile/palettes.ts'
import { host48, judge48 } from '../src/profile/sprites/art/cast.ts'
import { BASE_LEGEND, gridToRows } from '../src/profile/sprites/grid.ts'
import { POSTER, type PosterManifest } from '../src/site/poster.ts'
import { COVER, COVER_CHUNKS, pngChunkTypes } from '../src/site/social.ts'

const require = createRequire(import.meta.url)
const { PNG } = require('pngjs') as typeof import('pngjs')

const dist = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const siteUrl = (process.env.SITE_URL ?? 'https://duncederby.com').replace(/\/+$/, '')
const findings: string[] = []
const notes: string[] = []

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}
const files = walk(dist)
const rel = (p: string): string => relative(dist, p).replace(/\\/g, '/')
const text = files.filter((f) => /\.(html|css|js)$/.test(f))

/* ---------- 1. Third-party hosts ---------- */

const ALLOWED_URL = [
  new RegExp(`^${siteUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(/|$)`),
  /^http:\/\/www\.w3\.org\//,
  // The fonts' copyright notices (fonts.ts), shown as plain text in the style guide, never requested.
  /^https:\/\/github\.com\/googlefonts\/silkscreen$/,
  /^https:\/\/github\.com\/scfried\/soft-type-jersey$/,
]
for (const f of text) {
  const src = readFileSync(f, 'utf8')
  for (const m of src.matchAll(/(?:https?:)?\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?[^\s"'`)<>\\]*/gi)) {
    const url = m[0]
    if (!/^https?:/i.test(url)) {
      // Protocol-relative: only flag when it looks like a host in an attribute or url().
      const before = src.slice(Math.max(0, m.index - 6), m.index)
      if (!/(=["']?|url\(["']?)$/.test(before)) continue
    }
    if (!ALLOWED_URL.some((re) => re.test(url))) findings.push(`${rel(f)}: reference to another host: ${url}`)
  }
}

/* ---------- 2. Authored colors ---------- */

const NAMED = new Set(
  'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgray darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategray darkturquoise darkviolet deeppink deepskyblue dimgray dimgray dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow gray honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgray lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategray lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategray snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen canvas canvastext linktext visitedtext activetext buttonface buttontext buttonborder field fieldtext highlight highlighttext selecteditem selecteditemtext mark marktext graytext accentcolor accentcolortext'.split(' '),
)
const NAMED_HEX: Record<string, string> = { white: '#ffffff', black: '#000000' }
const COLOR_FN = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i

function normalizeHex(h: string): string {
  let s = h.slice(1).toLowerCase()
  if (s.length === 3 || s.length === 4) s = [...s].map((c) => c + c).join('')
  if (s.length === 8) {
    if (s.slice(6) !== 'ff') return `#${s}` // translucent: never a palette color
    s = s.slice(0, 6)
  }
  return `#${s}`
}

/** Color tokens in a declaration value. */
function colorTokens(value: string): string[] {
  const out: string[] = []
  const stripped = value.replace(/url\([^)]*\)/g, '').replace(/"[^"]*"|'[^']*'/g, '')
  for (const m of stripped.matchAll(/#[0-9a-f]{3,8}\b/gi)) out.push(normalizeHex(m[0]))
  if (COLOR_FN.test(stripped)) out.push(`function: ${stripped.trim()}`)
  for (const word of stripped.toLowerCase().match(/[a-z]+/g) ?? []) if (NAMED.has(word)) out.push(NAMED_HEX[word] ?? `named: ${word}`)
  return out
}

const paletteHexes = new Set(PALETTE_IDS.flatMap((id) => Object.values(PALETTES[id].colors)))
let tokenChecks = 0

for (const f of text.filter((f) => f.endsWith('.css'))) {
  const css = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  // Walk rule blocks: selector { declarations }. @media wrappers are skipped over.
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = (m[1] as string).replace(/^@[^{]*\{/, '').trim()
    if (selector.startsWith('@font-face')) continue
    const paletteMatch = /\[data-palette=["']?([a-z-]+)["']?\]/.exec(selector)
    const plainRoot = /^:root(?:,|$)/.test(selector) && !paletteMatch
    const blockPalette = paletteMatch ? (paletteMatch[1] as string) : plainRoot && /--c-bg/.test(m[2] as string) ? DEFAULT_PALETTE : null
    for (const decl of (m[2] as string).split(';')) {
      const i = decl.indexOf(':')
      if (i < 0) continue
      const prop = decl.slice(0, i).trim()
      const value = decl.slice(i + 1).trim()
      const colors = colorTokens(value)
      if (colors.length === 0) continue
      const role = /^--c-([a-z-]+)$/.exec(prop)?.[1]
      if (blockPalette && role && (ROLES as readonly string[]).includes(role)) {
        tokenChecks++
        const expected = PALETTES[blockPalette as keyof typeof PALETTES].colors[role as (typeof ROLES)[number]]
        if (colors.length !== 1 || colors[0] !== expected) findings.push(`${rel(f)}: ${selector} ${prop} is ${value}, expected ${expected}`)
        continue
      }
      findings.push(`${rel(f)}: color literal outside the palette tokens: ${selector} { ${prop}: ${value} }`)
    }
  }
}
if (tokenChecks < PALETTE_IDS.length * ROLES.length) findings.push(`CSS: found only ${tokenChecks} palette tokens, expected at least ${PALETTE_IDS.length * ROLES.length}`)

for (const f of text.filter((f) => f.endsWith('.js'))) {
  const js = readFileSync(f, 'utf8')
  for (const m of js.matchAll(/["'`]#([0-9a-f]{6})["'`]/gi)) {
    const hex = `#${(m[1] as string).toLowerCase()}`
    if (!paletteHexes.has(hex)) findings.push(`${rel(f)}: color ${hex} is not a palette color`)
  }
  for (const m of js.matchAll(/["'`](?:rgba?|hsla?)\([^"'`]*\)["'`]/gi)) findings.push(`${rel(f)}: color function in JS: ${m[0]}`)
}

for (const f of text.filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(f, 'utf8')
  if (/\sstyle\s*=/i.test(html)) findings.push(`${rel(f)}: inline style attribute`)
  if (/<style[\s>]/i.test(html)) findings.push(`${rel(f)}: inline <style> element`)
  if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) findings.push(`${rel(f)}: inline <script>`)
  for (const m of html.matchAll(/content="(#[0-9a-f]{3,8})"/gi)) {
    if (!paletteHexes.has(normalizeHex(m[1] as string))) findings.push(`${rel(f)}: meta color ${m[1]} is not a palette color`)
  }
}

/* ---------- 3. Generated images ---------- */

const defaultHexes = new Set(Object.values(PALETTES[DEFAULT_PALETTE].colors))
function checkPng(name: string, data: Buffer): void {
  const img = PNG.sync.read(data)
  const bad = new Set<string>()
  for (let i = 0; i < img.data.length; i += 4) {
    const a = img.data[i + 3] as number
    if (a === 0) continue
    const hex = rgbToHex([img.data[i] as number, img.data[i + 1] as number, img.data[i + 2] as number])
    if (a !== 255 || !defaultHexes.has(hex)) bad.add(`${hex}/${a}`)
  }
  if (bad.size) findings.push(`${name}: ${bad.size} colors outside the default palette (${[...bad].slice(0, 5).join(', ')})`)
  else notes.push(`${name}: ${img.width}x${img.height}, default palette only`)
}
// The one exception: the social preview is a painted cover illustration (decisions.md, "Playable
// pitch"). It is exempt only under its own name and only if it is byte for byte the committed
// derived file; every other image, and everything drawn on a page, keeps the palette check.
const coverPath = join(dist, COVER.fileName)
const committedCover = readFileSync(new URL(`../${COVER.derived}`, import.meta.url))
for (const f of files.filter((f) => f.endsWith('.png'))) {
  if (f === coverPath) {
    const data = readFileSync(f)
    const img = PNG.sync.read(data)
    const chunks = [...new Set(pngChunkTypes(data))]
    if (!data.equals(committedCover)) findings.push(`${rel(f)}: is not the committed ${COVER.derived}`)
    else if (img.width !== COVER.width || img.height !== COVER.height) findings.push(`${rel(f)}: ${img.width}x${img.height}, expected ${COVER.width}x${COVER.height}`)
    else if (chunks.join() !== COVER_CHUNKS.join()) findings.push(`${rel(f)}: unexpected PNG chunks ${chunks.join(', ')}`)
    else notes.push(`${rel(f)}: ${img.width}x${img.height}, the committed cover (painted, exempt from the palette check)`)
    continue
  }
  checkPng(rel(f), readFileSync(f))
}
if (!files.includes(coverPath)) findings.push(`${COVER.fileName}: the social preview is missing from the build`)

// Every page's og:image points at a file in the build with the declared size.
for (const f of text.filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(f, 'utf8')
  const meta = (p: string): string | undefined => new RegExp(`<meta property="${p}" content="([^"]*)"`).exec(html)?.[1]
  const image = meta('og:image')
  if (!image) continue
  const path = image.startsWith(`${siteUrl}/`) ? image.slice(siteUrl.length + 1) : null
  const target = path ? join(dist, path) : null
  if (!target || !files.includes(target)) {
    findings.push(`${rel(f)}: og:image ${image} is not a file of this build`)
    continue
  }
  const img = PNG.sync.read(readFileSync(target))
  const ok = meta('og:image:width') === String(img.width) && meta('og:image:height') === String(img.height) && (meta('og:image:alt') ?? '').length > 0
  if (ok) notes.push(`${rel(f)}: og:image -> ${path} (${img.width}x${img.height}, with alt text)`)
  else findings.push(`${rel(f)}: og:image ${path} is ${img.width}x${img.height}; declared ${meta('og:image:width')}x${meta('og:image:height')}, alt "${meta('og:image:alt') ?? ''}"`)
}
for (const f of files.filter((f) => f.endsWith('.ico'))) {
  const ico = readFileSync(f)
  const count = ico.readUInt16LE(4)
  for (let i = 0; i < count; i++) {
    const e = 6 + i * 16
    checkPng(`${rel(f)}#${i}`, ico.subarray(ico.readUInt32LE(e + 12), ico.readUInt32LE(e + 12) + ico.readUInt32LE(e + 8)))
  }
}

/* ---------- 3b. The poster: painted, exempt only as its committed bytes ---------- */

// The landing page's poster is the painted cover (src/site/poster.ts). Its AVIF and JPEG files are
// the only images exempt from the palette check, and only when each is byte for byte a file of
// the committed manifest; every manifest file must be in the build and within its budget.
const posterManifest = JSON.parse(readFileSync(new URL(`../${POSTER.manifest}`, import.meta.url), 'utf8')) as PosterManifest
const posterByHash = new Map(posterManifest.files.map((p) => [p.sha256, p]))
const shippedPoster = new Set<string>()
for (const f of files.filter((f) => /\.(avif|jpe?g|webp|gif)$/i.test(f))) {
  const data = readFileSync(f)
  const entry = posterByHash.get(createHash('sha256').update(data).digest('hex'))
  if (!entry) {
    findings.push(`${rel(f)}: an image that is not one of the committed poster files`)
    continue
  }
  shippedPoster.add(entry.file)
  const budget = POSTER.budget[entry.crop]
  if (data.length > budget) findings.push(`${rel(f)}: ${data.length} bytes, over the ${budget} byte budget of the ${entry.crop} poster`)
  else notes.push(`${rel(f)}: the committed ${entry.file} (${entry.width}x${entry.height}, ${data.length} bytes; painted, exempt from the palette check)`)
}
for (const p of posterManifest.files) if (!shippedPoster.has(p.file)) findings.push(`${p.file}: a poster file of the manifest is missing from the build`)

/* ---------- 4. Only the site's own files ---------- */

// Reference material (photos, sound sketches under docs/reference/) is for drawing, never shipped.
const SHIPPED = /\.(html|css|js|png|ico|svg|woff2?|txt|xml|json|webmanifest|avif|jpg)$/
for (const f of files) {
  const r = rel(f)
  if (!SHIPPED.test(r)) findings.push(`${r}: file type the site does not ship`)
  if (/reference/i.test(r)) findings.push(`${r}: reference material in the build`)
}

/* ---------- 5. The imported cast is built in ---------- */

// The Host and the Judge come from committed role grids (src/profile/sprites/art/cast.ts), never
// from the reference PNGs: every row of both grids must be in the bundled JavaScript.
const bundle = text.filter((f) => f.endsWith('.js')).map((f) => readFileSync(f, 'utf8')).join('\n')
for (const [id, grid] of [['host-48', host48], ['judge-48', judge48]] as const) {
  const rows = gridToRows(grid, BASE_LEGEND)
  // The minifier may join a string array into one delimited string, so match each row as a whole
  // run of legend characters rather than as a quoted literal.
  const whole = (r: string): RegExp => new RegExp(`(?<![.#A-Za-z])${r.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![.#A-Za-z])`)
  const missingRows = rows.filter((r) => !whole(r).test(bundle)).length
  if (missingRows) findings.push(`${id}: ${missingRows} of ${rows.length} rows of the derived sprite are not in the bundle`)
  else notes.push(`${id}: all ${rows.length} rows of the derived sprite are in the bundle`)
}

/* ---------- Report ---------- */

console.log(`Checked ${text.length} text files and ${files.filter((f) => /\.(png|ico)$/.test(f)).length} images in dist/.`)
console.log(`Palette tokens verified: ${tokenChecks}.`)
for (const n of notes) console.log(`  ok  ${n}`)
if (findings.length) {
  console.error(`\n${findings.length} finding(s):`)
  for (const f of findings) console.error(`  !!  ${f}`)
  process.exit(1)
}
console.log('No third-party references, no colors outside the palettes.')
