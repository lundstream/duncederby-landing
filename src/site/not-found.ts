import '../profile/style.ts'
import './site.css'
import './not-found.css'
import { mountSprite } from '../profile/sprite-view.ts'
import { initTheme } from '../profile/theme.ts'

initTheme()
const art = document.getElementById('not-found-art')
if (art) mountSprite(art, 'brain-cell-cracked', { mode: { kind: 'fit', maxCssScale: 6 } })
