import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'

// A subreaper sees setup daemons even when they start a new session and
// clear their environment. Never use a saved PID alone after a restart.
const boot = readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim()
function identity(pid: string) {
  try {
    const stat = readFileSync('/proc/'+pid+'/stat','utf8')
    const fields = stat.slice(stat.lastIndexOf(')')+2).split(' ')
    if (fields[0] !== 'Z' && fields[19]) return boot+' '+pid+' '+fields[19]
  } catch { /* Already gone or inaccessible. */ }
}

export function recordServices(file: string) {
  const children = readFileSync(`/proc/self/task/${process.pid}/children`,'utf8').trim()
  if (!children) return
  for (const pid of children.split(' ')) {
    const id = identity(pid)
    if (id) appendFileSync(file, id+'\n', {mode:0o600,flush:true})
  }
}

function processes(key: string, known: Set<string>) {
  const tag = 'PIPELINE_TASK_KEY='+key
  const found = new Map<string,string>()
  for (const pid of readdirSync('/proc')) {
    if (!/^\d+$/.test(pid)) continue
    const id = identity(pid)
    if (!id) continue
    try {
      if (known.has(id) || readFileSync('/proc/'+pid+'/environ','utf8').split('\0').includes(tag)) {
        found.set(pid,id)
      }
    } catch { /* Exited or owned by another user. */ }
  }
  return found
}

export function serviceProcesses(file: string, key: string) {
  const known = new Set(existsSync(file) ? readFileSync(file,'utf8').split('\n') : [])
  return processes(key,known)
}

export async function stopServices(file:string,key:string,graceSeconds=10) {
  function signal(live:Map<string,string>,name:NodeJS.Signals) {
    for (const [pid,id] of live) {
      if (identity(pid)!==id) continue
      try { process.kill(Number(pid),name) }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error }
    }
  }
  const live=serviceProcesses(file,key)
  if (!live.size) return
  signal(live,'SIGTERM')
  const deadline=performance.now()+graceSeconds*1000
  for (;;) {
    const left=serviceProcesses(file,key)
    if (!left.size) return
    const now=performance.now()
    if (now>=deadline+1000) throw new Error('Services still running: '+[...left.keys()].join(', '))
    if (now>=deadline) signal(left,'SIGKILL')
    await delay(50)
  }
}

// Agent subprocesses also carry the task key. Count only setup daemons.
export function servicesUp(file:string) {
  return existsSync(file) && readFileSync(file,'utf8').split('\n').some(line=>{
    const pid=line.split(' ')[1]
    return pid && identity(pid)===line
  })
}
