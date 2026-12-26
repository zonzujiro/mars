import { freeLane, reservation } from './lanes.ts'
import { stopInspections } from './copies.ts'
import { recheckLeftovers } from "./cleanup.ts"
import { website } from "./website.ts"
import { spawn, type ChildProcess } from 'node:child_process'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { type Job, issues, job, failureFile } from './jobs.ts'
import { taskPaths, load, type Paths, type Task } from './state.ts'
import { existsSync, fstatSync, ftruncateSync } from 'node:fs'
import { readProfile } from './project.ts'
import { pausedUntil } from './usage.ts'
import { dropping } from './routing.ts'
import { active, loginReady } from './pipeline.ts'

delete process.env.CLAUDE_CODE_OAUTH_TOKEN
const root = process.cwd()
const running = new Map<string,{child:ChildProcess,lane:number}>()
const retry = new Map<string,number>()
const checking=new Map<string,Promise<void>>()
const cleanupRetry=new Map<string,{at:number,delay:number}>()
const shutdown=new AbortController()
let stopping = false
process.on('SIGTERM',()=>{
  stopping = true
  shutdown.abort()
  stopInspections()
  for (const {child} of running.values()) child.kill()
})

function checkCleanup(paths:Paths,task:Task) {
  const id=paths.issue
  const previous=cleanupRetry.get(id)
  if (checking.has(id) || (previous && Date.now()<previous.at)) return
  const check=recheckLeftovers(paths,task,shutdown.signal).then(pending=>{
    if (pending) {
      const delay=Math.min(120000,(previous?.delay ?? 1000)*2)
      cleanupRetry.set(id,{at:Date.now()+delay,delay})
    } else cleanupRetry.delete(id)
  }).catch(error=>{
    if (!stopping) console.error('Cannot verify cleanup for #'+id,error)
    cleanupRetry.set(id,{at:Date.now()+120000,delay:120000})
  }).finally(()=>checking.delete(id))
  checking.set(id,check)
}

// Zero tells the runner to yield at the next checkpoint that needs an app.
// Only a subsequent scheduling pass can assign a real lane in queue order.
function needsApp(task?:Task, request?:Job) {
  if (!task) return true
  if (task.phase==='shipping' || task.phase==='opening' || task.phase==='cleanup') return false
  const action=request?.action
  if (task.phase==='ready' && action?.command==='approve') return false
  if (action?.command==='send back') {
    if (dropping(action)) return false
  }
  return true
}

let nextCleanupCheck=0
function schedule() {
  const recheck=performance.now()>=nextCleanupCheck
  if (recheck) nextCleanupCheck=performance.now()+1000
  const used=new Set([...running.values()].map(run=>run.lane))
  const pending = []
  for (const id of issues(root)) {
    if (running.has(id)) continue
    const paths = taskPaths(root,id)
    if (Date.now() < (retry.get(id) ?? 0)) {
      const lane=reservation(paths)
      if (lane) used.add(lane)
      continue
    }
    let request, task
    try {
      task = load(paths)
      if (task?.lane) used.add(task.lane)
      if (!task && reservation(paths)) throw new Error('Missing snapshot for a reserved lane.')
      request = job(paths)
      if (!request && task?.lane && (!active(task) || existsSync(failureFile(paths)))) {
        pending.push({id,queued:0,lane:task.lane})
        continue
      }
      if (!request && recheck && task?.phase==="merged" && task.leftovers?.length && !existsSync(paths.worktree)) {
        checkCleanup(paths,task)
      }
      if (task?.pause && pausedUntil(task.pause.agent) > Date.now()) continue
    } catch (error) {
      console.error('Could not read state for #'+id,error)
      retry.set(id,Date.now()+5000)
      const lane=reservation(paths)
      if (lane) used.add(lane)
      continue
    }
    if (!request) {
      // Also recover work saved by an earlier foreground runner.
      if (!task || (!active(task) && !loginReady(task)) || existsSync(failureFile(paths))) continue
    }
    pending.push({id,queued:request?.queued ?? 0,lane:task?.lane ?? (needsApp(task,request) ? undefined : 0)})
  }
  if (!pending.length) return
  const limit = readProfile(root,'Agree').parallel
  for (const {id,lane:held} of pending.sort((a,b)=>a.queued-b.queued)) {
    const lane=held ?? freeLane(used,limit)
    if (lane===undefined) continue
    used.add(lane)
    const child = spawn(process.execPath,['--disable-warning=ExperimentalWarning',join(import.meta.dirname,'task.ts'),String(process.pid),id,String(lane)],
      {stdio:['inherit','inherit','inherit','ipc']})
    const run={child,lane}
    running.set(id,run)
    child.on('message',()=>{ run.lane=0 })
    child.on('error',console.error)
    child.on('close',code=>{
      running.delete(id)
      if (code !== 0) retry.set(id,Date.now()+500)
      else retry.delete(id)
    })
  }
}

const server = await website(root)
while (!stopping || running.size) {
  if (!stopping) {
    try {
      // Both output streams append to the same file, including task diagnostics.
      if (fstatSync(2).size > 1024*1024) ftruncateSync(2)
      schedule()
    }
    catch (error) { console.error(error); await delay(1000) }
  }
  await delay(75)
}
server.close()
server.closeAllConnections()
await Promise.all(checking.values())
