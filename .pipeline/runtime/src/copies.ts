import { execFile } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { access, readdir } from 'node:fs/promises'
import { disposableIgnored, directoryAccess } from './cleanup.ts'
import { dirname, join, relative } from 'node:path'
import { promisify } from 'node:util'
import { readProfile } from './project.ts'

const execute=promisify(execFile)
const interval=60000
const slowMinutes=10
const slowNote='slow drive, checked every '+slowMinutes+' minutes'
const mounted=(path:string)=>path.startsWith('/mnt/')
const timeout=(path:string)=>mounted(path)?120000:5000
async function inspect(cwd:string,...args:string[]) {
  const options=['--no-optional-locks','-C',cwd,'-c','core.fsmonitor=false']
  if (mounted(cwd) && args[0]==='status') options.push('-c','core.fileMode=false')
  const {stdout}=await execute('git',[...options,...args],{
    signal:shutdown.signal,env:{...process.env,GIT_NO_LAZY_FETCH:'1'},
    timeout:timeout(cwd),maxBuffer:16*1024*1024
  })
  return stdout
}

// Git can collapse a whole ignored parent even when only some of its
// descendants are disposable. Descend only until a pattern covers the tree.
async function allowed(path:string,file:string,patterns:string[]):Promise<boolean> {
  shutdown.signal.throwIfAborted()
  if (disposableIgnored(file.replace(/\/$/,''),patterns)) return true
  if (!file.endsWith('/') || !patterns.length) return false
  for (const entry of await readdir(join(path,file),{withFileTypes:true})) {
    if (!await allowed(path,file+entry.name+(entry.isDirectory()?'/':''),patterns)) return false
  }
  return true
}

async function scanIgnored(path:string,patterns:string[]) {
  const ignored=await inspect(path,'ls-files','-z','--others','--ignored','--directory','--exclude-standard')
  for (const file of ignored.split('\0')) {
    if (file && !await allowed(path,file,patterns)) return false
  }
  // A read-only directory can break removal even inside disposable output.
  // Bound this separate permission check and fail closed on timeout.
  const {stdout}=await execute('find',['.','-type','d','!','(','-writable','-executable',')','-print','-quit'],
    {cwd:path,signal:shutdown.signal,timeout:timeout(path)})
  return !stdout
}

// Check only registered copies under the project's managed directory. A
// clean status alone misses hidden edits, ignored files and unmerged commits.
async function clean(root:string,path:string,entry:string[],main:string,common:string,patterns:string[]) {
  const head=entry.find(line=>line.startsWith('HEAD '))?.slice(5)
  if (!head || entry.some(line=>/^(locked|prunable)/.test(line))) return false
  try {
    const actual=await inspect(path,'rev-parse','--path-format=absolute','--show-toplevel','--git-common-dir','HEAD')
    if (actual!==[path,common,head,''].join('\n')) return false
    await inspect(root,'merge-base','--is-ancestor',head,'refs/heads/'+main)
    const index=await inspect(path,'ls-files','-v','-z')
    if (index.split('\0').some(row=>/^[a-zS] /.test(row))) return false
    if (await inspect(path,'status','--porcelain','--untracked-files=normal','--ignore-submodules=none')) return false
    await access(dirname(path),directoryAccess)
    return await scanIgnored(path,patterns)
  } catch { return false }
}

type Other={path:string,branch:string,summary:string,work?:boolean,checked?:number}
const statusArgs=['status','--porcelain=v1','-z','--no-renames','--untracked-files=normal','--ignore-submodules=none']

async function changes(path:string) {
  const rows=(await inspect(path,...statusArgs)).split('\0')
  return {
    dirty:rows.some(row=>row && !row.startsWith('?? ')),
    untracked:rows.some(row=>row.startsWith('?? '))
  }
}

async function history(root:string,head:string,main:string) {
  const counts=await inspect(root,'rev-list','--count',head,'--not','--remotes')
  const ahead=await inspect(root,'rev-list','--count',main+'..'+head)
  return {merged:Number(ahead)===0,count:Number(counts)}
}

// Each worker serves one project. Publish results progressively and never
// queue a second pass while a large repository is still being read.
const managed=new Map<string,boolean>()
const others=new Map<string,Other>()
let next=0, busy=false, slowBusy=false, previous=''
let refs=''
const historyByHead=new Map<string,ReturnType<typeof history>>()
let unavailable=false
const shutdown=new AbortController()

export function stopInspections() {
  shutdown.abort()
}

