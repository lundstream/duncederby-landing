import '../profile/style.ts'
import './site.css'
import './landing.css'
import { mountGrid } from '../profile/sprite-view.ts'
import { initTheme } from '../profile/theme.ts'
import { GAME_ICONS, isGameIconId } from './game-icons.ts'
import { Studio } from './studio.ts'
import { generateCake } from '../half-baked/cake.ts'
import { drawPaintedCake } from '../half-baked/painted-cake.ts'
import { cakeTransform, plateRadii } from '../half-baked/painted-geometry.ts'
import { opponent } from './opponent.ts'
import { hostBrag } from '../half-baked/host.ts'
import { splitAt } from '../half-baked/cake.ts'
import { judgeCut } from '../half-baked/scoring.ts'
import { judgeDuel } from '../half-baked/duel.ts'
import { weigh } from './balance.ts'
import { Tally, tallyStrokes, tallyText, showsFigures } from './tally.ts'
import { splits } from './splits.ts'

initTheme()
for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) {
  const id = el.dataset.icon
  if (isGameIconId(id)) mountGrid(el, GAME_ICONS[id], { mode: () => ({ kind: 'fit', maxCssScale: 3 }) })
}

const get = (id:string) => document.getElementById(id)!
const studio = new Studio(get('studio') as HTMLCanvasElement)
studio.draw()



