/**
 * Vite plugin for the graphic profile.
 *
 * - `virtual:profile/tokens.css`: palettes and type scale as CSS custom properties, generated from
 *   palettes.ts and fonts.ts on every build, so CSS and TypeScript cannot drift apart.
 * - A blocking boot script, served as a same-origin file, that applies ?palette= and ?font= before
 *   first paint, plus the default data-palette and data-font attributes on <html>.
 * - `virtual:profile/sprite-overrides`: replacement PNGs from assets/sprites/, validated against
 *   the source palette and turned into role grids. An invalid PNG stops the build.
 * - favicon.ico, apple-touch-icon.png and social-preview.png, generated from the sprites in the
 *   default palette. With the `socialImage` option a committed file is published instead of the
 *   generated social-preview.png (a site's own cover art).
 * - `%SITE_URL%` in HTML is replaced with $SITE_URL (default https://duncederby.com), for the
 *   absolute URLs that Open Graph needs; `%THEME_COLOR%` with the default palette's background.
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'
import { DEFAULT_FONT, DEFAULT_PALETTE } from '../defaults.ts'
import { PALETTES } from '../palettes.ts'
import { buildBootScript, buildTokensCss } from '../tokens.ts'
import { buildBrandImages, type BrandImage } from './brand-images.ts'
import { OVERRIDE_DIR, loadSpriteOverrides, overridesModuleSource } from './sprite-overrides.ts'

const TOKENS_ID = 'virtual:profile/tokens.css'
const RESOLVED_TOKENS_ID = `\0${TOKENS_ID}`
const OVERRIDES_ID = 'virtual:profile/sprite-overrides'
const RESOLVED_OVERRIDES_ID = `\0${OVERRIDES_ID}`
const DEFAULT_SITE_URL = 'https://duncederby.com'

const shortHash = (text: string | Uint8Array): string => createHash('sha256').update(text).digest('hex').slice(0, 10)

export interface ProfilePluginOptions {
  /**
   * A committed PNG (path from the project root) to publish as the social preview under
   * `fileName`, instead of the generated social-preview.png. A missing file stops the build.
   */
  socialImage?: { source: string; fileName: string }
}

export function profilePlugin(options: ProfilePluginOptions = {}): Plugin {
  const boot = buildBootScript()
  const bootPath = `assets/profile-boot-${shortHash(boot)}.js`
  const siteUrl = (process.env.SITE_URL ?? DEFAULT_SITE_URL).replace(/\/+$/, '')
  let root = process.cwd()

  const brandImages = (): BrandImage[] => {
    const social = options.socialImage
    const images = buildBrandImages(loadSpriteOverrides(root).grids, { social: !social })
    if (social) {
      for (const image of images) image.data = readFileSync(resolve(root, 'public/show', image.fileName))
      const file = resolve(root, social.source)
      if (!existsSync(file)) throw new Error(`The social image ${social.source} is missing`)
      images.push({ fileName: social.fileName, contentType: 'image/png', data: readFileSync(file) })
    }
    return images
  }
  const brandNames = ['favicon.ico', 'apple-touch-icon.png', options.socialImage ? options.socialImage.fileName : 'social-preview.png']

  return {
    name: 'duncederby-profile',

    configResolved(config: ResolvedConfig) {
      root = config.root
    },

    buildStart() {
      // Validate replacement PNGs up front, so a bad file fails the build even if no page imports it.
      loadSpriteOverrides(root)
    },

    resolveId(id) {
      if (id === TOKENS_ID) return RESOLVED_TOKENS_ID
      if (id === OVERRIDES_ID) return RESOLVED_OVERRIDES_ID
      return null
    },

    load(id) {
      if (id === RESOLVED_TOKENS_ID) return buildTokensCss()
      if (id === RESOLVED_OVERRIDES_ID) {
        const { grids, files } = loadSpriteOverrides(root)
        for (const f of files) this.addWatchFile(f)
        return overridesModuleSource(grids)
      }
      return null
    },

    configureServer(server) {
      const dir = resolve(root, OVERRIDE_DIR)
      server.watcher.add(dir)
      const onChange = (file: string): void => {
        if (!resolve(file).startsWith(dir)) return
        const mod = server.moduleGraph.getModuleById(RESOLVED_OVERRIDES_ID)
        if (mod) server.moduleGraph.invalidateModule(mod)
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('add', onChange)
      server.watcher.on('change', onChange)
      server.watcher.on('unlink', onChange)

      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        if (path === `/${bootPath}`) {
          res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
          res.end(boot)
          return
        }
        const name = path.replace(/^\//, '')
        if (brandNames.includes(name)) {
          try {
            const image = brandImages().find((b) => b.fileName === name)
            if (image) {
              res.setHeader('Content-Type', image.contentType)
              res.end(image.data)
              return
            }
          } catch (e) {
            next(e)
            return
          }
        }
        next()
      })
    },

    generateBundle() {
      this.emitFile({ type: 'asset', fileName: bootPath, source: boot })
      for (const image of brandImages()) this.emitFile({ type: 'asset', fileName: image.fileName, source: image.data })
    },

    transformIndexHtml: {
      // 'post': inject after Vite's own HTML pass, which would otherwise try to bundle the classic script.
      order: 'post',
      handler(html) {
        // A page may fix its palette (<html lang="en" data-palette-fixed="chalkboard">).
        const withAttrs = html
          .replace(/<html lang="en"([^>]*)>/, (_, attrs: string) => {
            const fixed = /data-palette-fixed="([a-z-]+)"/.exec(attrs)?.[1]
            const palette = fixed && fixed in PALETTES ? fixed : DEFAULT_PALETTE
            return `<html lang="en"${attrs} data-palette="${palette}" data-font="${DEFAULT_FONT}">`
          })
          .replaceAll('%SITE_URL%', siteUrl)
          .replaceAll('%THEME_COLOR%', PALETTES[DEFAULT_PALETTE].colors.bg)
        return {
          html: withAttrs,
          tags: [{ tag: 'script', attrs: { src: `/${bootPath}` }, injectTo: 'head-prepend' }],
        }
      },
    },
  }
}
