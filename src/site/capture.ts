import '../profile/style.ts'
import './site.css'
import './capture.css'
import { PixelStage } from '../profile/pixel-stage.ts'
import { clearTextCache, redrawWhenFontsLoad } from '../profile/pixel-text.ts'
import { currentFont, currentPalette, currentTheme, fontReady, initTheme, onThemeChange, themeSearch } from '../profile/theme.ts'
import { drawHostRevealMock } from './mocks.ts'

initTheme()

const host = document.getElementById('capture-stage') as HTMLElement
const status = document.getElementById('capture-status') as HTMLElement
const stage = new PixelStage(host, { width: 320, height: 180, mode: { kind: 'fixed', cssScale: 4 } })
stage.canvas.setAttribute('role', 'img')
stage.canvas.setAttribute('aria-label', 'Host stage at 1280 by 720: the host cut 81/19, the scale tips far to the left. Score: Host 1, Chat 2.')

const draw = (): void => {
  drawHostRevealMock(stage.ctx, currentPalette(), currentFont())
  stage.present()
  const c = stage.choice
  const ratio = window.devicePixelRatio || 1
  status.textContent = c.exact
    ? `Rendering at 4x: ${c.cssWidth} x ${c.cssHeight} CSS px = ${c.backingWidth} x ${c.backingHeight} device px (${c.deviceScale} per virtual pixel). Pixel-exact.`
    : `Rendering at 4x: ${c.cssWidth} x ${c.cssHeight} CSS px, but the display scale (${ratio}x) gives ${c.deviceScale.toFixed(2)} device px per virtual pixel, so it is not pixel-exact. Set browser zoom to 100% on an unscaled display for a pixel-exact capture.`
  const back = document.getElementById('back-link') as HTMLAnchorElement
  back.href = `../${themeSearch(currentTheme())}`
}

draw()
window.addEventListener('resize', draw)
onThemeChange(draw)
void fontReady().then(() => {
  clearTextCache()
  draw()
})
redrawWhenFontsLoad(draw)
