const fs=require('node:fs'),path=require('node:path')
const [assets,output]=process.argv.slice(2)
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
const images={}
for(const key of ['ghost','chem','bandit','free']){
  const file=(key==='chem'?'chemist':key)+'-1.webp'
  images[key]='data:image/webp;base64,'+fs.readFileSync(path.join(assets,file),'base64')
}
const src=read('index.html')
  .replace(/<link rel="stylesheet" href="(factions.css|pda.css)">/g,(_,file)=>'<style>'+read(file)+'</style>')
  .replace(/<script src="(factions.js|pda.js)"><\/script>/g,(_,file)=>'<script>'+read(file)+'</script>')
  .replaceAll('url(cover.webp)','url('+images.ghost+')')
  .replace(/const artwork=.*/,()=> 'const artwork='+JSON.stringify(images))
  .replace('const phoneOnly=false','const phoneOnly='+(!output.endsWith('Studio.html')))
  .replace(/let layout=.*/,"let layout='auto'")
fs.writeFileSync(output,src)
