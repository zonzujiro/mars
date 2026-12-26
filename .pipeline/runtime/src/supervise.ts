import { redact } from './redact.ts'
// This detached process holds a duplicate of the runner's flock (fd 3).
// A Linux child subreaper adopts even double-forked, setsid'd descendants.
// Successful setup services survive. Reap all other descendants before exit.
import { recordServices } from './services.ts'
import { dirname, join } from 'node:path'
import { spawn } from 'node:child_process'
import { dlopen } from 'node:ffi'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'

const { functions } = dlopen(null, {
  prctl: { arguments: ['i32', 'u64', 'u64', 'u64', 'u64'], return: 'i32' },
  waitpid: { arguments: ['i32', 'pointer', 'i32'], return: 'i32' },
})
if (functions.prctl(36, 1n, 0n, 0n, 0n) !== 0) throw new Error('Cannot become a child subreaper')

const [owner, services, kind, endFile, command, ...args] = process.argv.slice(2)
const orphan = () => process.ppid !== Number(owner)
// A quiet agent may spend minutes without emitting a single event. Keep
// independent evidence of its time even when the exit report never arrives.
const heartbeat = endFile && join(dirname(endFile), 'heartbeat')
let lastBeat = 0
function beat() {
  const now = Date.now()
  if (!heartbeat || now - lastBeat < 100) return
  writeFileSync(heartbeat, String(now), { flush: true })
  lastBeat = now
}

const children = () => readFileSync(`/proc/self/task/${process.pid}/children`, 'utf8').split(/\s+/).filter(Boolean).map(Number)

const logs:Promise<void>[]=[]
let code = 1
if (!orphan()) {
  beat()
  // Keep a copy of the lock in the agent if this supervisor is killed.
  // Masked logs use pipes, so output after a supervisor loss cannot be recovered.
  // Never pass it to setup services that will outlive the command.
  const variable=process.env.PIPELINE_MASK_VARIABLE
  delete process.env.PIPELINE_MASK_VARIABLE
  const secret=variable && process.env[variable]
  const log=secret ? 'pipe' : 'inherit'
  const child = spawn(command!, args, {
    stdio: kind === 'agent' ? ['inherit', log, log, 3] : 'inherit',
  })
  if (kind==='agent' && secret) {
    logs.push(redact(child.stdout!,1,secret),redact(child.stderr!,2,secret))
  }
  if (endFile && child.pid) {
    try { writeFileSync(join(dirname(endFile),'agent.pid'),String(child.pid)) }
    catch { child.kill('SIGKILL') }
  }
  const timer = setInterval(() => {
    try { beat() } catch { child.kill('SIGKILL') }
    if (orphan() && kind !== 'git') child.kill('SIGKILL')
  }, 10)
  // An adopted process that has ended looks alive until it is reaped, and whoever waits for it waits forever.
  // Node reaps the command itself.
  const reaper = setInterval(() => {
    for (const pid of children()) if (pid !== child.pid) functions.waitpid(pid, 0n, 1)
  }, 500)
  code = await new Promise<number>(resolve => {
    child.on('error', error => { console.error(error.message); resolve(127) })
    child.on('exit', status => resolve(status ?? 128))
  })
  clearInterval(timer)
  clearInterval(reaper)
}

// Reap exited children before enumerating survivors. An unreaped child
// cannot have its PID reused. Killing a parent may expose another generation.
const keepServices = kind === 'setup' && code === 0 && !orphan()
if (keepServices) recordServices(services!)
while (!keepServices) {
  const pid = functions.waitpid(-1, 0n, 1)
  if (pid > 0) continue
  const left = children()
  if (!left.length && pid < 0) break
  for (const id of left) process.kill(id, 'SIGKILL')
  await delay(5)
}
await Promise.all(logs)
if (endFile) {
  writeFileSync(endFile + '.tmp', JSON.stringify({ finishedAt: Date.now(), code, interrupted: orphan() }))
  renameSync(endFile + '.tmp', endFile)
}
process.exitCode = code
