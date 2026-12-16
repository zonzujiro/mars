
const aiSources=['chatgpt','claude','perplexity','gemini','copilot']
function agentName(r){
 const ua=r.headers.get('user-agent')||''
 return ['OAI-SearchBot','ChatGPT-User','Claude-SearchBot','Claude-User','PerplexityBot','Perplexity-User','Googlebot','bingbot','GPTBot','ClaudeBot'].find(x=>new RegExp('\\b'+x+'\\b','i').test(ua))
}
async function countAgent(bucket,name){
 const key=trafficKey(dayKey(Date.now()),'agents')
 for(let i=0;i<4;i++){
  const old=await bucket.get(key),data=old?await old.json():{}
  add(data,name)
  if(await bucket.put(key,JSON.stringify(data),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}}))return
  await new Promise(resolve=>setTimeout(resolve,1000+Math.random()*500))
 }
}

const kyiv=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'})
const dayKey=t=>kyiv.format(t)
const trafficKey=(day,n)=>'traffic/v1/'+day+'/'+n
const pages=['about','index','encyclopedia','timeline','article','artifacts','rules','map','games','game-4','factions']
const sources=[...aiSources,'direct','telegram','google','facebook','instagram','other']
function add(obj,key,n=1){obj[key]=(obj[key]||0)+n}
async function record(request,bucket,allowed){
 const h=request.headers
 if(request.method!=='POST'||h.get('origin')!==new URL(request.url).origin||h.get('x-mars')!=='metrics')return error('Forbidden',403)
 if(agentName(request)||allowed||h.get('sec-gpc')==='1'||/bot|crawler|spider|headless|preview/i.test(h.get('user-agent')||''))return new Response(null,{status:204})
 if(+h.get('content-length')>512)return error('Size')
 const body=await request.text()
 if(body.length>512)return error('Size')
 let d
 try{d=JSON.parse(body)}catch{return error('Format')}
 const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x)
 if(!d||!uuid(d.browser)||!uuid(d.session)||!sources.includes(d.source)||!['mobile','desktop'].includes(d.device)||!['page','event','audio'].includes(d.type)||typeof d.key!=='string')return error('Fields')
 if(d.type==='page'?!(pages.includes(d.key)||/^(?:(?:artifact-|event-)(?:new-|note)?\d+|new-\d{13}|entry-[a-z0-9-]{1,75}\.html)$/.test(d.key)):d.type==='event'?!/^(story|note)(new-\d{13}|\d{1,3})$/.test(d.key):!/^\/media\/audio\/[a-f0-9-]{36}$/.test(d.key))return error('Key')
 if(d.referral!==undefined&&(d.type!=='page'||!aiSources.includes(d.referral)))return error('Referral')
 const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))).slice(0,12),b=>b.toString(16).padStart(2,'0')).join('')
 const visitor=await hash(d.browser),session=await hash(d.session)
 const key=trafficKey(dayKey(Date.now()),parseInt(visitor[0],16)%2)
 for(let i=0;i<5;i++){
  const old=await bucket.get(key)
  const stats=old?await old.json():{visitors:{},sessions:{},page:{},event:{},audio:{}}
  stats.visitors[visitor]??=[d.source,d.device]
  stats.sessions[session]=1
  add(stats[d.type],d.key)
  if(d.referral)add(stats.referrals??={},d.referral)
  try{
   if(await bucket.put(key,JSON.stringify(stats),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}}))return new Response(null,{status:204})
  }catch(e){if(i===4)throw e}
  await new Promise(resolve=>setTimeout(resolve,750+Math.random()*750))
 }
 return error('Busy',503)
}
const dayMs=86400000
const firstTrafficDay=Date.parse('2026-12-15')
const isoDay=t=>new Date(t).toISOString().slice(0,10)
// Only the first two distinct Kyiv dates are needed for cumulative retention.
function observeDay(history,parts,time){
 for(const part of parts)if(part)for(const id of Object.keys(part.visitors)){
  const dates=history[id]??=[time]
  if(dates.length===1&&dates[0]<time)dates.push(time)
 }
}
async function audienceHistory(bucket,end){
 const key='traffic/retention/v1'
 const saved=await bucket.get(key)
 const state=saved?await saved.json():{next:firstTrafficDay,history:{}}
 // Re-read yesterday to allow in-flight visits across midnight.
 const initialDay=state.next
 const stop=Math.min(end-dayMs,state.next+30*dayMs)
 if(state.next<stop){
  for(;state.next<stop;state.next+=dayMs){
   const day=isoDay(state.next)
   const parts=await Promise.all([0,1].map(async n=>(await bucket.get(trafficKey(day,n)))?.json()))
   observeDay(state.history,parts,state.next)
  }
  await bucket.put(key,JSON.stringify(state),{onlyIf:saved?{etagMatches:saved.etag}:{etagDoesNotMatch:'*'}})
  if(state.next<end-dayMs)return null
  // A large backfill and a full month report may exceed the request budget.
  if(stop-initialDay>dayMs)return null
 }
 return state.history
}
function audienceMetrics(history,visitors,start,end,sessions){
 let returning=0
 for(const id of visitors)if(history[id][0]<start)returning++
 const retention=[1,7,30].map(days=>({days,eligible:0,returned:0}))
 for(const [first,second] of Object.values(history))for(const window of retention){
  const until=first+window.days*dayMs
  if(until>=end)continue
  window.eligible++
  if(second!==undefined&&second<=until)window.returned++
 }
 return {newVisitors:visitors.size-returning,returningVisitors:returning,
  returnRate:visitors.size?returning/visitors.size:null,
  sessionsPerVisitor:visitors.size?sessions/visitors.size:null,retention}
}
async function traffic(bucket,range){
 const today=dayKey(Date.now()),end=Date.parse(today)
 const count=range==='today'?1:range==='week'?7:Number(today.slice(-2))
 const days=Array.from({length:count},(_,i)=>new Date(end-(count-i-1)*86400000).toISOString().slice(0,10))
 const history=await audienceHistory(bucket,end)
 if(!history)return json({building:true},202)
 const result={agents:{},referrals:Object.fromEntries(aiSources.map(x=>[x,0])),days:[],page:{},event:{},audio:{},sources:{},devices:{},visitors:0,sessions:0,views:0}
 const visitors=new Set(),sessions=new Set()
 const dates=count===1?[isoDay(end-dayMs),today]:days
 for(let i=0;i<dates.length;i+=2){
  const batch=await Promise.all(dates.slice(i,i+2).map(day=>Promise.all((day<days[0]?[0,1]:[0,1,'agents']).map(async n=>(await bucket.get(trafficKey(day,n)))?.json()))))
  for(const [offset,parts] of batch.entries()){
   const date=dates[i+offset]
   if(date<days[0]){observeDay(history,parts,Date.parse(date));continue}
   for(const [k,n] of Object.entries(parts.pop()||{}))add(result.agents,k,n)
   if(Date.parse(date)>=end-dayMs)observeDay(history,parts,Date.parse(date))
   const row={day:date,visitors:0,views:0}
   for(const p of parts.filter(Boolean)){
    for(const [key,[source,device]] of Object.entries(p.visitors)){
     row.visitors++
     if(!visitors.has(key)){visitors.add(key);add(result.sources,source);add(result.devices,device)}
    }
    for(const key of aiSources)add(result.referrals,key,p.referrals?.[key]||0)
    for(const key of Object.keys(p.sessions))sessions.add(key)
    for(const type of ['page','event','audio'])for(const [key,n] of Object.entries(p[type])){
     add(result[type],key,n)
     if(type==='page')row.views+=n
    }
   }
   result.views+=row.views;result.days.push(row)
  }
 }
 result.visitors=visitors.size;result.sessions=sessions.size
 Object.assign(result,audienceMetrics(history,visitors,Date.parse(days[0]),end,result.sessions))
 return json(result)
}
