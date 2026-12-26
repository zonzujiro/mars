import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkScript } from './main-files.ts'
import { readProfile } from './project.ts'
import type { Attempt, Commands, Paths } from './state.ts'

// Stopped by `timeout` or by a signal.
const cutOff = /^Exit code (124|129|1[3-9]\d|2\d\d|\d+\nCommand timed out)/

// Every call of a check, as the project's profile names its script.
// The group is the start of a further argument.
function calls(key: string, command: string) {
  const {interpreter, path, args} = checkScript(key, command)
  const shell = interpreter ? interpreter + ' ' : ''
  const script = [path, ...args].join(' ').replace(/[.+]/g, '\\$&')
  return new RegExp(`(?:run-lane ${key} ${shell}\\S+/|(?<![\\w.])${shell}(?:\\S+/)?)${script}(?: (?![;&|<>)#]|\\d>)(\\S))?`, 'g')
}

// What the agent waited for, from its event log. A command without a result ran until the end.
// One that was cut off adds time, but not a run.
export function commands(paths: Paths, run: Attempt): Commands {
  const file = join(paths.state, run.log)
  const end = run.finishedAt ?? Date.now()
  const open = new Map<string, {text: string, at: number}>()
  const done: {text: string, ms: number}[] = []
  const scripts = readProfile(paths.root, run.step, run.rulesBase).commands
  const checks = (['quick_checks', 'full_checks'] as const).flatMap(key => scripts[key] ? [{key, pattern: calls(key, scripts[key])}] : [])
  const times: Commands = {waitedMs: 0, longest: [], quick_checks: {runs: 0, ms: 0}, full_checks: {runs: 0, ms: 0}}
  let since = 0
  // Helper agents of this agent. Their own commands count like the agent's.
  const helping = new Map<string, number>()
  let helpersSince = 0
  function helperEnded(id: string, at: number) {
    const start = helping.get(id)
    if (start === undefined) return
    helping.delete(id)
    const helpers = times.helpers ??= {runs: 0, ms: 0, summedMs: 0}
    helpers.runs++
    helpers.summedMs += at - start
    if (!helping.size) helpers.ms += at - helpersSince
  }
  function finish(id: string, at: number, complete: boolean) {
    const call = open.get(id)
    if (!call) return
    open.delete(id)
    // Commands that ran at the same time count once.
    if (!open.size) times.waitedMs += at - since
    const ms = at - call.at
    for (const {key, pattern} of checks) {
      const found = [...call.text.matchAll(pattern)]
      if (!found.length) continue
      times[key].ms += ms
      if (!complete) continue
      const whole = found.filter(match => !match[1])
      // Arguments name the affected tests, but they make a full run partial.
      if (key === 'quick_checks' || whole.length) times[key].runs++
    }
    // Show the name of a project command instead of the path of its launcher.
    done.push({text: call.text.replace(/\S*run-lane /g, '').replace(/\s+/g, ' ').slice(0, 200), ms})
  }
  for (const line of existsSync(file) ? readFileSync(file, 'utf8').split('\n') : []) {
    let event
    // The last line of a running or killed agent may be incomplete.
    try { event = JSON.parse(line) } catch { continue }
    const at = Date.parse(event?.timestamp)
    if (!at || !Array.isArray(event.message?.content)) continue
    for (const block of event.message.content) {
      if (block.type === 'tool_result') {
        finish(block.tool_use_id, at, !(block.is_error && cutOff.test(block.content)))
        helperEnded(block.tool_use_id, at)
      }
      if (block.type !== 'tool_use') continue
      if (block.name === 'Agent') {
        if (!helping.size) helpersSince = at
        helping.set(block.id, at)
        continue
      }
      if (!open.size) since = at
      const text = String(block.input?.command ?? block.name).replace(/['"]/g, '').replace(/[ \t]+/g, ' ')
        .replaceAll(paths.worktree + '/', '').replaceAll(paths.worktree, '.')
      open.set(block.id, {text, at})
    }
  }
  for (const id of [...open.keys()]) finish(id, end, false)
  for (const id of [...helping.keys()]) helperEnded(id, end)
  times.longest = done.sort((a, b) => b.ms - a.ms).slice(0, 5)
  return times
}
