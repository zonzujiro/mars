import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
const { outputFiles } = await build({
  entryPoints: ['format-editor.js'],
  bundle: true,
  minify: true,
  tsconfigRaw: {},
  write: false
})
if (!readFileSync('writer.bundle.js').equals(outputFiles[0].contents))
  throw Error('Stale organizer writer. Run npm run writer in apps/website')