async function refresh(root:string,base:string,names:string[],full:boolean) {
  const profile=readProfile(root,'Agree')
  const common=(await inspect(root,'rev-parse','--path-format=absolute','--git-common-dir')).trim()
  const list=await inspect(root,'-c','core.quotePath=false','worktree','list','--porcelain')
  const entries=new Map(list.split('\n\n').filter(Boolean).map(block=>{
    const lines=block.split('\n')
    return [lines[0]!.slice('worktree '.length),lines]
  }))
  unavailable=false
  for (const path of others.keys()) if (!entries.has(path)) others.delete(path)
  const main='refs/heads/'+profile.main
  const current=main+'\n'+await inspect(root,'for-each-ref','--format=%(objectname)',main,'refs/remotes')
  if (current!==refs) {
    historyByHead.clear()
    refs=current
  }
  const heads=new Set([...entries.values()].flat().filter(line=>line.startsWith('HEAD ')))
  for (const head of historyByHead.keys()) if (!heads.has('HEAD '+head)) historyByHead.delete(head)
  const jobs:Array<()=>Promise<void>>=[]
  const slowJobs:typeof jobs=[]
  for (const name of names) {
    if (!full && managed.has(name)) continue
    const path=join(base,name)
    const entry=entries.get(path)
    jobs.push(async()=>{
      managed.set(name,!!entry && await clean(root,path,entry,profile.main,common,profile.disposableFolders))
    })
  }
  for (const [path,entry] of entries) {
    if (/^\d+\/start-copy$/.test(relative(join(root,'.pipeline/state'),path))) continue
    if (path===base || path.startsWith(base+'/') || entry.includes('bare')) continue
    if (!full && others.has(path)) continue
    const head=entry.find(line=>line.startsWith('HEAD '))?.slice(5)
    const branch=entry.find(line=>line.startsWith('branch refs/heads/'))?.slice(18) ?? 'detached HEAD'
    const slow=mounted(path)
    const previous=others.get(path)
    if (slow && (slowBusy || (previous?.checked && Date.now()-previous.checked<slowMinutes*interval))) continue
    const row=previous ?? {path,branch,summary:'Checking…'}
    others.set(path,row)
    const queue=slow?slowJobs:jobs
    queue.push(async()=>{
      try {
        if (!head) throw new Error('No HEAD')
        const actual=await inspect(path,'rev-parse','--path-format=absolute','--show-toplevel','--git-common-dir','HEAD')
        if (actual!==[path,common,head,''].join('\n')) throw new Error('Checkout changed')
        const state=await changes(path)
        if (!historyByHead.has(head)) historyByHead.set(head,history(root,head,main).catch(error=>{
          historyByHead.delete(head)
          throw error
        }))
        const {merged,count}=await historyByHead.get(head)!
        const summary=[merged?'merged':'not merged',count+' unpushed commit'+(count===1?'':'s'),
          state.dirty?'uncommitted changes':'no uncommitted changes',
          state.untracked?'untracked files':'no untracked files'].join(' · ')
        if (others.get(path)===row) others.set(path,{path,branch,summary,checked:Date.now(),
          work:count>0 || state.dirty})
      } catch {
        if (others.get(path)===row) others.set(path,{path,branch,checked:Date.now(),
          summary:slow?'Read failed':'Cannot verify this copy'})
      }
    })
  }
  async function run(queue:typeof jobs) {
    while (queue.length && !shutdown.signal.aborted) await queue.shift()!()
  }
  // Reserve at least one lane for local copies during a slow drive scan.
  if (slowJobs.length) {
    slowBusy=true
    void run(slowJobs).finally(()=>{ slowBusy=false })
  }
  await Promise.all(slowBusy?[run(jobs)]:[run(jobs),run(jobs)])
}

export function workingCopies(root:string,owned:Set<string>,archived:Set<string>,profileError?:string) {
  const base=join(root,'.pipeline/worktrees')
  const names=existsSync(base)?readdirSync(base,{withFileTypes:true})
    .filter(e=>e.isDirectory() && !owned.has(e.name)).map(e=>e.name):[]
  const key=JSON.stringify([names,profileError])
  if (!busy && (key!==previous || Date.now()>=next)) {
    previous=key
    busy=true
    for (const name of managed.keys()) if (!names.includes(name)) managed.delete(name)
    const full=unavailable || Date.now()>=next
    void refresh(root,base,names,full).catch(()=>{
      unavailable=true
      managed.clear()
    }).finally(()=>{
      if (full) next=Date.now()+interval*(mounted(root)?slowMinutes:1)
      busy=false
    })
  }
  const copies=names.map(name=>({name,task:archived.has(name)?name:undefined,clean:managed.get(name) ?? false}))
  const rows=[...others.values()].map(({path,branch,summary,work})=>({
    path,branch,work,label:relative(dirname(root),path) || '.',
    summary:mounted(path)?summary+' · '+slowNote:summary
  }))
  rows.sort((a,b)=>Number(!!b.work)-Number(!!a.work) || a.label.localeCompare(b.label))
  return {copies,others:rows,unavailable,checking:busy || slowBusy}
}
