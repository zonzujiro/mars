import { servicesUp } from "./services.ts"
import { slowNotice } from "./clock.ts"
import { spawn, spawnSync } from 'node:child_process'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { active } from './pipeline.ts'
import { checkAnswer, describe, type Action } from './routing.ts'
import { failed, load, queueTime, save, taskPaths, withLock, type Paths } from './state.ts'
import { readProfile } from './project.ts'

export function stateDir(root:string) {
  return join(root,'.pipeline/state')
}

function lock(fd:number,seconds:number) {
  const result = spawnSync('flock',['-w',String(seconds),'3'],{stdio:['ignore','ignore','inherit',fd]})
  if (result.status === 1) return false
  if (result.status !== 0) throw new Error('Cannot lock worker.')
  return true
}

// A concurrent wait must not win the election with its old environment
// between shutdown and restart. Only the worker inherits the lifetime lock.
export function ensureWorker(root:string, restart=false) {
  const dir = stateDir(root)
  mkdirSync(dir,{recursive:true,mode:0o700})
  const launch = openSync(join(dir,'launch.lock'),'a')
  try {
    if (!lock(launch,6)) throw new Error('Worker startup still in progress.')
    startWorker(root,dir,restart)
  } finally { closeSync(launch) }
}

function startWorker(root:string, dir:string, restart:boolean) {
  const file = join(dir,'worker.lock')
  const fd = openSync(file,'a')
  try {
    if (!lock(fd,0)) {
      if (!restart) return
      const pid = Number(readFileSync(join(dir,'worker.pid'),'utf8'))
      if (!Number.isSafeInteger(pid) || pid <= 1) throw new Error('Invalid worker PID.')
      // A saved PID alone may name an unrelated process after a crash.
      const holder = statSync('/proc/'+pid+'/fd/3',{throwIfNoEntry:false})
      const expected = statSync(file)
      if (holder && holder.dev === expected.dev && holder.ino === expected.ino) {
        try { process.kill(pid,'SIGTERM') }
        catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ESRCH') throw e }
      }
      if (!lock(fd,5)) throw new Error('The previous worker still holds the project lock.')
    }
    const log = openSync(join(dir,'worker.log'),'a',0o600)
    try {
      const worker = spawn(process.execPath,[join(import.meta.dirname,'worker.ts')],{
        cwd:root, detached:true, stdio:['ignore',log,log,fd],
      })
      worker.unref()
      if (!worker.pid) throw new Error('Cannot start worker.')
      writeFileSync(join(dir,'worker.pid'),String(worker.pid))
    } finally { closeSync(log) }
  } finally { closeSync(fd) }
}

export interface Job { id:string, queued:number, action:Action }
export const jobFile = (paths:Paths)=>join(paths.state,'job.json')
export const failureFile = (paths:Paths)=>join(paths.state,'command-error')

export function readOptional(file:string) {
  try { return readFileSync(file,'utf8') }
  catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e }
}

export function job(paths:Paths): Job | undefined {
  const data = readOptional(jobFile(paths))
  if (data) return JSON.parse(data)
}

export function issues(root:string) {
  return readdirSync(stateDir(root)).filter(id=>/^[1-9]\d*$/.test(id)).sort((a,b)=>Number(a)-Number(b))
}

// The issue lock protects the working copy through service shutdown. A
// separate short lock lets an answer replace an already consumed request.
function withQueueLock<T>(paths:Paths,change:()=>T) {
  const fd=openSync(join(paths.state,'job.lock'),'a')
  try {
    if (!lock(fd,5)) throw new Error('Cannot update queue for #'+paths.issue)
    return change()
  } finally { closeSync(fd) }
}

export function finishJob(paths:Paths,request?:Job,failure?:string,previousStopId?:string) {
  withQueueLock(paths,()=>{
    // A retry can already own the queue by the time the old services exit.
    if (job(paths)?.id!==request?.id) return
    if (failure) {
      writeFileSync(failureFile(paths),failure,{mode:0o600})
      // A retry can fail before its first checkpoint. In that case the saved
      // stop belongs to the previous attempt and the command error supersedes it.
      const task=previousStopId && load(paths)
      if (task && failed(task.phase) && task.stopId===previousStopId) {
        delete task.stopId
        save(paths,task)
      }
    }
    if (request) rmSync(jobFile(paths))
  })
}

// A start for an issue that is already queued or running adds nothing.
export const ALREADY = Symbol('already queued or running')

