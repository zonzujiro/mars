window.marsContent=(async()=>{
 const empty={live:{},periods:[]}
 const r=await fetch('/api/content',{cache:'no-store',signal:AbortSignal.timeout(6000)})
 if(!r.ok)return empty
 const {live,periods}=await r.json()
 const slug=location.pathname.split('/').pop()||'index',page=slug.endsWith('.html')?slug:slug+'.html'
 const $=s=>document.querySelector(s)
 const node=(tag,txt,cls)=>{let n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n}
 const url=id=>id.startsWith('artifact-')?'artifacts.html#'+id:id.startsWith('new-')?'article.html?id='+encodeURIComponent(id):id
 const label=id=>live[id]?.title||window.book?.find(b=>b[0]===id)?.[1]||'Стаття'
 const link=id=>{const a=node('a',label(id));a.href=url(id);return a}
 const all=Object.values(live)
 const photo=e=>{let img=node('img');img.src=e.photo;img.alt=e.title;img.style.cssText='max-width:100%;max-height:420px;display:block;margin:20px 0';return img}
 const paragraphs=e=>[...e.body.split(/\n+/),e.properties].filter(Boolean).map(t=>node('p',t))
 if(window.book)for(const e of all.filter(e=>e.cat)){
  let a=book.find(x=>x[0]===e.id)
  if(a){a[1]=e.title;a[4]=e.body}
  else if(e.id.startsWith('new-'))book.push([url(e.id),e.title,e.cat,'',[e.body,e.properties].join(' '),''])
 }
 if(page==='article.html'||page.startsWith('entry-')){
  const id=page==='article.html'?new URLSearchParams(location.search).get('id'):page
  const e=Object.hasOwn(live,id)&&live[id],article=$('.reading article')
  if(!article)return {live,periods}
  if(e?.cat){
   const title=article.querySelector('h1')
   document.title=e.title+' · М.А.Р.С.'
   title.textContent=e.title
   if(page==='article.html'){
    const name=Array.from(document.querySelectorAll('select option')).find(o=>o.value===e.cat)?.textContent||({people:'Персонажі',groups:'Фракції',relics:'Артефакти',places:'Локації',science:'Наука',sector:'Сектор',mutants:'Мутанти',events:'Події'})[e.cat]
    article.querySelector('.kicker').textContent=name
    const a=$('.tools a[href*="cat="]');if(a){a.href='encyclopedia.html?cat='+e.cat;a.textContent=name}
   }
   const inline=[...article.querySelectorAll('p a')].map(a=>a.cloneNode(true))
   for(let p of article.querySelectorAll(':scope > p')){if(p.previousElementSibling?.tagName==='H2')break;p.remove()}
   const parts=paragraphs(e)
   for(let a of inline)for(let p of parts){
    const t=[...p.childNodes].find(t=>t.nodeType===3&&t.data.includes(a.textContent))
    if(t){const right=t.splitText(t.data.indexOf(a.textContent));right.splitText(a.textContent.length);right.replaceWith(a);break}
   }
   title.after(...(e.photo?[photo(e)]:[]),...parts)
   recordings(e,parts)
   for(let k of e.links||[])if(![...$('.reading aside').querySelectorAll('a')].some(a=>a.getAttribute('href')===url(k)))$('.reading aside').append(link(k))
  }
  for(let other of all.filter(o=>o.cat&&o.links?.includes(id)))$('.reading aside').append(link(other.id))
  if(page==='article.html'&&!e?.cat)article.querySelector('h1').textContent='Статтю не знайдено'
 }
 if(page==='index.html')for(let e of all.filter(e=>!e.cat)){
  let pick=document.getElementById('pick'+e.id)
  if(!pick)continue
  pick.querySelector('h3').textContent=e.title
  pick.querySelector('p').textContent=e.body.split('\n')[0].slice(0,180)+(e.body.split('\n')[0].length>180?'…':'')
  if(e.photo)pick.querySelector('img').src=e.photo
  const t=$('.track button[data-id="'+e.id+'"] strong');if(t)t.textContent=e.title
 }
 if(page==='timeline.html'){
  const sections=new Map()
  const rank=p=>p==='До гри 1'?0:Number(p.match(/\d+/)[0])+(p.startsWith('Між')?.5:0)
  for(const h of document.querySelectorAll('main section > h2')){
   let title=h.firstChild.textContent.trim(),sub=h.querySelector('small')?.textContent
   sections.set(sub?.startsWith('Між')?sub:title,h.parentNode)
  }
  const colors=['#ff8877','#70b8ff','#eac076','#b6d79b']
  for(const e of all.filter(e=>!e.cat)){
   let section=sections.get(e.period)
   if(!section){
    const info=periods.find(p=>p.id===e.period)?.label.split(' · ')||[e.period]
    section=node('section')
    const between=e.period.startsWith('Між'),h=node('h2',between&&info[1]?info[1]:e.period)
    h.id=(between?'between-':'game-')+e.period.match(/\d+/)[0]
    h.append(node('small',between&&info[1]?e.period:info.slice(1).join(' · ')));section.append(h)
    const next=[...sections.keys()].sort((a,b)=>rank(a)-rank(b)).find(p=>rank(p)>rank(e.period))
    $('main').insertBefore(section,sections.get(next)||null);sections.set(e.period,section)
   }
   let row=document.getElementById('e'+e.id),box=document.getElementById('story'+e.id)
   if(!row){
    row=node('div');row.id='e'+e.id
    for(let i=0;i<4;i++){let rail=node('i','','rail');rail.style.cssText='--x:'+i+';--c:'+colors[i]+';top:0;bottom:0';row.append(rail)}
    row.append(node('a','','node'))
    box=node('aside');box.id='story'+e.id;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true')
    box.innerHTML='<a tabindex="-1" aria-hidden="true"></a><article><a class="close" aria-label="Закрити">×</a><div class="body"></div></article>'
    box.querySelectorAll('a').forEach(a=>a.href='#'+row.id);document.body.append(box)
   }
   if(row.parentNode!==section){
    if(row.parentNode&&row.querySelector('.minor')){
     const side=row.cloneNode(false)
     side.removeAttribute('id')
     for(let item of row.querySelectorAll('.rail'))side.append(item.cloneNode())
     side.append(...row.querySelectorAll('.minor'))
     row.before(side)
    }
    section.append(row)
   }
   row.className='row '+e.kind
   const existing=row.querySelector('.node')
   if(box.querySelector('.body small')?.textContent.split(' · ').at(-1)===e.groups.join(' / ')){
    existing.setAttribute('aria-label',e.title)
    existing.querySelector('strong').textContent=e.title
   }else{
   const x=group=>({'Хіміки':0,'Привиди':1,'Бандити':2,'Вільні':3,'Дикі':3,'Спокій':2.5,'Сектор':1.5})[group]
   const lanes=[...new Set(e.groups.map(x))].sort((a,b)=>a-b),start=lanes[0],end=lanes.at(-1)
   row.dataset.lanes=lanes.filter(Number.isInteger).join('')
   const a=row.querySelector('.node')
   a.replaceChildren();a.href='#'+box.id;a.setAttribute('aria-label',e.title);a.setAttribute('aria-haspopup','dialog')
   const color=i=>i===2.5?'#cca9ed':i===3&&e.groups.includes('Дикі')&&!e.groups.includes('Вільні')?'#c8ad91':colors[i]||'#edbc70'
   a.style.cssText='--x:'+((start+end)/2)+';--c:'+(start===end?color(start):'#edbc70')
   if(end>start){
    const b=node('b');b.style.cssText='--x:'+start+';width:'+(end-start)*25+'%;--link:linear-gradient(90deg,'+lanes.map(i=>color(i)+' '+(i-start)*100/(end-start)+'%').join(',')+')';a.append(b)
   }
   for(const i of lanes){const em=node('em');em.style.cssText='--x:'+i+';--c:'+color(i);a.append(em)}
   a.append(node('strong',e.title))
   }
   box.setAttribute('aria-label',e.title)
   const body=box.querySelector('.body'),source=body.querySelector('h3 ~ small')
   let meta=body.querySelector('small')?.textContent.split(' · ').slice(0,-1).join(' · ')
   if(!meta||!meta.includes(e.period))meta=periods.find(p=>p.id===e.period)?.label||e.period
   body.replaceChildren(node('small',meta+' · '+e.groups.join(' / ')),node('h3',e.title),...paragraphs(e))
   recordings(e,[...body.querySelectorAll('p')])
   if(source)body.append(source,node('br'))
   for(const k of e.links||[]){const l=link(k);l.textContent+=' ↗';l.target='_blank';l.rel='noopener';body.append(l)}
   if(e.photo){let img=box.querySelector('.scene');if(!img){img=node('img','','scene');body.before(img)}img.src=e.photo}
  }
 }
 return {live,periods}
})().catch(err=>{console.error(err);return {live:{},periods:[]}})
