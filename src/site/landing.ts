import '../profile/style.ts'
import './site.css'
import './landing.css'
import { mountGrid } from '../profile/sprite-view.ts'
import { initTheme } from '../profile/theme.ts'
import { GAME_ICONS, isGameIconId } from './game-icons.ts'
import { Studio } from './studio.ts'

initTheme()
for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) {
  const id = el.dataset.icon
  if (isGameIconId(id)) mountGrid(el, GAME_ICONS[id], { mode: () => ({ kind: 'fit', maxCssScale: 3 }) })
}

const get = (id:string) => document.getElementById(id)!
const studio = new Studio(get('studio') as HTMLCanvasElement)
studio.draw()


import { generateCake } from '../half-baked/cake.ts'
import { drawPaintedCake } from '../half-baked/painted-cake.ts'
import { cakeTransform, plateRadii } from '../half-baked/painted-geometry.ts'

const seeds = new URLSearchParams(location.search).get('cake')?.split(',').map(Number).filter(Number.isSafeInteger) ?? []
const next = () => generateCake(seeds.shift() ?? crypto.getRandomValues(new Uint32Array(1))[0]!)
let cake = next()
const canvas = get('cake') as HTMLCanvasElement
const ctx = canvas.getContext('2d')!
function paint() {
  const box = canvas.getBoundingClientRect()
  const {a,b} = plateRadii(cake)
  const cell = Math.max(1,Math.floor(Math.min(box.width/(2*a+5),box.height/(2*b+9))*3))
  const w = canvas.width = Math.round(box.width*3)
  const h = canvas.height = Math.round(box.height*3)
  const t = cakeTransform(cake,w/2,h/2,cell)
  Object.assign(canvas.dataset,{seed:cake.seed,cell,cols:cake.width,rows:cake.height,ox:t.ox})
  drawPaintedCake(ctx,cake,t)
}
new ResizeObserver(paint).observe(canvas)
