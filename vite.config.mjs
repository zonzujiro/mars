import { defineConfig } from 'vite'
import { resolve } from 'node:path'

// Keep distribution and preview paths relative to the repository root.
export default defineConfig(({ isPreview }) =>
  isPreview
    ? {}
    : {
        root: 'apps/pda',
        build: { outDir: resolve('dist'), emptyOutDir: true },
        server: {
          fs: {
            allow: [
              resolve('apps/pda'),
              resolve('packages'),
              resolve('node_modules'),
              resolve('pack-key.json')
            ]
          }
        },
        resolve: { alias: { '/domain/': resolve('packages/game-domain') + '/' } }
      }
)
