import {readFileSync as read,writeFileSync as write,cpSync,mkdirSync,readdirSync} from 'node:fs'
const text=f=>read(f,'utf8')
const dest='dist/client/'
mkdirSync('dist/server',{recursive:true})
cpSync('public',dest,{recursive:true})
const book=JSON.parse(text('public/entries.js').split('window.book=')[1].trim().slice(0,-1))
const data=JSON.stringify([JSON.parse(text('seed.json')),book]).replaceAll('</','<\\/')
const editor=text('editor.html').replace('DATAHERE',()=>data)
new Function(editor.split('<script>')[1].split('</script>')[0])
write('dist/server/index.js',text('worker.mjs').replace('LOGIN_TEMPLATE',()=>JSON.stringify(text('login.html').replace('OPENAI_MARK',()=>text('openai.svg')))).replace('ADMIN_HTML',()=>JSON.stringify(editor)))
write(dest+'content.js',text('player.js')+'\n'+text('content.js'))
const load='<link rel="stylesheet" href="/player.css">'+'<script src="entries.js"></script><script src="content.js"></script>'
const push=(f,s)=>write(dest+f,s)
for(let f of readdirSync('public').filter(x=>x.endsWith('.html'))){
 let s=text('public/'+f)
 if(f==='timeline.html')s=s.replaceAll('article a\u0027)','article a,article button,article input\u0027)').replace('<script>',''+load+'<script>marsContent.then(()=>{').replace('</script></html>','})</script></html>')
 else if(f==='encyclopedia.html')s=s.replace('<script src="entries.js"></script>',load)
 else if(f==='index.html'||f==='artifacts.html')s=s.replace('</body>',load+'</body>')
 else if(f.startsWith('entry-')&&s.includes('class="reading"')){
  s=s.replace('</body>',load+'</body>')
  if(f==='entry-khors.html')push('article.html',s.replace(/<title>.*?<\/title>/,'<title>Енциклопедія</title>').replace(/<article>[\s\S]*?<\/aside>/,'<article><div class="kicker"></div><h1>Завантаження…</h1></article><aside><p class="kicker">Пов’язані статті</p><a href="encyclopedia.html">Енциклопедія</a></aside>'))
 }
 push(f,s)
}
push('search.js','marsContent.then(()=>{\n'+text('public/search.js')+'\n})')
let site=text('public/site.js').replace('if(get("artifact-dialog")) {','if(get("artifact-dialog")) window.marsContent.then(({live})=>{')
.replace('const modelTypes',`const items=artifactNames.map((_,i)=>live['artifact-'+i]||{})
for(const e of Object.values(live))if(e.artifact&&e.id.startsWith('new-')){items.push(e);artifactNames.push(e.title)}
items.forEach((e,i)=>{if(e.title)artifactNames[i]=e.title})
const modelTypes`)
.replace('const itemSource = (index) => ','const itemSource = (index) => items[index].photo || (index>=18?"assets/artifact-01.webp":null) || ')
.replace('photo.src = itemSource(index);',`const e=items[index]
  document.getElementById('details-cms')?.remove()
  const info=document.createElement('p');info.id='details-cms';info.style.whiteSpace='pre-line'
  info.textContent=[e.body,e.properties].filter(Boolean).join('\\n')
  for(const id of e.links||[]){
   const a=document.createElement('a');a.href=id.startsWith('new-')?'article.html?id='+id:id
   a.textContent=live[id]?.title||window.book?.find(x=>x[0]===id)?.[1]||'До статті'
   info.append(document.createElement('br'),a)
  }
  photo.after(info)
  photo.src = itemSource(index);`)
.replace('assets/artifact-01.webp','data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 400 300%22%3E%3Cpath fill=%22%23282c24%22 d=%22M0 0H400V300H0Z%22/%3E%3Cpath stroke=%22%23efba64%22 fill=%22none%22 d=%22M200 75L260 150L200 225L140 150Z%22/%3E%3C/svg%3E')
site=site.replace('function filterArtifacts()',`function openLinkedArtifact(){
 const id=location.hash.slice(1)
 if(/^artifact-[0-9]+$/.test(id)&&items[id.slice(9)])showItem(Number(id.slice(9)))
}
window.addEventListener('hashchange',openLinkedArtifact)
openLinkedArtifact()
function filterArtifacts()`)
const i=site.indexOf('if(get("artifact-dialog"))'),j=site.indexOf('\n}',site.indexOf('mountModel(modelView',i))
if(j<0)throw Error('catalog')
const end=site.indexOf('\n}',j+2)

site=site.slice(0,end+2)+')\n'+site.slice(end+2)
new Function(site)
push('site.js',site)

