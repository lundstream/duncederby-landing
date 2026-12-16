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
  canvas.setAttribute('aria-valuemin','1')
  canvas.setAttribute('aria-valuemax',String(cake.width-1))
  canvas.setAttribute('aria-valuenow',String(cut||1))
  canvas.dataset.cut = String(cut)
  if (!cut) return
  const x = t.ox+cut*cell
  ctx.lineWidth = 12
  ctx.strokeStyle = '#341623'
  ctx.beginPath()
  ctx.moveTo(x,36)
  ctx.lineTo(x,h-12)
  ctx.stroke()
  ctx.lineWidth = 6
  ctx.strokeStyle = '#fff9d9'
  ctx.stroke()
  ctx.fillStyle = '#933627'
  ctx.strokeStyle = '#ffc846'
  ctx.fillRect(x-10,4,20,47)
  ctx.strokeRect(x-10,4,20,47)
  ctx.fillStyle = '#fff9d9'
  ctx.beginPath()
  ctx.moveTo(x-12,54)
  ctx.lineTo(x+12,54)
  ctx.lineTo(x,103)
  ctx.fill()
  if (!playing) {
    ctx.setLineDash([22,12])
    ctx.strokeStyle = '#bb2142'
    const hx = t.ox+host.cut*cell
    ctx.beginPath()
    ctx.moveTo(hx,24)
    ctx.lineTo(hx,h-12)
    ctx.stroke()
  }
}
new ResizeObserver(paint).observe(canvas)

import { opponent } from './opponent.ts'
import { hostBrag } from '../half-baked/host.ts'
import { splitAt } from '../half-baked/cake.ts'
import { judgeCut } from '../half-baked/scoring.ts'
import { judgeDuel } from '../half-baked/duel.ts'

let host = opponent(cake)
let cut = 0
let playing = true
let pointer: number | null = null
const hint = get('hint')
const instructions = () => matchMedia('(pointer:coarse)').matches ? 'Drag to aim. Lift to cut.' : 'Move to aim. Click to cut.'
hint.textContent = instructions()

function aim(value:number) {
  cut = Math.min(cake.width-1,Math.max(1,value))
  studio.frozen = true
  paint()
}
function point(e:PointerEvent) {
  const box = canvas.getBoundingClientRect()
  aim(Math.round(((e.clientX-box.left)*canvas.width/box.width-Number(canvas.dataset.ox))/Number(canvas.dataset.cell)))
  hint.textContent = e.pointerType==='touch' ? 'Drag to aim. Lift to cut.' : instructions()
}
canvas.onpointerdown = e => {
  if (!playing || !e.isPrimary || e.button!==0) return
  pointer = e.pointerId
  canvas.setPointerCapture(pointer)
  point(e)
}
canvas.onpointermove = canvas.onpointerenter = e => {
  if (playing && e.isPrimary && (pointer===e.pointerId || e.pointerType==='mouse')) point(e)
}
canvas.onpointerup = e => {
  if (pointer!==e.pointerId) return
  pointer = null
  if (playing) { point(e); submit() }
}
canvas.onpointercancel = () => { pointer=null }
canvas.onfocus = () => {
  if (playing && pointer===null && canvas.matches(':focus-visible')) {
    aim(1)
    hint.textContent = 'Arrow keys to aim. Enter to cut.'
  }
}
canvas.onkeydown = e => {
  if (!playing || pointer!==null) return
  const keys: Record<string,number> = {Home:1,End:cake.width-1,ArrowRight:cut+1,ArrowLeft:cut-1}
  if (e.key==='Enter'||e.key===' ') {
    e.preventDefault()
    if (cut) submit()
    else aim(1)
  } else if (Object.hasOwn(keys,e.key)) {
    e.preventDefault()
    aim(keys[e.key]!)
    hint.textContent = 'Arrow keys to aim. Enter to cut.'
  }
}
function submit() {
  playing = false
  const {left,right} = splitAt(cake,cut)
  const duel = judgeDuel(judgeCut(left,right),host.result)
  hint.textContent = duel.verdict
  get('host').textContent = hostBrag(cake.seed)
  paint()
}
