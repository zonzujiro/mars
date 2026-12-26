import type { Table } from './record.ts'
import { spawnSync } from 'node:child_process'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Result, Step } from './steps.ts'

type CheckRuns = {runs:number, ms:number}
export type Commands = {waitedMs:number, helpers?:{runs:number, ms:number, summedMs:number}, longest:{text:string, ms:number}[], quick_checks:CheckRuns, full_checks:CheckRuns}

export type Attempt = {
  baseline?: string[]
  baselineHead?: string
  rulesBase?: string
  step: Step
  agent: string
  loginVersion?: string
  resume: boolean
  head?: string
  initialized?: boolean
  startedAt: number
  finishedAt?: number
  estimated?: boolean
  sessionId: string
  log: string
  result?: Result
  error?: string
  cause?: 'correction' | 'main moved' | 'red tests'
  detours?: string[]
  commands?: Commands
  full?: {head:string,output:string,code:number}
}

export type Task = {
  prototype?: string
  screen?: string
  working?: string
  completedAt?: number
  setupCommit?: string
  startCommit?: string
  startLane?: number
  startSession?: string
  savedStartAttempt?: number
  startDirectory?: string
  startNotice?: string
  operation?: { checking?:string, refreshing?:boolean, name:"Check"|"Setup"|"Merge", startedAt:number, minutes:number }
  jobId?: string
  signIn?: {agent:string,version:string}
  pause?: { agent:string, until:number }
  issue: string
  phase: 'paused' | 'preparing' | 'setup_failed' | 'running' | 'failed' | 'waiting_approval' | 'decision' | 'pending' | 'ready' | 'dropped' | 'opening' | 'shipping' | 'cleanup' | 'merged'
  lane?: number
  releaseError?: string
  serviceStopSeconds?: number
  serviceKey?: string
  leftovers?: string[]
  cleanupUnverified?: boolean
  ready?: import('./approval.ts').Snapshot
  filedFollowUps?: Record<string,number>
  filedTitles?: Record<string,string>
  filing?: {title:string, key:string, id:string, existing?:number}
  approval?: { skipped?:string[], followUps?: {block:string,key:string}[], proof: string, at: number }
  updateBase?: string
  pull?: { key: string, number?: number, lastBase?: string, sent?: string, landed?: string }
  destination?: string
  github?: { action: string, finished: boolean }
  request?: {key:string, rows:Table, text:string, number?:number}
  splits?: {number:number, rows:Table}[]
  base?: string
  rulesBase?: string
  checkedOut?: boolean
  setupError?: string
  resumeSetupError?: string
  retrySetup?: boolean
  step: Step
  comment?: string
  attempts: Attempt[]
  answers: { command: string, comment?: string, step: Step, at: number }[]
  criteria?: Table
  // The line in the record that says when the owner approved the criteria.
  frozen?: string
  correcting?: boolean
  reviewer?: string
  restore?: { baseline:string[], baselineHead?:string, message:string }
  resumeId?: string
  message?: string
  elapsed: Partial<Record<Step, number>>
  round?: {firstAttempt: number, startMs: number}
  stopId?: string
  waitingSince?: number
  ownerWaitMs: number
  revised?: boolean
}

export const queueTime = () => performance.timeOrigin+performance.now()

export function latestCheck(task:Task) {
  return task.attempts.findLast(a=>a.step==='Check' && a.result)
}

export function taskPaths(root: string, issue: string) {
  const dir = join(root, '.pipeline')
  const state = join(dir, 'state', issue)
  return {
    root, issue, state, serviceKey: undefined as string | undefined, turn: undefined as number | undefined, lock: undefined as number | undefined,
    startCopy: join(state,'start-copy'),
    snapshot: join(state, 'task.json'),
    record: join(dir, 'tasks', issue, 'record.md'),
    worktree: join(dir, 'worktrees', issue),
  }
}
export type Paths = ReturnType<typeof taskPaths>

export function load(paths: Paths): Task | undefined {
  if (!existsSync(paths.snapshot)) return
  return JSON.parse(readFileSync(paths.snapshot,'utf8'))
}

export function failed(phase:Task['phase']) {
  return phase==='failed' || phase==='setup_failed'
}

export function finished(phase:Task['phase']) {
  return ['merged','dropped'].includes(phase)
}

export function save(paths: Paths, task: Task) {
  if (finished(task.phase)) task.completedAt ??= Date.now()
  else delete task.completedAt
  const temp = paths.snapshot + '.tmp'
  writeFileSync(temp, JSON.stringify(task, null, 2) + '\n', { mode: 0o600, flush: true })
  renameSync(temp, paths.snapshot)
  // Keep a readable reservation even if task.json later becomes unreadable.
  // Setup never starts until both files are durable.
  const marker=join(paths.state,'lane')
  if (task.lane && !existsSync(marker)) {
    writeFileSync(marker+'.tmp',task.lane+'\n',{mode:0o600,flush:true})
    renameSync(marker+'.tmp',marker)
  }
}

export class IssueBusy extends Error {}

// flock locks the open file description shared with the helper. The kernel
// releases it on process death, even on SIGKILL. Never unlink the lock inode.
export async function withLock<T>(paths: Paths, run: () => Promise<T>): Promise<T> {
  mkdirSync(paths.state, { recursive: true, mode: 0o700 })
  const fd = openSync(join(paths.state, 'lock'), 'a')
  try {
    const lock = spawnSync('flock', ['-w', '0.2', '3'], { stdio: ['ignore', 'ignore', 'inherit', fd] })
    if (lock.error) throw lock.error
    if (lock.status === 1) {
      const task = load(paths)
      const run = task?.attempts.at(-1)
      const file = run && join(paths.state,dirname(run.log),'agent.pid')
      const detail = task?.phase === 'running' && file && existsSync(file)
        ? ' Last recorded agent PID '+readFileSync(file,'utf8')+'.' : ''
      throw new IssueBusy(`Issue #${paths.issue} is held by another session.` + detail)
    }
    if (lock.status !== 0) throw new Error('Could not acquire issue lock.')
    paths.lock = fd
    return await run()
  } finally {
    releaseTurn(paths)
    paths.lock = undefined
    closeSync(fd)
  }
}

export function held(paths: Paths) {
  return spawnSync('flock', ['-w', '0.1', join(paths.state, 'lock'), 'true']).status === 1
}

export class TurnBusy extends Error {}

export function takeTurn(paths: Paths, name='merge') {
  if (paths.turn !== undefined) return
  const fd = openSync(join(paths.state, '..', name+'.lock'), 'a')
  const result = spawnSync('flock', name==='merge' ? ['-n','3'] : ['3'], {stdio:['ignore','ignore','inherit',fd]})
  if (result.status !== 0) {
    closeSync(fd)
    if (result.status === 1) throw new TurnBusy('Waiting for merge turn.')
    throw new Error('Could not acquire the merge turn.')
  }
  paths.turn = fd
}

export function releaseTurn(paths: Paths) {
  if (paths.turn !== undefined) closeSync(paths.turn)
  paths.turn = undefined
}
