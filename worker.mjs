const adminPage=ADMIN_HTML
const stateKey='organizer/state-v1.json'
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'}
function json(data,status=200){return Response.json(data,{status,headers})}
const error=(message,status=400)=>json({message},status)
function html(s,status=200){return new Response(s,{status,headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'unsafe-inline' 'self'; style-src 'unsafe-inline'; connect-src 'self' data:; media-src 'self' blob:; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'"}})}
const groupNames=['Хіміки','Привиди','Бандити','Дикі','Вільні','Сектор','Спокій']
const categories=['people','groups','places','events','relics','sector','mutants','science']
const text=(v,n)=>typeof v==='string'&&v.length<=n
const initialPeriods=['До гри 1','Гра 1','Гра 2','Гра 3','Гра 4','Між іграми 2 і 3','Між іграми 3 і 4']
const validId=id=>typeof id==='string'&&/^(?:new-\d{13}|artifact-\d{1,2}|entry-[a-z0-9-]+\.html|\d{1,3})$/.test(id)
function clean(e,state){
 if(!e||!validId(e.id)||!text(e.title,180)||!e.title.trim()||!text(e.body,60000)||(!e.body.trim()&&!e.artifact))return
 let row={id:e.id,title:e.title.trim(),body:e.body}
 if(e.audio!==undefined){
  if(e.artifact||!Array.isArray(e.audio)||e.audio.length>10)return
  row.audio=[]
  for(const a of e.audio){
   if(!a||!text(a.title,120)||!a.title.trim()||!text(a.src,50)||!/^\/media\/audio\/[a-f0-9-]{36}$/.test(a.src)||!Number.isInteger(a.seconds)||a.seconds<1||a.seconds>600||!Array.isArray(a.peaks)||a.peaks.length!==104||!a.peaks.every(x=>Number.isInteger(x)&&x>=0&&x<=100))return
   row.audio.push({title:a.title.trim(),src:a.src,seconds:a.seconds,peaks:a.peaks})
  }
 }
 if(e.photo){
  if(!/^\/media\/[0-9a-f-]{36}$/.test(e.photo)||typeof e.photo!=='string')return
  row.photo=e.photo
 }
 if(e.links){
  if(!Array.isArray(e.links)||e.links.length>150||!e.links.every(k=>validId(k)&&(k.startsWith('entry-')||state.live[k]?.cat)))return
  row.links=e.links
 }
 if(e.cat){
  if(!categories.includes(e.cat)||/^\d/.test(e.id))return
  row.cat=e.cat
  if(e.artifact){
   if(e.cat!=='relics'||!text(e.properties||'',5000))return
   row.artifact=true;row.properties=e.properties||''
  }
 }else{
  if(!/^(new-)?\d+$/.test(e.id)||!['story','major','cause'].includes(e.kind)||!Array.isArray(e.groups)||!e.groups.length||!e.groups.every(g=>groupNames.includes(g)))return
  if(!initialPeriods.includes(e.period)&&!state.periods.some(p=>p.id===e.period))return
  Object.assign(row,{period:e.period,kind:e.kind,groups:[...new Set(e.groups)]})
 }
 return row
}
async function handle(request,env){
 const url=new URL(request.url),path=url.pathname,h=request.headers
 if(!['/organizer','/organizer/','/api/editor','/api/content','/api/photo','/api/audio'].includes(path)&&!path.startsWith('/media/')){
  return env.ASSETS?env.ASSETS.fetch(request):new Response('Not found',{status:404})
 }
 const email=h.get('oai-authenticated-user-email')?.trim().toLowerCase()
 const allowed=h.get('oai-authenticated-user-id')&&email&&[env.MARS_EDITOR_EMAIL,env.MARS_SECOND_EDITOR_EMAIL].some(value=>value?.trim().toLowerCase()===email)
 const get=request.method==='GET',media=path.startsWith('/media/')
 if(path.startsWith('/organizer')){
  if(!allowed)return html(LOGIN_TEMPLATE
   .replace('ACCESS_MESSAGE',email?'<p>Цей обліковий запис не має доступу. Увійдіть з облікового запису організатора.</p>':'')
   .replace('AUTH_URL',email?'/signout-with-chatgpt?return_to=/organizer':'/signin-with-chatgpt?return_to=/organizer')
   .replace('AUTH_LABEL',email?'Змінити обліковий запис':'Увійти через ChatGPT'),email?403:200)
  return html(adminPage)
 }
 if(!allowed&&path!=='/api/content'&&!media)return error('Доступ закрито',403)
 if(!get&&(!allowed||request.method!=='POST'||h.get('origin')!==url.origin||h.get('x-mars')!=='editor'))return error('Доступ закрито',403)
 const bucket=env.BUCKET
 if(path==='/api/photo'&&!get){
  if(+h.get('content-length')>3000000)return error('Фото завелике')
  let bytes=new Uint8Array(await request.arrayBuffer()),sig=new TextDecoder().decode(bytes.slice(0,12))
  if(bytes.length>3000000||!sig.startsWith('RIFF')||!sig.endsWith('WEBP'))return error('Виберіть інше фото')
  const id=crypto.randomUUID()
  await bucket.put('photos/'+id,bytes)
  return json({photo:'/media/'+id})
 }
 if(path==='/api/audio'&&!get){
  const max=28800044
  if(+h.get('content-length')>max)return error('Запис задовгий')
  const bytes=await request.arrayBuffer()
  if(bytes.byteLength<46||bytes.byteLength>max||bytes.byteLength%2)return error('Некоректна тривалість')
  const view=new DataView(bytes)
  if(view.getUint32(0)!==0x52494646||view.getUint32(8)!==0x57415645||view.getUint32(12)!==0x666d7420||view.getUint32(36)!==0x64617461||
   [bytes.byteLength-8,16,65537,24000,48000,1048578,bytes.byteLength-44].some((n,i)=>view.getUint32([4,16,20,24,28,32,40][i],true)!==n))return error('Некоректний запис')
  const id=crypto.randomUUID()
  await bucket.put('audio/'+id,new Uint8Array(bytes))
  return json({src:'/media/audio/'+id})
 }
 const obj=await bucket.get(stateKey)
 const state=obj?await obj.json():{rev:0,live:{},drafts:{},periods:[]}
 if(media&&path.startsWith('/media/audio/')){
  if(!/^\/media\/audio\/[a-f0-9-]{36}$/.test(path)||(!allowed&&!Object.values(state.live).some(e=>e.audio?.some(a=>a.src===path))))return error('Запис не знайдено',404)
  const key=path.slice(7),info=await bucket.head(key)
  if(!info)return error('Запис не знайдено',404)
  const size=info.size,range=h.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
  const offset=range?Number(range[1]):0,end=range?.[2]?Math.min(size-1,Number(range[2])):size-1
  if(offset>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
  const length=end-offset+1,f=await bucket.get(key,{range:{offset,length}})
  return new Response(f.body,{status:range?206:200,headers:{...headers,'Content-Type':'audio/wav','Accept-Ranges':'bytes','Content-Length':String(length),...(range?{'Content-Range':'bytes '+offset+'-'+end+'/'+size}:{})}})
 }
 if(media){
  if(!/^\/media\/[a-f0-9-]{36}$/.test(path)||(!allowed&&!Object.values(state.live).some(e=>e.photo===path)))return error('Фото не знайдено',404)
  const f=await bucket.get('photos/'+path.slice(7))
  return f?new Response(f.body,{headers:{...headers,'Content-Type':'image/webp'}}):error('Фото не знайдено',404)
 }
 if(path==='/api/content')return json({live:state.live,periods:state.periods.filter(p=>Object.values(state.live).some(e=>e.period===p.id))})
 if(path!=='/api/editor')return error('Метод недоступний',405)
 if(get)return json(state)
 const msg=await request.json().catch(()=>null)
 if(!msg)return error('Некоректний запит')
 if(msg.rev!==state.rev)return error('Є новіші зміни. Оновіть сторінку.',409)
 if(msg.action==='period'){
  const p=msg.item
  if(!p||!text(p.label,140)||!text(p.id,60)||!p.label.startsWith(p.id))return error('Перевірте назву')
  let pair=p.id.match(/^Між іграми ([1-9]\d{0,3}) і (\d+)$/)
  if(!/^Гра [1-9]\d{0,3}$/.test(p.id)&&!(pair&&Number(pair[1])+1===Number(pair[2])))return error('Перевірте номер гри')
  if(initialPeriods.includes(p.id)||state.periods.some(x=>x.id===p.id))return error('Період уже існує')
  state.periods.push({id:p.id,label:p.label})
 }else if(msg.action==='discard'&&validId(msg.id))delete state.drafts[msg.id]
 else{
  const row=clean(msg.item,state)
  if(!row||!['save','publish'].includes(msg.action))return error('Перевірте поля запису')
  for(const a of row.audio||[])if(!await bucket.head(a.src.slice(7)))return error('Запис не знайдено')
  if(row.photo&&!await bucket.head('photos/'+row.photo.slice(7)))return error('Фото не знайдено')
  if(msg.action==='publish'){state.live[row.id]=row;delete state.drafts[row.id]}
  else state.drafts[row.id]=row
 }
 state.rev++
 const result=await bucket.put(stateKey,JSON.stringify(state),{onlyIf:obj?{etagMatches:obj.etag}:{etagDoesNotMatch:'*'}})
 return result?json(state):error('Є новіші зміни. Оновіть сторінку.',409)
}
export default {async fetch(request,env){try{return await handle(request,env)}catch{return error('Сховище тимчасово недоступне. Спробуйте ще раз.',503)}}}

