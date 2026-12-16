type Presenter = 'smug' | 'nervous' | 'defeated'
const layers = ['studio','foreground','presenter-smug','judge-unimpressed','gavel','logo']
const reactions = ['presenter-nervous','presenter-defeated','judge-raised','cap-d']

async function load(name: string) {
  const img = new Image()
  img.fetchPriority = reactions.includes(name) ? 'low' : 'high'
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

  // A slow or missing reaction must never hold up the opening or replace the board mid-cut.
  private loadReactions() {
    const current = this.images
    for (const name of reactions) {
      void load(name).then(image => {
        if (this.images !== current || this.key !== 'wide') return
        current[name] = image
        if (this.done) this.draw()
      }).catch(() => {}) // Keep the available pose.
    }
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
        if (key === 'wide') this.loadReactions()
      }).catch(() => {}) // Keep the text board.
    }
    this.draw()
  }

  private intro = 0
  frame(intro:number) {
    if (this.intro === intro) return
    this.intro = intro
    if (this.installed && this.key==='wide') this.draw(0,true)
  }

  draw(angle = 0, castOnly = false) {
    const c = this.canvas
    const ratio = innerWidth<720 ? Math.min(devicePixelRatio,2) : 1
    const w = c.width = Math.round(c.clientWidth*ratio), h = c.height = Math.round(c.clientHeight*ratio)
    if (!this.ready || (!this.installed && this.frozen)) return
    this.installed = true
    c.parentElement!.classList.add('painted')
    let ctx = c.getContext('2d')!
    const art = (name:string) => this.images[name]!
    const put = (name:string,x:number,y:number,width:number) => {
      const i = art(name)
      ctx.drawImage(i,x,y,width,width*i.height/i.width)
    }
    const mark = document.getElementById('wordmark') as HTMLCanvasElement
    const lost = this.presenter === 'defeated'
    if (this.key !== 'wide') {
      const width = Math.min(w,h*2.4)
      const sheet = art('header-'+this.key)
      const sw = sheet.width, sh = sw*5/12, scale = width/sw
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
    const cast = ctx
    const layer = (id:string) => {
      const surface = document.getElementById(id) as HTMLCanvasElement
      surface.width = w
      surface.height = h
      return surface.getContext('2d')!
    }
    if (!angle && !castOnly) {
      ctx = layer('room')
      const back = Math.max(w,h*1942/809)
      put('studio',(w-back)/2,0,back)
    }
    ctx = cast
    const size = Math.min(w*.354,h*.68)
    const actor = (x:number,y:number,s:number) => {
      const pose = 'presenter-'+this.presenter
      if (lost && !this.images[pose]) return
      put(this.images[pose] ? pose : 'presenter-smug',x,y,s)
      if (lost && this.images['cap-d']) put('cap-d',x+s*.225,y-s*.236,s*.216)
    }
    const shift = this.intro*size
    const figure = size-shift*.12
    actor(w*.164-size*.46+shift*.055,h*(lost ? .199 : .117)+shift*.105,figure)
    const j = figure*1.03, x = w*.82-j*.50+shift*.026, y = h*.138+shift*.105
    put(this.raised && this.images['judge-raised']?'judge-raised':'judge-unimpressed',x,y,j)
    ctx.save()
    ctx.translate(x+334*j/1254,y+717*j/1254)
    ctx.rotate(angle)
    put('gavel',-244*j/1254,-287*j/1254,330*j/1254)
    ctx.restore()
    // Solid walnut and brass stage lip hides the cropped portraits at every aspect ratio.
    const rail = Math.floor(h*.117+size*.92)
    const wood = ctx.createLinearGradient(0,rail,0,h)
    wood.addColorStop(0,'#2d100f')
    wood.addColorStop(.08,'#71351d')
    wood.addColorStop(.14,'#321a12')
    wood.addColorStop(.36,'#16191a')
    wood.addColorStop(.68,'#051719')
    ctx.fillStyle = wood
    ctx.fillRect(0,rail,w,h-rail)
    const brass = ctx.createLinearGradient(0,0,w,0)
    for (const [stop,color] of [[0,'#492014'],[.16,'#f8ae42'],[.34,'#88401b'],[.5,'#ffce65'],[.66,'#88401b'],[.84,'#f8ae42'],[1,'#492014']] as const)
      brass.addColorStop(stop,color)
    ctx.fillStyle = brass
    ctx.fillRect(0,rail,w,Math.max(2,size*.009))
    ctx.fillRect(0,rail+size*.036,w,Math.max(1,size*.004))
    // Shade the central span without dimming the figures on either side.
    const inset = ctx.createLinearGradient(w*.27,0,w*.73,0)
    inset.addColorStop(0,'transparent')
    inset.addColorStop(.21,'#051719')
    inset.addColorStop(.79,'#051719')
    inset.addColorStop(1,'transparent')
    ctx.fillStyle = inset
    ctx.fillRect(0,rail,w,h-rail)
    if (angle || castOnly) return
    const logo = art('logo')
    mark.width = logo.width
    mark.height = logo.height
    mark.getContext('2d')!.drawImage(logo,0,0)
    ctx = layer('crowd')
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
    // On wide windows keep both wings at native proportions. Only the distant middle
    // of the audience spans the extra space, never the camera or the waving arms.
    const front = art('foreground')
    const wing = Math.min(w/2,2172*f*.45)
    const strip = (from:number,to:number,left:number,right:number) => {
      ctx.drawImage(front,front.width*from,0,front.width*(to-from),front.height,
        left,top,right-left,724*f)
    }
    strip(0,.45,0,wing)
    strip(.45,.55,wing,w-wing)
    strip(.55,1,w-wing,w)
    // Reuse the registered feed in the closing shot, including the loser's cap.
    const audience = ctx.canvas
    const end = document.getElementById('closing') as HTMLCanvasElement
    end.width = w
    end.height = Math.round(w*.42)
    ctx = end.getContext('2d')!
    put('studio',0,0,w)
    ctx.fillStyle = 'rgba(0,20,20,.48)'
    ctx.fillRect(0,0,w,end.height)
    ctx.drawImage(audience,0,top,w,724*f,0,end.height-724*f,w,724*f)
  }
}
