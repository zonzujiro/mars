// Make a private, standalone sender for a laptop with a camera.
import {build} from 'vite'
import fs from 'node:fs'
const [src,dest]=process.argv.slice(2)
if(!src||!dest)throw Error('Expected a private .mars package and an output HTML path')
const path=process.cwd().replaceAll('\\','/')
const [bundle]=await build({
  configFile:false,publicDir:false,define:{'process.env.NODE_ENV':'"production"'},
  plugins:[{name:'sender',enforce:'pre',resolveId(id){if(id.endsWith('local-sender'))return path+'/local-sender.tsx'},
    load(id){if(id===path+'/local-sender.tsx')return `
      import {createRoot} from 'react-dom/client'
      import {Transfer} from './transfer'
      const buffer=Uint8Array.from(atob(document.getElementById('payload').textContent),c=>c.charCodeAt(0)).buffer
      createRoot(document.getElementById('root')).render(<Transfer send={buffer} close={()=>location.reload()} receive={()=>{}}/>)
    `}}],
  build:{write:false,lib:{entry:'local-sender',name:'Sender',formats:['iife']}}
})
const js=bundle.output[0].code.replaceAll('</script','<\\/script')
fs.writeFileSync(dest,`<!doctype html><html lang="uk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>М.А.Р.С. · Передача пакета</title>
<style>body{margin:0;background:#151514;color:#f7ebd2;text-align:center;font:18px system-ui}
main{max-width:580px;margin:auto;padding:15px}h2,p{margin:8px 0}small{color:#ffbd51}
img,video{display:block;width:min(56vh,100%);aspect-ratio:1;object-fit:cover;margin:12px auto}
button{background:transparent;color:inherit;min-height:50px;border:1px solid;border-radius:4px;padding:8px 20px;font:inherit;cursor:pointer;margin:4px}
.import{background:#ffbd51;color:#171717}</style>
<main><small>M.A.R.S.　/　ПЕРЕДАВАЧ</small><div id="root"></div></main>
<script id="payload" type="application/octet-stream">${fs.readFileSync(src,'base64')}</script><script>${js}</script></html>`)
