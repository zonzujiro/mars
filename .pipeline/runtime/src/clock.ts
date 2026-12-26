import { statSync, mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Attempt, Commands, Paths, Task } from './state.ts'
import { detours } from './drift.ts'

const minute = 60_000
// What a step usually takes. Nothing stops a step that takes longer.
export const budgetMinutes = { Agree:5, Prototype:10, Build:25, Check:12, Merge:3 }

export function lastEvidence(paths: Paths, run: Attempt) {
  const live = join(paths.state, run.log)
  const dir = dirname(live)
  const files = [live, ...['heartbeat', 'stderr.log', 'brief.md'].map(file => join(dir, file))]
  return lastModified(run.startedAt,files)
}

export function copySetupDuration(paths:Paths,startedAt:number) {
  const files=['','start'].flatMap(dir=>
    ['heartbeat','exit.json','setup.log'].map(name=>join(paths.state,dir,name)))
  return lastModified(startedAt,files)-startedAt
}

function lastModified(startedAt:number,files:string[]) {
  const timestamps = files.map(file => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0)
  return Math.max(startedAt, ...timestamps.map(Math.ceil))
}

// A round starts when the task moves to a step, and lasts through its retries, questions and corrections.
export function beginRound(task: Task) {
  task.round = {firstAttempt: task.attempts.length, startMs: task.elapsed[task.step] ?? 0}
}

export function summary(task: Task) {
  const totalMs = Object.values(task.elapsed).reduce((a, b) => a + b, 0)
  const targetMinutes = task.attempts.some(a=>a.step==='Prototype') || task.revised ? 60 : 40
  return {
    issue: task.issue, budgetMinutes, elapsedMs: task.elapsed, ownerWaitMs: task.ownerWaitMs,
    ownerWaitSince: task.waitingSince,
    estimatedRuns: task.attempts.flatMap((a, i) => a.estimated ? [i + 1] : []),
    totalMs, targetMinutes, missed: totalMs > targetMinutes * minute,
    reviews: task.attempts.filter(a => a.step === 'Check' && a.result).length,
    stops: task.answers.length + Number(!!task.waitingSince),
    route: task.attempts.map(a => a.step),
  }
}

// For the owner's message: the total, and why it took longer than the target.
export function timeTaken(task: Task) {
  const {totalMs, targetMinutes, missed} = summary(task)
  const why = missed ? task.attempts.flatMap(run => run.detours ?? []).map(line => line.replace(/^Detour: /,'')) : []
  return `Time: ${Math.round(totalMs/minute)} minutes, target ${targetMinutes}.${why.length ? ' Why longer: '+why.join(' ') : ''}`
}

// Where the time of these attempts went, in one line for the owner and for Build.
export function commandTime(runs: Attempt[], read: (run: Attempt) => Commands) {
  const times = runs.map(run => run.commands ?? read(run))
  const minutes = (ms: number[]) => Math.round(ms.reduce((a, b) => a + b, 0) / minute)
  const total = minutes(runs.map(run => (run.finishedAt ?? Date.now()) - run.startedAt))
  const checks = (['quick_checks', 'full_checks'] as const).map(key => {
    const count = times.reduce((sum, time) => sum + time[key].runs, 0)
    const spent = minutes(times.map(time => time[key].ms))
    return (count || spent) && `${key}: ${count}x, ${spent} min.`
  })
  const helpers = times.flatMap(time => time.helpers ?? [])
  const longest = times.flatMap(time => time.longest).sort((a, b) => b.ms - a.ms)[0]
  return [`Commands took ${minutes(times.map(time => time.waitedMs))} of ${total} minutes.`, ...checks,
    helpers.length && `Helpers: ${helpers.reduce((sum, {runs}) => sum + runs, 0)}, ${minutes(helpers.map(h => h.ms))} min, one after another ${minutes(helpers.map(h => h.summedMs))}.`,
    longest && longest.ms >= minute && `Longest: ${minutes([longest.ms])} min, ${longest.text.slice(0, 100)}`].filter(Boolean).join(' ')
}

export function logTime(paths: Paths, task: Task) {
  const dir = join(paths.root, '.pipeline/state/time')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, task.issue + '.jsonl')
  const commands = task.attempts.filter(a => a.commands).map(a => ({step: a.step, totalMs: a.finishedAt! - a.startedAt, ...a.commands}))
  writeFileSync(file + '.tmp', JSON.stringify({...summary(task), detours: detours(task), commands}) + '\n', { mode: 0o600 })
  renameSync(file + '.tmp', file)
}

export function currentOperation(task:Task) {
  if (task.phase === 'running') {
    const run = task.attempts.at(-1)
    if (run && !run.finishedAt) return {name:run.step, startedAt:run.startedAt, minutes:budgetMinutes[run.step]}
  }
  if (['preparing','pending','opening','shipping','cleanup'].includes(task.phase)) return task.operation
}

export function slowNotice(task:Task) {
  const op = currentOperation(task)
  if (op && Date.now()-op.startedAt >= 3*op.minutes*minute) {
    return {key:op.name+'-'+op.startedAt,
      message:'Notice: #'+task.issue+' '+op.name+' is still running. Expected '+op.minutes+' min. No answer needed.'}
  }
}
