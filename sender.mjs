// Make a private, standalone sender for a laptop with a camera.
import { build } from 'vite'
import fs from 'node:fs'
const [src, dest] = process.argv.slice(2)
if (!src || !dest) throw Error('Expected a private .mars package and an output HTML path')
const path = process.cwd().replaceAll('\\', '/')
const [bundle] = await build({
  configFile: false,
  publicDir: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'sender',
      enforce: 'pre',
      resolveId(id) {
        if (id.endsWith('local-sender')) return path + '/local-sender.tsx'
      },
      load(id) {
        if (id === path + '/local-sender.tsx')
          return `
      import {createRoot} from 'react-dom/client'
      import {Transfer} from './apps/pda/transfer'
      const buffer=Uint8Array.from(atob(document.getElementById('payload').textContent),c=>c.charCodeAt(0)).buffer
      createRoot(document.getElementById('root')).render(<Transfer send={buffer} close={()=>location.reload()} receive={()=>{}}/>)
    `
      }
    }
  ],
  build: { write: false, lib: { entry: 'local-sender', name: 'Sender', formats: ['iife'] } }
})
const js = bundle.output[0].code.replaceAll('</script', '<\\/script')
fs.writeFileSync(
  dest,
  `<!doctype html><html lang="uk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>М.А.Р.С. · Передача пакета</title>
<style>${fs.readFileSync('apps/pda/ui/panels.css', 'utf8')}
 body{margin:0;color-scheme:dark;background:#101110;font:17px system-ui;color:#f6efe2}
 .instrument{--accent:#ffb54c;--text:#f6efe2;--quiet:#bdbab0;--panel:#232320;--line:#ffffff23;--display:system-ui;max-width:440px;margin:auto;padding:22px}
 header{border-bottom:1px solid var(--line);padding-block:16px;margin-bottom:16px;font-weight:bold;color:var(--accent)}
</style>
<main class="instrument"><header>M.A.R.S.　/　ПЕРЕДАВАЧ</header><div class="pilotPage" id="root"></div></main>
<script id="payload" type="application/octet-stream">${fs.readFileSync(src, 'base64')}</script><script>${js}</script></html>`
)
