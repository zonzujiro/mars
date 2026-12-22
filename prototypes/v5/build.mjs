import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import {build} from 'vite'
import {PNG} from 'pngjs'
const dir=process.argv[2],dest=dir+'/v5-demo',old=dir+'/v4-public-standalone'
const read=p=>fs.readFileSync('prototypes/'+p,'utf8')
const between=(p,a,b)=>read(p).split(a)[1].split(b)[0]
const toolkit='const tooling='+between('terminal.js','const tooling=','function imageWindow')
const shared='const factions='+between('factions.js','const factions=','let faction')+toolkit+'const paths='+between('v4/ui.js','const paths=','const tabs=')+'const symbols='+between('v4/visual.js','const symbols=','const glyph')+'let mapTexture;function terrainTexture'+between('v4/visual.js','function terrainTexture','function marker')
await build({root:'prototypes/v5',publicDir:false,plugins:[{name:'mars',transform(code,id){if(id.endsWith('/app.js'))return shared+'\nObject.assign(symbols,{'+between('v4/modules.js','Object.assign(symbols,{','\n})')+'\n})\n'+code}}],build:{outDir:dest,emptyOutDir:false,assetsDir:'bundle',rollupOptions:{output:{entryFileNames:'bundle/app.js',assetFileNames:'bundle/[name][extname]'}}}})
for(const f of ['index.html','boards.js','illustrations.js'])fs.cpSync(old+'/'+f,dest+'/'+(f==='index.html'?'v4.html':f),{recursive:true})
fs.writeFileSync(dest+'/v4.html',fs.readFileSync(dest+'/v4.html','utf8').replace('<body>','<style>#demoNav a,.previewSite{display:none!important}</style><body>').replace('<b>КПК v4</b>','<b>КПК v4</b><a style="display:block!important" href="/">КПК v5</a>'))
for(const f of ['free-1.webp','ghost-1.webp','chemist-1.webp','bandit-1.webp','chronicle-4.jpeg','chronicle-16.jpeg','chronicle-12.jpeg','chronicle-21.jpeg','chronicle-10.jpeg','radio0.mp3'])fs.copyFileSync(old+'/media/'+f,dest+'/'+f)
fs.writeFileSync(dest+'/_headers','/*\n  Permissions-Policy: camera=(self), microphone=(self)\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Cache-Control: no-cache\n')
for(const [i,team] of ['ghost','bandit','chem','free'].entries()){
 fs.copyFileSync('prototypes/v5/bezel'+i+'.webp',dest+'/'+team+'-bezel.webp')
}
const tools=Function(toolkit+';return tooling')()
for(const team of ['free','ghost','chem','bandit']){
 const f=dest+'/'+team+'-rail.png'
 if(!fs.existsSync(dest+'/'+team+'.jpg'))execFileSync(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-i','prototypes/v3/illustrations/'+team+'.png','-q:v','3',dest+'/'+team+'.jpg'])
 if(!fs.existsSync(f)){
 const [x,y,width,height]=tools[team].rim[0],out=new PNG({width,height})
 PNG.bitblt(PNG.sync.read(fs.readFileSync('prototypes/boards/'+team+'.png')),out,x,y,width,height,0,0)
 fs.writeFileSync(f,PNG.sync.write(out))
 }
}
for(const font of ['oswald','roboto','roboto-condensed','exo-2'])fs.copyFileSync('node_modules/@fontsource-variable/'+font+'/LICENSE',dest+'/'+font+'-LICENSE.txt')
fs.copyFileSync('prototypes/v5/Caveat-LICENSE.txt',dest+'/Caveat-LICENSE.txt')
const icons=[192,512].map(size=>{
 const pic=new PNG({width:size,height:size})
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
 const u=Math.abs(x/size-.5),v=Math.abs(y/size-.5),r=Math.hypot(u,v)
 const lit=Math.abs(r-.28)<.014||Math.max(u,v)+Math.min(u,v)*4<.405
 pic.data.set(lit?[236,190,109,255]:[18,27,24,255],4*(x+y*size))
 }
 const src='pda-'+size+'.png';fs.writeFileSync(dest+'/'+src,PNG.sync.write(pic))
 return {src,sizes:size+'x'+size,type:'image/png'}
})
fs.writeFileSync(dest+'/manifest.webmanifest',JSON.stringify({name:'М.А.Р.С. · КПК v5',short_name:'КПК v5',display:'standalone',start_url:'/',background_color:'#101614',theme_color:'#101614',icons}))
const files=['/',...fs.readdirSync(dest,{recursive:true}).filter(f=>/^(bundle\/|.*\.(jpg|png|webp|jpeg|mp3|webmanifest)$)/.test(f)).map(f=>'/'+f)]
const hash=createHash('sha256')
for(const f of files)hash.update(fs.readFileSync(dest+(f==='/'?'/index.html':f)))
fs.writeFileSync(dest+'/sw.js','const files='+JSON.stringify(files)+',key="mars-v5-'+hash.digest('hex').slice(0,14)+'";\n'+read('v5/offline.js'))

fs.writeFileSync(dest+'/_redirects','/chronicle / 302\n')

fs.cpSync('prototypes/v5/guide',dest+'/guide',{recursive:true})
