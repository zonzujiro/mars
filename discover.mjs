
const rootURL='https://mars.kyiv.ua'
const templates=PUBLIC_TEMPLATES
const escapeText=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const route=e=>'/'+(e.artifact?'artifact-'+e.id.replace(/^artifact-/,''):e.cat?(e.id.startsWith('new-')?'entry-':'')+e.id.replace(/\.html$/,''):'event-'+e.id)
const categoriesPublic={people:'Персонажі',groups:'Угруповання',relics:'Артефакти',places:'Локації',science:'Наука',sector:'Сектор',mutants:'Мутанти',events:'Події'}
const faq=[
 ['Що таке М.А.Р.С.?','«Закритий сектор» — страйкбольна рольова гра. За сюжетом після аварії 18 липня 2025 року Міжнародний автономний ремонтний сектор опинився в ізоляції.'],
 ['За кого можна грати?','У Секторі діють чотири угруповання — Хіміки, Привиди, Бандити й Вільні. На сторінці фракцій є опис кожного угруповання та його дрескод.'],
 ['З чого почати підготовку?','Прочитайте правила гри, перевірте вимоги до спорядження своєї фракції та перегляньте мапу Сектору. Реєстрацію організатори проводять окремо від сайту.'],
 ['Де прочитати про попередні ігри?','У хроніці можна простежити події від аварії до останньої гри. В енциклопедії шукайте персонажів за позивними, а також локації та матеріали дослідів.']
]
function element(tag){
 const children=[]
 return {append(...nodes){for(const n of nodes){if(typeof n==='object')n.parentNode=this;children.push(n)}},replaceChildren(){children.length=0},
 toString(){return '<'+tag+(this.href?' href="'+escapeText(this.href)+'"':'')+(this.className?' class="'+escapeText(this.className)+'"':'')+'>'+children.map(n=>typeof n==='string'?escapeText(n):String(n)).join('')+'</'+tag+'>'}}
}
function metadata(page,path,name,desc,details={},img){
 const esc=escapeText,url=rootURL+path,description=desc.replace(/\s+/g,' ').slice(0,175)
 const graph={'@context':'https://schema.org','@type':'WebPage',url,name,description,inLanguage:'uk',isPartOf:{'@type':'WebSite',name:'М.А.Р.С.',url:rootURL+'/'},...details}
 const head='<title>'+esc(name)+' · М.А.Р.С.</title><link rel="canonical" href="'+esc(url)+'"><meta name="description" content="'+esc(description)+'"><meta property="og:url" content="'+esc(url)+'"><meta property="og:title" content="'+esc(name)+'"><meta property="og:description" content="'+esc(description)+'">'+(img?'<meta property="og:image" content="'+esc(new URL(img,rootURL).href)+'">':'')+'<script type="application/ld+json">'+JSON.stringify(graph).replaceAll('<','\\u003c')+'</script>'
 return page.replace(/<title>.*?<\/title>/,()=>head)
}
async function discover(request,env,ctx){
 const url=new URL(request.url),path=url.pathname.replace(/\/$/,'').replace(/\.html$/,'')||'/'
 const esc=escapeText
 const reply=(s,type='text/html',status=200)=>new Response(request.method==='HEAD'?null:s,{status,headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 if(path==='/robots.txt')return reply('User-agent: *\nAllow: /\nDisallow: /organizer\nDisallow: /api/\nAllow: /api/content\nSitemap: '+rootURL+'/sitemap.xml\n','text/plain')
 if(path==='/index'){url.pathname='/';return Response.redirect(url.href,301)}
 const base=Object.hasOwn(templates,path)&&templates[path]
 if(!base&&path!='/sitemap.xml'&&!/^\/(entry-|artifact-|event-)/.test(path))return
 const {live,periods}=(await load(env.BUCKET)).state
 const rows=Object.values(live).sort((a,b)=>(a.order??999)-(b.order??999))
 if(path==='/sitemap.xml')return reply('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...Object.keys(templates).filter(p=>p!='/article'),...rows.map(route)].map(p=>'<url><loc>'+esc(rootURL+p)+'</loc></url>').join('')+'</urlset>','application/xml')
 const e=path==='/article'?rows.find(o=>o.id===url.searchParams.get('id')):rows.find(o=>route(o)===path)
 if(!e&&(!base||path==='/article'))return reply('Матеріал не знайдено','text/plain',404)
 if((e?route(e):path)!==url.pathname){
  url.pathname=e?route(e):path
  if(path==='/article')url.searchParams.delete('id')
  return Response.redirect(url.href,301)
 }
 const agent=agentName(request)
 if(agent&&request.method==='GET'){const task=countAgent(env.BUCKET,agent).catch(()=>{});if(ctx?.waitUntil)ctx.waitUntil(task);else await task}
 const anchor=o=>'<a href="'+esc(route(o))+'">'+esc(o.title)+'</a>'
 let page=base||templates['/article']
 if(path==='/about'||e){
  const name=e?.title||'Про гру «Закритий сектор»'
  const cat=e?(categoriesPublic[e.cat]||e.period):'Про гру'
  const parent=e?e.artifact?'/artifacts':e.cat?'/encyclopedia?cat='+e.cat:'/timeline':'/'
  const links=o=>[...(o.links||[]),...(o.inline||[]).map(a=>a[0])]
  const related=e?rows.filter(o=>o!==e&&(links(e).includes(o.id)||links(o).includes(e.id))):[]
  const img=e?.photo||e?.img
  const body=e?renderBody(e,id=>live[id]?Object.assign(element('a'),{href:route(live[id])}):null,{createElement:element}).join('')+(e.properties?'<p>'+esc(e.properties)+'</p>':'')+(e.dress?'<h2 id="dress">Дрескод</h2><p>'+esc(e.dress)+'</p>':'')+(e.extra||'')+(e.audio||[]).map(a=>'<p class="fallback">'+esc(a.title)+'</p><audio controls preload="none" src="'+esc(a.src)+'"></audio>').join('')+(e.source?'<small>'+esc(e.source)+'</small>':''):faq.map(([q,a])=>'<h2>'+q+'</h2><p>'+a+'</p>').join('')
  const aside=e?related.map(anchor).join(''):'<a href="/rules">Правила</a><a href="/factions">Фракції</a><a href="/map">Мапа</a><a href="/timeline">Хроніка</a>'
  const markup='<article><div class="kicker">'+esc(e?.groups?.join(' · ')||cat)+'</div><h1>'+esc(name)+'</h1>'+(img?'<img style="max-width:100%;max-height:420px" src="'+esc(img)+'" alt="'+esc(name)+'">':'')+body+(e?.artifact?'<p><a href="/artifacts#'+esc(e.id)+'">Відкрити в каталозі</a></p>':'')+'</article><aside>'+(aside?'<p class="kicker">Пов’язані матеріали</p>'+aside:'')+'</aside>'
  page=page.replace(/<article>[\s\S]*?<\/aside>/,()=>markup).replace('encyclopedia.html?cat=people">Персонажі',()=>esc(parent)+'">'+esc(cat)).replace('<script src="/content.js"></script>','')
  const data=e?{'@type':'Article',headline:name,articleBody:e.body,articleSection:cat,about:[e.title,...(e.groups||[])].map(name=>({'@type':'Thing',name})),mentions:related.map(o=>({'@type':'Thing',name:o.title,url:rootURL+route(o)}))}:{'@type':'FAQPage',mainEntity:faq.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}
  if(e?.audio?.length)page=page.replace('</body>',()=>'<script src="/recordings.js"></script><script>recordings({audio:'+JSON.stringify(e.audio).replaceAll('<','\\u003c')+'},Array.from(document.querySelectorAll("article>p:not(.fallback),article>blockquote,article>h2,article>h3")));document.querySelectorAll("article>audio").forEach(a=>{a.previousElementSibling.remove();a.remove()})</script></body>')
  return reply(metadata(page,path,name,e?.body||faq[0][1],data,img))
 }
 if(path==='/')page=page.replace(/<article id="pick(\d+)"([^>]*)><img alt=""><div><h3><\/h3><p><\/p>/g,(match,id,attrs)=>{
  const item=live[id]
  return item&&item.period==='Гра 4'&&item.kind!=='minor'?'<article id="pick'+id+'"'+attrs+'><img alt="" src="'+esc(item.photo||item.img)+'"><div><h3>'+esc(item.title)+'</h3><p>'+esc(item.body.split('\n')[0].slice(0,180))+'</p>':match
 })
 if(path==='/timeline')page=page.replace('<main></main>',()=>'<main><div id="chronicle-index">'+periods.filter(p=>rows.some(o=>o.period===p.id)).map(p=>'<h2>'+esc(p.label)+'</h2>'+rows.filter(o=>o.period===p.id).map(o=>'<p>'+anchor(o)+'</p>').join('')).join('')+'</div></main>')
 if(path==='/encyclopedia')page=page.replace(/<div id="results">[\s\S]*?<\/div><hr>/,()=>'<div id="results">'+Object.entries(categoriesPublic).map(([key,title])=>'<h2>'+title+'</h2><div class="shelf">'+rows.filter(o=>o.cat===key&&!o.artifact).map(anchor).join('')+'</div>').join('')+'</div><hr>')
 if(path==='/artifacts')page=page.replace('id="artifact-grid"></ul>',()=>'id="artifact-grid">'+rows.filter(o=>o.artifact).map(o=>'<li>'+anchor(o)+'</li>').join('')+'</ul>')
 return reply(page)
}

