import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { budgetMinutes, commandTime } from './clock.ts'
import { section } from './record.ts'
import type { Attempt, Commands, Paths, Task } from './state.ts'

// Added and removed lines per file since base, including files Build hasn't staged yet.
export function numstat(cwd: string, base: string) {
  const run = (args: string[]) => spawnSync('git', args, {cwd, encoding: 'utf8', maxBuffer: 64*1024*1024})
  const tracked = run(['diff', '--numstat', base, '--'])
  if (tracked.status !== 0) return
  let stats = tracked.stdout
  const untracked = run(['ls-files', '--others', '--exclude-standard', '-z'])
  if (untracked.status !== 0) return
  for (const file of untracked.stdout.split('\0').filter(Boolean)) {
    const diff = run(['diff', '--no-index', '--numstat', '--', '/dev/null', file])
    if (diff.status !== 1 || !diff.stdout) return
    stats += diff.stdout
  }
  const files = []
  for (const line of stats.split('\n')) {
    if (!line) continue
    const counts = /^(\d+|-)\t(\d+|-)\t(.*)$/.exec(line)
    if (!counts) return
    files.push({added: Number(counts[1]) || 0, removed: Number(counts[2]) || 0, path: counts[3]!})
  }
  return files
}

const testPath = /(^|\/)(tests?|__tests__|specs?|e2e)\/|[._-](test|spec)s?\.[^/]+$/i
const detourLines = (record: string) => record.match(/^Detour: .*\S.*$/gm) ?? []
const marker = (paths: Paths, task: Task) => join(paths.state, 'drift', String(task.round?.firstAttempt ?? 0))

// A Build round that was told it drifted owes one Detour line more than the record had then.
export function detourMissing(paths: Paths, task: Task, record: string) {
  const file = marker(paths, task)
  return existsSync(file) && detourLines(record).length <= Number(readFileSync(file, 'utf8'))
}

export function newDetours(paths: Paths, task: Task) {
  if (!existsSync(paths.record)) return []
  const seen = new Set(task.attempts.flatMap(a => a.detours ?? []))
  return detourLines(readFileSync(paths.record, 'utf8')).filter(line => !seen.has(line))
}

// Runs after each Build tool call. Says something once per round, when the round has
// run 25 minutes or wrote far more code or tests than its Expected line.
export function driftNotice(paths: Paths, task: Task, read: (paths: Paths, run: Attempt) => Commands) {
  const run = task.attempts.at(-1)
  if (task.step !== 'Build' || run?.step !== 'Build' || existsSync(marker(paths, task))) return ''
  const record = readFileSync(paths.record, 'utf8')
  const plan = /^Expected: \d+ files?, (\d+) lines? of code, (\d+) lines? of tests?\b/m.exec(section(record, 'Build'))
  const lines = {code: 0, tests: 0}
  for (const file of numstat(paths.worktree, run.rulesBase ?? task.base!) ?? [])
    lines[testPath.test(file.path) ? 'tests' : 'code'] += file.added
  const {firstAttempt, startMs} = task.round ?? {firstAttempt: 0, startMs: 0}
  const minutes = Math.floor(((task.elapsed.Build ?? 0) - startMs + Date.now() - run.startedAt) / 60000)
  const over = (written: number, planned?: string) =>
    planned !== undefined && written > 2 * Number(planned) && written >= Number(planned) + 100
  if (minutes < budgetMinutes.Build && !over(lines.code, plan?.[1]) && !over(lines.tests, plan?.[2])) return ''
  mkdirSync(join(paths.state, 'drift'), {recursive: true})
  writeFileSync(marker(paths, task), String(detourLines(record).length), {flag: 'wx'})
  return `This Build round has written ${lines.code} lines of code (plan ${plan?.[1] ?? '?'}), ` +
    `${lines.tests} lines of tests (plan ${plan?.[2] ?? '?'}) and run ${minutes} minutes (plan ${budgetMinutes.Build}).\n` +
    commandTime(task.attempts.slice(firstAttempt).filter(a => a.step === 'Build'), a => read(paths, a)) + '\n' +
    'Write one line in the Build section: `Detour: <what you are doing now, why the plan did not expect it, what you will cut>`. ' +
    'Then cut it and go on.'
}

export type Detour = {at: string, issue: string, step: string, next: string, minutes: number, cause: string, text: string}

// Every time a task did not simply go on to its next step, from what the task saved.
export function detours(task: Task) {
  const entries: Detour[] = []
  const add = (at: number, step: string, next: string, ms: number, cause: string, text = '') => entries.push({
    at: new Date(at).toISOString(), issue: task.issue, step, next, minutes: Math.round(ms / 60000), cause, text: text.slice(0, 400),
  })
  task.attempts.forEach((run, i) => {
    if (!run.finishedAt) return
    const next = task.attempts[i + 1]?.step ?? task.step
    const ms = run.finishedAt - run.startedAt
    const status = run.result?.status
    for (const line of run.detours ?? []) add(run.finishedAt, run.step, next, ms, 'detour', line.slice(8))
    const cause = run.cause ?? (run.error === 'Usage limit' ? undefined
      : run.error ? 'program or crash'
      : status === 'Needs your decision' ? 'question to the owner'
      : status === 'Must fix' ? 'check findings' : undefined)
    if (cause) add(run.finishedAt, run.step, next, ms, cause, [run.result?.reason, run.error].filter(Boolean).join(' — '))
  })
  for (const answer of task.answers) {
    if (answer.command !== 'send back') continue
    const before = task.attempts.findLast(a => a.step === answer.step && (a.finishedAt ?? Infinity) <= answer.at)
    const next = task.attempts.find(a => a.startedAt >= answer.at)?.step ?? task.step
    add(answer.at, answer.step, next, before ? before.finishedAt! - before.startedAt : 0, 'owner sent it back', answer.comment)
  }
  return entries
}

// The hand-written entries in state/detours.jsonl and those each task's time summary holds.
export function pastRuns(root: string) {
  const state = join(root, '.pipeline/state')
  const read = (file: string) => existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line)) : []
  const time = join(state, 'time')
  const tasks = existsSync(time) ? readdirSync(time).filter(name => name.endsWith('.jsonl')) : []
  const entries: Detour[] = [...read(join(state, 'detours.jsonl')), ...tasks.flatMap(name => read(join(time, name)).flatMap(t => t.detours ?? []))]
  return entries.sort((a, b) => a.at.localeCompare(b.at))
}

export function causes(entries: Detour[]) {
  const groups = Map.groupBy(entries, entry => entry.cause)
  return [...groups].sort((a, b) => b[1].length - a[1].length).map(([cause, list]) => {
    const latest = list.at(-1)!
    const minutes = list.reduce((sum, entry) => sum + entry.minutes, 0)
    return `${cause}: ${list.length} times in ${new Set(list.map(entry => entry.issue)).size} tasks, ${minutes} minutes. ` +
      `Latest #${latest.issue}: ${latest.text}`
  }).join('\n') || 'No detours.'
}