export async function enqueue(paths:Paths, action:Action): Promise<string[] | undefined | typeof ALREADY> {
  readProfile(paths.root,'Agree')
  function submit() {
    const task=load(paths)
    const previous=job(paths)
    if (previous) {
      const consumed=task && previous.id===task.jobId
      if (action.command==='start') {
        if (!consumed || !failed(task.phase)) return ALREADY
      } else if (!consumed || !task.waitingSince) throw new Error('An action is already queued for #'+paths.issue)
    }
    let notes
    if (action.command === 'approve' || action.command === 'send back') {
      if (!task) throw new Error('No task for issue #'+paths.issue)
      notes=checkAnswer(task,action)
      action.at = Date.now()
    }
    const file = jobFile(paths)
    const request:Job = {id:randomUUID(),queued:queueTime(),action}
    writeFileSync(file+'.tmp',JSON.stringify(request),{mode:0o600,flush:true})
    renameSync(file+'.tmp',file)
    rmSync(failureFile(paths),{force:true})
    return notes
  }
  const current=load(paths)
  if (current?.lane && (action.command==='start' ? failed(current.phase) : current.waitingSince))
    return withQueueLock(paths,submit)
  if (action.command==='start' && existsSync(jobFile(paths)) && !(current && failed(current.phase))) return ALREADY
  return withLock(paths,async()=>withQueueLock(paths,submit))
}

function version(path:string) {
  const stat = statSync(path,{bigint:true,throwIfNoEntry:false})
  return stat ? stat.ino+'-'+stat.mtimeNs : 'missing'
}

type Notice = {scope:string, key?:string, message:string}

export function notices(root:string, issue?:string) {
  const items:Notice[] = []
  try { readProfile(root,'Agree') }
  catch (error) {
    items.push({scope:'profile',key:version(join(root,'.pipeline/profile.yaml')),
      message:'Cannot use .pipeline/profile.yaml — '+error})
  }
  for (const id of issue ? [issue] : issues(root)) {
    const paths = taskPaths(root,id)
    try {
      const request = job(paths)
      const task = load(paths)
      if (task && failed(task.phase) && (!request || request.id===task.jobId) &&
          (task.stopId || !existsSync(failureFile(paths)))) {
        items.push({scope:id,key:task.stopId ?? version(paths.snapshot),message:describe(paths,task,false)})
        continue
      }
      if (task?.waitingSince && (!request || request.id===task.jobId) && (task.lane || request)) {
        items.push({scope:id,key:task.stopId ?? String(task.waitingSince),message:describe(paths,task,false)})
        continue
      }
      if (task?.releaseError) {
        items.push({scope:id,key:'release-'+task.lane+'-'+task.releaseError,
          message:'#'+id+' Lane '+task.lane+' — '+task.releaseError+' Retrying shutdown.'})
        continue
      }
      const slow = task && slowNotice(task)
      if (slow && !existsSync(failureFile(paths))) items.push({scope:"slow-"+id,...slow})
      if (request) {
        items.push({scope:id,message:task && request.id === task.jobId && active(task)
          ? describe(paths,task,false) : '#'+id+' queued'})
        continue
      }
      const error = readOptional(failureFile(paths))
      if (error) {
        items.push({scope:id,key:'error-'+version(failureFile(paths)),message:'#'+id+' '+error})
      } else if (task) {
        const key = task.phase==='merged' || task.phase==='dropped'
          ? 'cleanup-'+(task.pull?.landed ?? task.stopId)
          : task.waitingSince ? task.stopId ?? String(task.waitingSince)
          : undefined
        items.push({scope:id,key,message:describe(paths,task,false)})
      }
    } catch (error) {
      items.push({scope:id,key:'unreadable-'+version(paths.snapshot)+'-'+version(jobFile(paths)),
        message:'#'+id+' cannot read saved state: '+error})
    }
  }
  return items
}

export function report(root:string, issue?:string) {
  const items = notices(root,issue)
  if (issue && !items.length) throw new Error('No task for issue #'+issue)
  if (!issue) {
    const count = issues(root).filter(id=>servicesUp(join(stateDir(root),id,"services"))).length
    if (!items.length) items.push({scope:"empty",message:"No tasks."})
    items.push({scope:"services",message:"Services up: "+count+" task"+(count===1?"":"s")})
  }
  return items.map(item=>item.message).join('\n')
}
