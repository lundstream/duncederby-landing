type Presenter = 'smug' | 'nervous' | 'defeated'
const layers = ['studio','foreground','presenter-smug','presenter-nervous','presenter-defeated',
  'judge-unimpressed','judge-raised','gavel','cap-d','logo']

async function load(name: string) {
  const img = new Image()
  img.src = '/show/' + name + '.avif'
  try { await img.decode() } catch {
    img.src = '/show/' + name + '.webp'
    await img.decode()
  }
  return img
}

// Install an entire shot atomically. Once aiming begins, hold even a plain board until reset.
export class Studio {
  presenter: Presenter = 'smug'
  raised = false
  done = false
  frozen = false
  private ready = false
  private installed = false
  private images: Record<string, HTMLImageElement> = {}
  private key = ''
  constructor(private canvas: HTMLCanvasElement) {
    new ResizeObserver(() => this.fit()).observe(canvas)
  }

  private fit() {
    const key = innerWidth >= 720 ? 'wide' : innerWidth * devicePixelRatio <= 480 ? '480' : '960'
    if (key !== this.key) {
      if (this.done) this.frozen = false
      this.key = key
      this.installed = this.ready = false
      this.canvas.parentElement!.classList.remove('painted')
      const names = key === 'wide' ? layers : ['header-' + key]
      void Promise.all(names.map(load)).then(images => {
        if (key !== this.key) return
        this.images = Object.fromEntries(names.map((name,i) => [name, images[i]!]))
        this.ready = true
        this.draw()
      }).catch(() => {}) // Keep the text board.
    }
    this.draw()
  }

  draw(angle = 0) {
    const c = this.canvas
    const ratio = innerWidth<720 ? Math.min(devicePixelRatio,2) : 1
    const w = c.width = Math.round(c.clientWidth*ratio), h = c.height = Math.round(c.clientHeight*ratio)
    if (!this.ready || (!this.installed && this.frozen)) return
    this.installed = true
    c.parentElement!.classList.add('painted')
    const ctx = c.getContext('2d')!
    const art = (name:string) => this.images[name]!
    const put = (name:string,x:number,y:number,width:number) => {
      const i = art(name)
      ctx.drawImage(i,x,y,width,width*i.height/i.width)
    }
    const lost = this.presenter === 'defeated'
    if (this.key !== 'wide') {
      const width = Math.min(w,h*2.4)
      const sheet = art('header-'+this.key)
      const sw = sheet.width, sh = sheet.height/2, scale = width/sw
      ctx.translate((w-width)/2,0)
      ctx.scale(scale,scale)
      ctx.drawImage(sheet,0,0,sw,sh,0,0,sw,sh)
      const replace = (x:number,length:number) =>
        ctx.drawImage(sheet,x,sh,length,sh,x,0,length,sh)
      if (lost) replace(0,Math.floor(sw*.34))
      const right = Math.floor(sw*.65)
      if (this.raised) replace(right,sw-right)
      const unit = sw*.4/1254
      ctx.translate(sw*.638+334*unit,sh*.085+717*unit)
      ctx.rotate(angle)
      ctx.drawImage(sheet,sw/2,sh,sw/8,Math.round(sw/8*305/330),
        -244*unit,-287*unit,330*unit,305*unit)
      return
    }
    const back = Math.max(w,h*1942/809)
    put('studio',(w-back)/2,0,back)
    const size = Math.min(w*.354,h*.68)
    const actor = (x:number,y:number,s:number) => {
      put('presenter-'+this.presenter,x,y,s)
      if (lost) put('cap-d',x+s*.225,y-s*.236,s*.216)
    }
    actor(w*.164-size*.46,h*(lost ? .199 : .117),size)
    const j = size*1.03, x = w*.82-j*.50, y = h*.138
    put(this.raised?'judge-raised':'judge-unimpressed',x,y,j)
    ctx.save()
    ctx.translate(x+334*j/1254,y+717*j/1254)
    ctx.rotate(angle)
    put('gavel',-244*j/1254,-287*j/1254,330*j/1254)
    ctx.restore()
    const fade = ctx.createLinearGradient(0,.52*h,0,.91*h)
    fade.addColorStop(0,'transparent')
    fade.addColorStop(1,'#051719')
    ctx.fillStyle = fade
    ctx.fillRect(0,.52*h,w,h*.48)
    const f = Math.min(w,2.1*h)/2172, top = h-724*f
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(116*f,top+197*f)
    ctx.lineTo(245*f,top+222*f)
    ctx.lineTo(235*f,top+328*f)
    ctx.lineTo(105*f,top+306*f)
    ctx.clip()
    ctx.fillStyle = '#164238'
    ctx.fillRect(0,0,w,h)
    actor((lost?122:99)*f,top+(lost?241:205)*f,(lost?126:174)*f)
    ctx.restore()
    put('foreground',0,top,2172*f)
    const logo = Math.min(w*.225,h*.33)*(this.done ? .4 : 1)
    put('logo',(w-logo)/2,h*.026,logo)
  }
}
