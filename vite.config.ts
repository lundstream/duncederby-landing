import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { profilePlugin } from './src/profile/vite/profile-plugin.ts'
import { COVER } from './src/site/social.ts'
import { landingContentPlugin } from './src/site/vite/landing-content.ts'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  // The site's social preview is the committed cover illustration (src/site/social.ts).
  plugins: [profilePlugin({ socialImage: { source: COVER.derived, fileName: COVER.fileName } }), landingContentPlugin()],
  // `host: true` listens on all interfaces so a phone on the same network can open the dev server.
  server: { host: true, port: 5173, strictPort: true },
  preview: { host: true, port: 4173, strictPort: true },
  build: {
    target: 'es2022',
    // Every browser that runs ES2022 modules supports <link rel="modulepreload">; skip the polyfill file.
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: {
        main: `${root}index.html`,
        styleguide: `${root}styleguide/index.html`,
        capture: `${root}styleguide/capture/index.html`,
        notFound: `${root}404.html`,
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
