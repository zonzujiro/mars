const fs=require('node:fs'),path=require('node:path')
const [assets,output]=process.argv.slice(2)
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
const images={}
for(const key of ['ghost','chem','bandit','free']){
  const file=(key==='chem'?'chemist':key)+'-1.webp'
  images[key]='data:image/webp;base64,'+fs.readFileSync(path.join(assets,file),'base64')
}
const src=read('index.html')
  .replace('</style>',()=>read('factions.css')+'</style>')
  .replaceAll('url(cover.webp)','var(--art)')
  .replace('function draw(){',()=> 'const artwork='+JSON.stringify(images)+';\n'+read('factions.js')+'\nfunction draw(){')
  .replace("$('print').innerHTML=sticker()","skin(); $('print').innerHTML=sticker()")
  .replace(/const orientationSample=.*/,'const orientationSample=true')
  .replace(/let layout=.*/,"let layout='auto'")
fs.writeFileSync(output,src)
