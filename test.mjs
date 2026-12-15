import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {resolve,extname} from 'node:path'
const worker=(await import('./dist/server/index.js')).default
const files=new Map()
const env={MARS_EDITOR_EMAIL:'editor@example.test',BUCKET:{
 async get(k){return files.get(k)},async head(k){return files.has(k)},
 async put(k,body,opts){
 const prev=files.get(k)
 if(opts&&(opts.onlyIf.etagMatches!==prev?.etag))return null
 const o={etag:crypto.randomUUID(),body,json:async()=>JSON.parse(body)}
 files.set(k,o);return o
}}}
const auth={'oai-authenticated-user-id':'1','oai-authenticated-user-email':env.MARS_EDITOR_EMAIL}
const call=(path,msg,who=auth,origin='https://example.test')=>worker.fetch(new Request('https://example.test'+path,{headers:{...who,origin,'x-mars':'editor'},...(msg?{method:'POST',body:JSON.stringify(msg)}:{})}),env)
const item={id:'new-1234567890123',cat:'people',title:'Test',body:'private'}
const req={action:'save',rev:0,item}
assert.equal((await call('/api/editor',null,{})).status,403)
env.MARS_SECOND_EDITOR_EMAIL='second@example.test'
const second={'oai-authenticated-user-id':'2','oai-authenticated-user-email':'Second@example.test'}
assert.equal((await call('/api/editor',null,second)).status,200)
assert.equal((await call('/api/editor',null,{'oai-authenticated-user-email':'second@example.test'})).status,403)
assert.equal((await call('/api/editor',req,{})).status,403)
assert.equal((await call('/api/editor',req,{...auth,'oai-authenticated-user-email':'other@example.test'})).status,403)
assert.equal((await call('/api/editor',req,auth,'https://wrong.test')).status,403)
assert.equal((await call('/api/editor',req)).status,200)
assert.equal((await call('/api/editor',req)).status,409)
assert.equal((await call('/api/content',null,{}).then(r=>r.text())).includes('private'),false)
assert.equal((await call('/api/editor',{...req,action:'publish',rev:1})).status,200)
assert.equal((await call('/api/content',null,{}).then(r=>r.json())).live[item.id].body,'private')
console.log('Access, isolation, stale writes and publication passed')
files.clear()
if(process.argv.includes('--serve')){
const origin='http://127.0.0.1:36782'
createServer(async(req,res)=>{
 try{
 const chunks=[];for await(const chunk of req)chunks.push(chunk)
 const u=new URL(req.url,origin)
 if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/media/')||u.pathname==='/organizer'){
 const r=await worker.fetch(new Request(u,{method:req.method,headers:{...req.headers,...(req.headers['x-public']?{}:auth)},body:chunks.length?Buffer.concat(chunks):undefined}),env)
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));return
 }
 const path=resolve('dist/client','.'+(u.pathname==='/'?'/index.html':u.pathname))
 if(!path.startsWith(resolve('dist/client')))throw Error()
 const data=readFileSync(path)
 res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html;charset=utf-8','.webp':'image/webp'})[extname(path)]||'application/octet-stream')
 res.end(data)
 }catch{res.writeHead(404);res.end()}
}).listen(36782,'127.0.0.1')
}
