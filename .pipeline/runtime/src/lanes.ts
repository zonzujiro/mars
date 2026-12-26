import { spawnSync } from 'node:child_process'
import { closeSync, openSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { failed, load, save, taskPaths, type Paths, type Task } from './state.ts'
import { stopServices } from './services.ts'

export function freeLane(used:Set<number>,limit:number) {
  for (let lane=1;lane<=limit;lane++) if (!used.has(lane)) return lane
}

export function reservation(paths:Paths) {
  try {
    const lane=Number(readFileSync(join(paths.state,'lane'),'utf8'))
    if (!Number.isSafeInteger(lane) || lane<1) throw new Error('Unreadable lane for #'+paths.issue)
    return lane
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code!=='ENOENT') throw error
  }
}

function loadReservation(paths:Paths) {
  try { return load(paths)?.lane }
  catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    return reservation(paths)
  }
}

export class LaneBusy extends Error {}
export class Reschedule extends LaneBusy {}

// The worker reserves numbers in queue order before spawning. Serialize the
// durable claim too, since recovery may overlap a foreground task process.
export function claimLane(paths:Paths,task:Task,limit:number,requested?:number) {
  if (task.lane) return
  const dir=join(paths.state,'..')
  const fd=openSync(join(dir,'lanes.lock'),'a')
  try {
    if (spawnSync('flock',['3'],{stdio:['ignore','ignore','inherit',fd]}).status!==0)
      throw new Error('Cannot lock lane assignments.')
    const used=new Set<number>()
    for (const id of readdirSync(dir)) {
      if (!/^[1-9]\d*$/.test(id)) continue
      const other=taskPaths(paths.root,id)
      const lane=reservation(other) ?? loadReservation(other)
      if (lane) used.add(lane)
    }
    const lane=requested ?? freeLane(used,limit)
    if (!lane || lane>limit || used.has(lane)) throw new LaneBusy('Waiting for a free lane.')
    task.lane=lane
    save(paths,task)
  } finally { closeSync(fd) }
}

export function startCopy(paths:Paths,task:Task) {
  return {...paths,state:join(paths.state,'start'),worktree:paths.startCopy,serviceKey:task.serviceKey+'-start'}
}

export async function drainLane(paths:Paths,task:Task) {
  const run=startCopy(paths,task)
  await stopServices(join(run.state,'services'),run.serviceKey,task.serviceStopSeconds)
  await stopServices(join(paths.state,'services'),task.serviceKey!,task.serviceStopSeconds)
  rmSync(join(paths.state,'app-port'),{force:true})
}

export async function releaseLane(paths:Paths,task:Task) {
  if (!task.lane) return
  try { await drainLane(paths,task) }
  catch (error) {
    task.releaseError=String(error)
    save(paths,task)
    throw new LaneBusy(task.releaseError)
  }
  delete task.releaseError
  rmSync(join(paths.state,'lane'),{force:true})
  delete task.operation
  delete task.lane
  save(paths,task)
}

export function appPort(paths:Paths,task:Task) {
  if (!task.lane) return
  const file=join(paths.state,'app-port')
  try {
    const port=Number(readFileSync(file,'utf8'))
    if (Number.isInteger(port) && port>0 && port<=65535) return port
  } catch (error) { if ((error as NodeJS.ErrnoException).code!=='ENOENT') throw error }
}

export function shutdownNotice(task:Task) {
  if (task.releaseError) return task.releaseError+' Retrying shutdown.'
  if ((task.waitingSince || failed(task.phase)) && task.lane) return 'Services still running. Stopping them before releasing the lane.'
}

export function setupNotice(paths:Paths,task:Task) {
  if (task.resumeSetupError) return 'Setup failed on resume. Full log: '+join(paths.state,'setup.log')
}