const seeds = new URLSearchParams(location.search).get('cake')?.split(',').map(Number).filter(Number.isSafeInteger) ?? []
const next = () => generateCake(seeds.shift() ?? crypto.getRandomValues(new Uint32Array(1))[0]!)
let cake = next()
const canvas = get('cake') as HTMLCanvasElement
const ctx = canvas.getContext('2d')!
function paint() {
  if (studio.done) return
  const box = canvas.getBoundingClientRect()
  const {a,b} = plateRadii(cake)
  const cell = Math.max(1,Math.floor(Math.min(box.width/(2*a+5),box.height/(2*b+9))*3))
  const w = Math.round(box.width*3), h = Math.round(box.height*3)
  if (canvas.width!==w || canvas.height!==h) {
    canvas.width = w
    canvas.height = h
  }
  ctx.clearRect(0,0,w,h)
  ctx.setLineDash([])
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
canvas.onpointerenter = e => {
  if (playing && e.pointerType==='mouse' && (e.movementX || e.movementY)) point(e)
}
canvas.onpointermove = e => {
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


const tally = new Tally()
const again = get('again')
const board = get('demo')
function submit() {
  playing = false
  depth()
  canvas.tabIndex = -1
  ;(get('how') as HTMLDetailsElement).open = false
  const {left,right} = splitAt(cake,cut)
  const duel = judgeDuel(judgeCut(left,right),host.result)
  const win = duel.winner==='you', loss = duel.winner==='host'
  hint.textContent = cut===host.cut ? 'You picked the same line.' : 'Solid line is yours. Dashes are his.'
  studio.presenter = 'nervous'
  studio.raised = [duel.you,duel.host].some(r=>Math.max(r.left,r.right)*5>r.total*4)
  studio.draw()
  paint()
  const draw = weigh(ctx,cake,cut,Number(canvas.dataset.cell),duel.you.tilt)
  const start = performance.now()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function frame(now:number) {
    const ms = reduced.matches ? 2300 : now-start
    if (ms<2300) {
      if (ms>=650) draw(ms-650)
      if (ms>=2000) studio.draw(.5*Math.sin(Math.PI*(ms-2000)/300))
      requestAnimationFrame(frame)
      return
    }
    // Give the settled pieces the same proportions on tall and wide screens.
    const finalCell = Number(canvas.dataset.cell)
    canvas.width = 1200
    canvas.height = 900
    weigh(ctx,cake,cut,finalCell,duel.you.tilt)(1200)
    tally.record(duel.winner)
    const result = splits(duel)
    for (const who of ['you','host'] as const) {
      get(who+'-split').textContent = result[who]
      const marks = get(who+'-marks') as HTMLCanvasElement
      const pen = marks.getContext('2d')!
      pen.clearRect(0,0,240,48)
      pen.strokeStyle = pen.fillStyle = '#fff4cd'
      pen.lineWidth = 6
      pen.lineCap = 'round'
      const strokes = tallyStrokes(tally[who])
      const offset = 120-Math.max(0,...strokes.map(s=>s[2]))*2.5
      if (showsFigures(tally.score) || !strokes.length) {
        pen.font = '48px "Jersey 10"'
        pen.textAlign = 'center'
        pen.fillText(String(tally[who]),120,40)
      } else for (const [a,b,x,y] of strokes) {
        pen.beginPath()
        pen.moveTo(offset+a*5+2,b*5+4)
        pen.lineTo(offset+x*5-2,y*5+4)
        pen.stroke()
      }
    }
    get('wins').setAttribute('aria-label','Wins this visit. '+tallyText(tally.score))
    get('call').textContent = win?'YOU WIN':loss?'HOST WINS':'DEAD HEAT'
    get('line').textContent = (duel.winner ? duel.verdict : 'Same distance from half.') + result.note
    get('host').textContent = win?'I demand a recount.':loss?'Told you.':'Beginner’s luck.'
    get('judge').textContent = studio.raised?'Really?':win?'Hand him the cap.':loss?'Fair and square.':'Too close to call.'
    again.textContent = win?'Make him do it again':loss?'Rematch':'Settle it'
    studio.done = true
    studio.presenter = win?'defeated':'smug'
    board.dataset.winner = duel.winner ?? 'tie'
    board.classList.add('done')
    depth()
    studio.draw()
    if (document.activeElement===canvas) again.focus({preventScroll:true})
  }
  frame(start)
}

again.onclick = () => {
  const keyboard = again.matches(':focus-visible')
  cake = next()
  host = opponent(cake)
  cut = 0
  playing = true
  canvas.tabIndex = 0
  studio.presenter = 'smug'
  ;(get('how') as HTMLDetailsElement).open = false
  studio.done = studio.raised = studio.frozen = false
  delete board.dataset.winner
  board.classList.remove('done')
  showGame()
  get('host').textContent = hostBrag(cake.seed)
  get('judge').textContent = 'One cut. Closest wins.'
  hint.textContent = instructions()
  studio.draw()
  paint()
  if (keyboard) canvas.focus({preventScroll:true})
}

// The wrapper supplies natural scroll distance. Only the scenery moves after the reveal.
const opening = get('opening')
const room = get('room')
const crowd = get('crowd')
const closing = get('closing') as HTMLCanvasElement
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const enter = get('enter')
const mark = get('wordmark')
const scales = get('balance')
const label = get('tagline')

const travel = () => Math.max(0,opening.offsetHeight-board.offsetHeight)
const revealEnd = () => travel()*.71
const clamp = (x:number) => Math.min(1,Math.max(0,x))
const ease = (x:number) => x*x*(3-2*x)
let pending = false

function depth() {
  pending = false
  const wide = innerWidth >= 720
  const h = board.offsetHeight, w = board.offsetWidth
  const length = travel()
  const progress = !length || !playing ? 1 : clamp(scrollY/revealEnd())
  const p = ease(progress), intro = 1-p
  const y = motion.matches || !wide ? 0 : Math.min(Math.max(0,scrollY-length),h)
  const targetWidth = Math.min(w*.225,h*.33)*(studio.done ? .4 : 1)
  const targetTop = h*.026
  const size = mark.offsetWidth || 1
  const start = h*.33-size*.315
  const arriving = progress<1
  const title = get('demo-title')
  const opacity = ease(clamp((progress-.65)/.35))
  const rise = ease(clamp((progress-.51)/.49))

  board.classList.toggle('opening',arriving)
  board.classList.toggle('weighing',!playing)
  canvas.inert = arriving
  board.dataset.shot = arriving ? 'intro' : 'play'
  enter.hidden = progress>=.5
  enter.style.opacity = String(clamp(1-progress*2))
  mark.style.translate = '0 '+(start*intro+targetTop*p)+'px'
  mark.style.transform = 'translateX(-50%) scale('+(intro+targetWidth/size*p)+')'
  get('demo').querySelector<HTMLElement>('.brand')!.style.translate = '0 '+h*.25*intro+'px'
  label.style.translate = '0 '+(wide ? (start+size*.63+h*.025-h*.24)*intro : 0)+'px'
  label.style.transform = 'translateX(-50%) scale('+(1+(wide ? .26 : 0)*intro)+')'
  label.style.opacity = String(wide ? 1-.16*p : clamp(1-progress*2))
  studio.frame(intro)
  room.style.transform = 'translateX(-50%) scale('+(1+.11*intro)+')'
  room.style.translate = '0 '+Math.round(y*.32)+'px'
  crowd.style.translate = '0 '+Math.round(-Math.min(y*.17,h*.11)-h*.052*intro)+'px'
  for (const element of [title,hint,get('judge'),get('host')]) {
    element.style.opacity = String(opacity)
    element.style.translate = '0 '+(1-opacity)*h*.06+'px'
  }
  if (arriving) hint.style.opacity = '0'
  canvas.style.opacity = String(rise)
  canvas.style.translate = '0 '+(1-rise)*h*.59+'px'
  scales.style.translate = '0 '+(1-ease(clamp((progress-.09)/.54)))*h*.64+'px'
  scales.style.opacity = String(1-rise)
  const distance = document.documentElement.scrollHeight-innerHeight-scrollY
  closing.style.translate = '0 '+Math.round(motion.matches ? 0 : Math.min(90,Math.max(0,distance)*.22))+'px'
}

function scheduleDepth() {
  if (!pending) requestAnimationFrame(depth)
  pending = true
}
let settleTimer = 0
function showGame(animate = false) {
  clearTimeout(settleTimer)
  scrollTo({top:Math.ceil(travel()*.8), behavior:animate && !motion.matches ? 'smooth' : 'instant'})
  depth()
}
for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href="#demo"]')) {
  link.onclick = event => {
    event.preventDefault()
    showGame(link===enter && event.detail!==0)
    if (event.detail===0) (playing ? canvas : again).focus({preventScroll:true})
  }
}
// Settle only inside the reveal, never pull a reader back from the sections below.
function onScroll() {
  scheduleDepth()
  clearTimeout(settleTimer)
  if (playing && scrollY>0 && scrollY<revealEnd()) {
    settleTimer = window.setTimeout(() => {
      const finish = revealEnd()
      if (playing && scrollY>=finish/2 && scrollY<finish) showGame(true)
    },160)
  }
}
board.addEventListener('click', event => {
  if (board.classList.contains('opening') && !(event.target as Element).closest('a')) showGame(true)
})
addEventListener('scroll',onScroll,{passive:true})
addEventListener('resize',onScroll)
motion.addEventListener('change',scheduleDepth)
new ResizeObserver(scheduleDepth).observe(board)
if (location.hash==='#demo') showGame()
else depth()
const narrow = matchMedia('(width < 720px)')
const ending = new IntersectionObserver(entries => {
  if (!entries.some(entry=>entry.isIntersecting) || !narrow.matches) return
  const img = new Image()
  img.src = '/show/closing.avif'
  void img.decode().catch(() => {
    img.src = '/show/closing.webp'
    return img.decode()
  }).then(() => {
    if (!narrow.matches) return
    closing.width = img.width
    closing.height = img.height
    closing.getContext('2d')!.drawImage(img,0,0)
    ending.unobserve(closing)
  }).catch(() => {})
})
ending.observe(closing)
narrow.addEventListener('change',()=> {
  ending.unobserve(closing)
  ending.observe(closing)
})
