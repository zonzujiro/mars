import { randomInt } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import { once } from 'node:events'
import { join } from 'node:path'
import { createReadStream, realpathSync, statSync, writeFileSync, renameSync } from 'node:fs'
import { websitePort } from './project.ts'
import { readOptional, stateDir } from './jobs.ts'
import { overview } from './watch.ts'
import { taskPaths } from './state.ts'

const host='127.0.0.1'
const dist=join(import.meta.dirname,'../web/dist')

// Bind directly to a candidate so another worker cannot take it between
// checking and listening. Only a first start can try another port.
async function listen(server:Server,port:number) {
  if (port) {
    server.listen(port,host)
    await once(server,'listening')
    return port
  }
  const range=readOptional('/proc/sys/net/ipv4/ip_local_port_range') ?? '32768 60999'
  const [low,high]=range.trim().split(/\s+/).map(Number)
  const first=low!>16000?16000:high!+1
  const end=low!>16000?low!:65536
  if (first>=end) throw new Error('Set website_port in the profile.')
  const start=randomInt(first,end)
  for (let i=0;i<end-first;i++) {
    const candidate=first+(start-first+i)%(end-first)
    try {
      server.listen(candidate,host)
      await once(server,'listening')
      return candidate
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code!=='EADDRINUSE') throw error
    }
  }
  throw new Error('No free website port. Set website_port in the profile.')
}

function resource(root:string,url:string):[string,string] | undefined {
  if (/^\/(task\/[1-9]\d*)?$/.test(url)) return [join(dist,'index.html'),'text/html']
  if (/^\/assets\/[\w-]+\.(js|css)$/.test(url)) return [join(dist,url),url.endsWith('.js')?'text/javascript':'text/css']
  const match=/^\/files\/([1-9]\d*)\/(record\.md|start\/(?:setup\.log|changes\.txt)|setup\.log|\d+-[A-Za-z]+\/(?:live\.jsonl|stderr\.log))$/.exec(url)
  if (!match) return
  const paths=taskPaths(root,match[1]!)
  const file=match[2]==='record.md'?paths.record:join(paths.state,match[2]!)
  if (realpathSync(file)===file) return [file,'text/plain']
}

export async function website(root:string) {
  let authority=''
  const server=createServer(async (req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
    if (req.headers.host!==authority) return res.writeHead(403).end()
    if (req.method!=='GET') return res.writeHead(405).end()
    try {
      const query=/^\/overview(?:\/([1-9]\d*))?$/.exec(req.url!)
      if (query) {
        const data=JSON.stringify(await overview(root,query[1]))
        return res.writeHead(200,{'Content-Type':'application/json'}).end(data)
      }
      const file=resource(root,req.url!)
      if (file && statSync(file[0]).isFile()) {
        res.setHeader('Content-Type',file[1]+'; charset=utf-8')
        createReadStream(file[0]).on('error',()=>res.destroy()).pipe(res)
        return
      }
    } catch { /* A file may disappear between snapshots. */ }
    res.writeHead(404).end()
  })
  const file=join(stateDir(root),'website.json')
  const previous=JSON.parse(readOptional(file) || '{}')
  let port=previous.port ?? (previous.url?Number(new URL(previous.url).port):0)
  let error:string|undefined
  try { port=websitePort(root) ?? port }
  catch { /* The live page reports profile errors until the file is fixed. */ }
  try {
    port=await listen(server,port)
    authority=host+':'+port
  } catch (e) {
    error=(e as NodeJS.ErrnoException).code==='EADDRINUSE'
      ? 'Website port '+port+' is already in use. Free it and run pipeline restart.'
      : 'Website unavailable. '+String(e)
  }
  const url=error?undefined:'http://'+authority+'/'
  writeFileSync(file+'.tmp',JSON.stringify({pid:process.pid,port,url,error}))
  renameSync(file+'.tmp',file)
  return server
}
