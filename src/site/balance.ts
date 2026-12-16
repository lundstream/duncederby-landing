import type { Cake } from '../half-baked/cake.ts'
import { drawEdible } from '../half-baked/painted-cake.ts'
import { cakeTransform } from '../half-baked/painted-geometry.ts'

// Cache the clipped frosting once, then carry each half to its own pan.
export function weigh(c:CanvasRenderingContext2D,cake:Cake,cut:number,cell:number,tilt:number) {
  const {width:w,height:h} = c.canvas
  const layer = document.createElement('canvas')
  layer.width = cake.width*cell
  layer.height = cake.height*cell
  drawEdible(layer.getContext('2d')!,cake,cakeTransform(cake,layer.width/2,layer.height/2,cell))
  const k = Math.min(w/440,h/380)
  const gold = c.createLinearGradient(0,0,0,h)
  gold.addColorStop(0,'#c5721c')
  gold.addColorStop(.5,'#fff6a0')
  gold.addColorStop(.84,'#e58a23')
  gold.addColorStop(1,'#ffec89')
  const line = (path:string,weight:number,fill=false) => {
    const p = new Path2D(path)
    c.lineWidth = k*weight
    c.strokeStyle = gold
    c.stroke(p)
    if (fill) { c.fillStyle=gold; c.fill(p) }
  }
  return (ms:number) => {
    c.clearRect(0,0,w,h)
    const move = Math.min(1,ms/540)
    const t = move*move*(3-2*move)
    const settle = Math.min(1,Math.max(0,(ms-540)/550))
    const offset = tilt*10*k*(1-Math.cos(settle*9)*(1-settle)**3)
    const pivot = h*.32
    c.lineCap = 'round'
    if (move>.42) {
      c.save()
      c.globalAlpha = Math.min(1,(move-.42)*3)
      line('M'+w/2+' '+pivot+'V'+h*.86,10)
      line('M'+w*.37+' '+h*.88+'H'+w*.63,14)
      line(`M${w*.25} ${pivot-offset} L${w*.75} ${pivot+offset}`,8)
      c.beginPath()
      c.arc(w/2,pivot,16*k,0,Math.PI*2)
      c.fillStyle = '#88241b'
      c.fill()
      c.lineWidth=6*k
      c.stroke()
      c.restore()
    }
    for (const side of [-1,1]) {
      const start = side<0?0:cut*cell
      const width = side<0?cut*cell:layer.width-start
      const x = w/2+side*w*.25
      const y = h*.72+offset*side
      const r = w*.205
      if (move>.42) {
        line(`M${x-r} ${y} L${x} ${pivot+offset*side} L${x+r} ${y}`,2)
        line(`M${x-r} ${y} Q${x} ${y+48*k} ${x+r} ${y}Z`,5,true)
      }
      const scale = 1-t*(1-Math.min(.39,w*.38/layer.width,h*.32/layer.height))
      const from = (w-layer.width)/2+start+side*Math.min(1,ms/145)*k*22
      c.drawImage(layer,start,0,width,layer.height,from*(1-t)+(x-width*scale/2)*t,
        (h-layer.height)/2*(1-t)+(y-layer.height*scale)*t,width*scale,layer.height*scale)
    }
  }
}
