import { projectRoot } from './project.ts'
import { spawnSync } from 'node:child_process'
import { closeSync, openSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { ensureWorker, notices, readOptional, stateDir } from './jobs.ts'

type Cursor = {
  last: number
  reported?: number
  stops: Record<string,{key:string, sequence:number}>
}

// Number stops as they become visible, not by wall time. Two issues can stop
// in the same millisecond. Keep only the latest identity for each issue.
function poll(root:string, after?:number) {
  const file = join(stateDir(root),'wait.json')
  const fd = openSync(file+'.lock','a',0o600)
  try {
    if (spawnSync('flock',['3'],{stdio:['ignore','ignore','inherit',fd]}).status !== 0) {
      throw new Error('Cannot lock the wait cursor.')
    }
    const data = readOptional(file)
    const cursor:Cursor = data ? JSON.parse(data) : {last:0,stops:{}}
    cursor.reported ??= cursor.last
    const since = after ?? cursor.reported
    if (since > cursor.last) throw new Error('Cursor is ahead of this project.')
    const messages:string[] = []
    const items = notices(root)
    // A missing file has no modification time. A healthy observation ends
    // that outage, even if this poll otherwise has nothing to report.
    const recovered = cursor.stops.profile && !items.some(item=>item.scope==='profile')
    if (recovered) delete cursor.stops.profile
    for (const {scope,key,message} of items) {
      if (!key) continue
      let stop = cursor.stops[scope]
      if (stop?.key !== key) {
        stop = cursor.stops[scope] = {key,sequence:++cursor.last}
      }
      if (stop.sequence > since) messages.push(message)
    }
    if (after === undefined) cursor.reported = cursor.last
    if (messages.length || recovered) {
      writeFileSync(file+'.tmp',JSON.stringify(cursor),{mode:0o600,flush:true})
      renameSync(file+'.tmp',file)
    }
    return {messages, last:cursor.last}
  } finally { closeSync(fd) }
}

export async function wait(args:string[]) {
  const usage = 'Usage: pipeline wait [--after cursor] [--timeout seconds]'
  let after:number|undefined
  let seconds:number|undefined
  while (args.length) {
    const arg = args.shift()
    if (arg === '--after') {
      const value = args.shift()
      if (after !== undefined || !value || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) throw new Error(usage)
      after = Number(value)
    } else {
      const value = arg === '--timeout' ? args.shift() : arg
      if (seconds !== undefined || !value || !/^\d+(\.\d+)?$/.test(value) || !Number.isFinite(Number(value))) throw new Error(usage)
      seconds = Number(value)
    }
  }
  const root = projectRoot()
  const end = performance.now() + (seconds ?? Infinity)*1000
  let check = 0
  while (true) {
    if (performance.now() >= check) {
      ensureWorker(root)
      check = performance.now()+1000
    }
    const {messages,last} = poll(root,after)
    const left = end-performance.now()
    if (messages.length || left <= 0) return (messages.join('\n') || 'Timed out.')+'\nCursor: '+last
    await delay(Math.min(100,left))
  }
}
