import { build } from 'vite'

export async function bundle(dest, embedded = false) {
  await build({
    root: 'apps/pda/prototypes/v5',
    base: './',
    configFile: false,
    publicDir: false,
    build: {
      outDir: dest,
      emptyOutDir: embedded,
      assetsDir: 'bundle',
      rollupOptions: { output: { entryFileNames: 'bundle/app.js', assetFileNames: 'bundle/[name][extname]' } }
    }
  })
}
