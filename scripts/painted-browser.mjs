import assert from 'node:assert/strict'
import { launch, sleep } from './lib/cdp.mjs'
import { opponent } from '../src/site/opponent.ts'
import { generateCake, bestCut } from '../src/half-baked/cake.ts'

export async function painted(base) {
  const page = await launch({reducedMotion:true})
  const {evaluate:read,send} = page
  const path = '.verify/painted-landing/'
  const seed = generateCake(4)
  const best = bestCut(seed).cut
  const tie = opponent(seed).cut
  const rect = "document.querySelector('#cake').getBoundingClientRect()"
  const winner = "document.querySelector('#demo').dataset.winner"
  const settle = async () => {
    await page.waitFor("document.querySelector('.painted')")
    await read('document.fonts.ready.then(()=>true)')
    await sleep(80)
  }
  async function size(width,height,dpr=1) {
    await send('Emulation.setTouchEmulationEnabled',{enabled:width<720,maxTouchPoints:3})
    await send('Emulation.setDeviceMetricsOverride',{width,height,mobile:width<720,deviceScaleFactor:dpr})
  }
  const go = () => page.goto(base+'/?cake='+Array(11).fill(4).join(','))
  const reset = () => read("document.querySelector('#again').click()")
  async function cut(column,expected,touch=false,animated=false) {
    const [x,y] = await read(`(()=>{const b=${rect}, c=document.querySelector('#cake')
      return [b.x+(+c.dataset.ox+${column}*c.dataset.cell)*b.width/c.width,b.y+b.height/2]})()`)
    if (touch) {
      await page.touch('touchStart',x+2,y)
      await page.touch('touchMove',x,y)
    } else await page.mouse('mouseMoved',x,y)
    assert.equal(await read("document.querySelector('#cake').dataset.cut"),String(column))
    if (touch) await page.touch('touchEnd')
    else {
      await page.mouse('mousePressed',x,y,'left')
      await page.mouse('mouseReleased',x,y,'left')
    }
    if (animated) {
      await sleep(900)
      assert.equal(await read(winner),undefined)
      assert.equal(await read(rect+'.y+'+rect+'.height/2'),y)
    }
    await page.waitFor(winner)
    assert.equal(await read(winner),expected)
    await sleep(55)
    assert.ok(await visible(['again','scores','wins','line','call','how']))
    assert.ok(await read(rect+".height >= document.querySelector('#demo').offsetHeight*.31"))
    assert.ok(await read("document.querySelector('#again').getBoundingClientRect().bottom < document.querySelector('#how').getBoundingClientRect().top"))
  }
  const visible = ids => read(`document.documentElement.scrollWidth<=innerWidth &&
    ${JSON.stringify(ids)}.every(id=>{const b=document.getElementById(id).getBoundingClientRect()
      return b.width && b.x>=0 && b.right<=innerWidth+0.1 && b.y>=0 && b.bottom<=innerHeight+0.1})`)
  try {
    await send('Network.setCacheDisabled',{cacheDisabled:true})
    for (const [width,height,dpr=1] of [[1920,1080],[1366,768],[1280,720],[360,800],[360,640],[360,700,2]]) {
      const touch = width<720
      await send('Network.clearBrowserCache')
      await page.setReducedMotion(false)
      await size(width,height,dpr)
      await go()
      await settle()
      const name = path+width+'x'+height
      const info = await read(`(()=>{const d=document.querySelector('#cake').dataset
        const entries=performance.getEntriesByType('resource')
        return [d.cols*d.cell/3,d.rows*d.cell/3,entries.concat(performance.getEntriesByType('navigation')).reduce((n,r)=>n+r.transferSize,0),entries.filter(r=>r.name.includes('/show/')).length,d.cut]})()`)
      console.log(width,height,'cake, transfer, art count, initial cut',info)
      assert.equal(info[4],'0')
      assert.ok(info[0]>=(width===1920?303:202) && info[1]>=(width===1920?240:160))
      assert.ok(info[2]<=(touch?250000:800000))
      assert.equal(info[3],touch?1:10)
      const shot = "document.querySelector('#demo').dataset.shot"
      const logo = "document.querySelector('#wordmark').getBoundingClientRect().width"
      const scroll = async fraction => {
        await read('scrollTo(0,innerHeight*'+fraction+')')
        await sleep(175)
      }
      await scroll(0)
      if (!touch) {
        assert.equal(await read(shot),'intro')
        assert.ok(await read("document.querySelector('#cake').inert"))
        const initial = await read(logo)
        await page.screenshot(name+'-intro.png')
        await scroll(.22)
        assert.ok(await read(logo)<initial)
        await page.screenshot(name+'-balance.png')
        await scroll(width===1366 ? 300/height : .35)
        await page.waitFor(shot+"==='play'")
        await sleep(220)
        assert.ok(await read(logo)<initial*.6)
        assert.ok(await read(rect+".bottom<=document.querySelector('#hint').getBoundingClientRect().top+1"))
        await page.screenshot(name+'-settled.png')
        await scroll(0)
        assert.equal(await read(logo),initial)
        await page.mouse('mousePressed',width*.13,height*.36,'left')
        await page.mouse('mouseReleased',width*.13,height*.36,'left')
        await page.waitFor(shot+"==='play'")
        await sleep(180)
      } else {
        assert.equal(await read('scrollY'),0)
        assert.equal(await read("document.querySelector('#cake').inert"),false)
      }
      assert.equal(await read(shot),'play')
      assert.equal(await read(winner),undefined)
      assert.ok(await visible(['cake','demo-title','host','hint','how']))
      await page.screenshot(name+'-first.png')
      await cut(best,'you',touch,true)
      await page.screenshot(name+'-win.png')
      await page.setReducedMotion(true)
      await sleep(130)
      await reset()
      if (width===1920) await page.screenshot(name+'-full.png',{x:0,y:0,width,height:await read('document.documentElement.scrollHeight')})
      await sleep(90)
      await cut(12,'host',touch)
      await page.screenshot(name+'-loss.png')
    }
    await size(1366,768)
    await send('Page.reload',{ignoreCache:true})
    await sleep(500)
    await settle()
    assert.equal(await read(winner),undefined)
    await read("document.querySelector('#cake').focus()")
    await page.key('Home')
    assert.equal(await read("document.querySelector('#cake').dataset.cut"),'1')
    await page.key('ArrowRight')
    assert.equal(await read("document.querySelector('#cake').dataset.cut"),'2')
    await page.key('Enter')
    await page.waitFor(winner)
    for (let i=1;i<10;i++) {
      await reset()
      await sleep(70)
      await cut(i===1?tie:best,i===1?'tie':'you')
    }
    assert.equal(await read("document.querySelector('#wins').getAttribute('aria-label')"),'Wins this visit. You 8, Host 1.')
    for (const width of [...Array.from({length:21},(_,i)=>320+i*80),719,721,479,481,959,961]) {
      const height = width<720 ? 640 : 800
      await size(width,height)
      await go()
      await settle()
      assert.ok(await visible(['cake','demo-title','host','hint','how',...(width<720?[]:['judge'])]),'layout '+width)
      await cut(best,'you',width<720)
    }
    // Tall windows should reach the next section instead of stretching the actors apart.
    for (const [width,height] of [[1335,2286],[720,1080],[1920,740]]) {
      await size(width,height)
      await go()
      await settle()
      assert.ok(await visible(['host','judge','demo-title','cake','hint']))
      assert.ok(await read("document.querySelector('#demo').offsetHeight <= Math.max(540,innerWidth*.72+1)"))
      await cut(best,'you')
      await page.screenshot(path+width+'x'+height+'-review.png')
    }
    await page.setReducedMotion(false)
    await read('scrollTo(0,innerHeight*.86)')
    await sleep(140)
    const position = id => read("document.querySelector('#"+id+"').getBoundingClientRect().top")
    assert.ok(await position('room') > await position('studio'))
    assert.ok(await position('crowd') < await position('studio'))
    await page.setReducedMotion(true)
    await sleep(150)
    assert.equal(await position('room'),await position('crowd'))
    await read('scrollTo(0,document.documentElement.scrollHeight)')
    await sleep(100)
    assert.ok(await read("document.querySelector('#closing').width===innerWidth"))
    await page.screenshot(path+'closing.png')
    await read("document.querySelector('.invite a').click()")
    await sleep(150)
    assert.equal(await read('scrollY'),0)
    assert.deepEqual(page.errors,[])
    assert.ok(page.requests.every(url=>!url.startsWith('http') || new URL(url).origin===new URL(base).origin))
    await send('Network.setBlockedURLs',{urls:['*presenter-nervous*','*presenter-defeated*','*judge-raised*','*cap-d*']})
    await go()
    await settle()
    assert.ok(await read("document.querySelector('#demo').classList.contains('painted')"))
    await send('Network.setBlockedURLs',{urls:['*.avif']})
    await go()
    await settle()
    await size(360,640)
    await send('Network.setBlockedURLs',{urls:['*/show/*']})
    await go()
    assert.ok(!await read("!!document.querySelector('.painted')"))
    await cut(best,'you',true)
    console.log('PASS painted duel, sweep, inputs, tally, reload, WebP and plain board')
  } finally { await page.close() }
}
