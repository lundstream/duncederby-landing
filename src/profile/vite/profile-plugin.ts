/**
 * Vite plugin for the graphic profile.
 *
 * - `virtual:profile/tokens.css`: palettes and type scale as CSS custom properties, generated from
 *   palettes.ts and fonts.ts on every build, so CSS and TypeScript cannot drift apart.
 * - A blocking boot script, served as a same-origin file, that applies ?palette= and ?font= before
 *   first paint, plus the default data-palette and data-font attributes on <html>.
 */
import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'
import { DEFAULT_FONT, DEFAULT_PALETTE } from '../defaults.ts'
import { buildBootScript, buildTokensCss } from '../tokens.ts'

const TOKENS_ID = 'virtual:profile/tokens.css'
const RESOLVED_TOKENS_ID = `\0${TOKENS_ID}`

const shortHash = (text: string | Uint8Array): string => createHash('sha256').update(text).digest('hex').slice(0, 10)

export function profilePlugin(): Plugin {
  const boot = buildBootScript()
  const bootPath = `assets/profile-boot-${shortHash(boot)}.js`

  return {
    name: 'duncederby-profile',

    resolveId(id) {
      if (id === TOKENS_ID) return RESOLVED_TOKENS_ID
      return null
    },

    load(id) {
      if (id === RESOLVED_TOKENS_ID) return buildTokensCss()
      return null
    },

    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] === `/${bootPath}`) {
          res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
          res.end(boot)
          return
        }
        next()
      })
    },

    generateBundle() {
      this.emitFile({ type: 'asset', fileName: bootPath, source: boot })
    },

    transformIndexHtml: {
      // 'post': inject after Vite's own HTML pass, which would otherwise try to bundle the classic script.
      order: 'post',
      handler(html) {
        const withAttrs = html.replace(
          /<html lang="en">/,
          `<html lang="en" data-palette="${DEFAULT_PALETTE}" data-font="${DEFAULT_FONT}">`,
        )
        return {
          html: withAttrs,
          tags: [{ tag: 'script', attrs: { src: `/${bootPath}` }, injectTo: 'head-prepend' }],
        }
      },
    },
  }
}
