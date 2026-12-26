import { commands } from './claude-commands.ts'
import { claudeHooks, mainSettings } from './claude-settings.ts'
import type { ProjectRules } from './rules.ts'
import { SignInRequired } from './sign-in.ts'
import { loginClaude } from './claude-login.ts'
import { homedir } from 'node:os'
import { constants, writeSync, writeFileSync, lstatSync, readSync, fstatSync, closeSync, createReadStream, existsSync, mkdirSync, openSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import type { Adapter } from './adapters.ts'
import { permissions, type AgentStep } from './steps.ts'
import { commandEnv, runChild } from './process.ts'
import type { Attempt, Paths } from './state.ts'

function tokenFile() {
  return join(process.env.XDG_CONFIG_HOME || join(homedir(),'.config'),'pipeline/claude-token')
}

// Login replaces the file atomically. Remember even an unsafe file's
// identity so chmod alone cannot race a manual retry.
function loginVersion(requirePrivate=false) {
  try {
    const stat=lstatSync(tokenFile(),{bigint:true})
    if (requirePrivate && (!stat.isFile() || stat.uid!==BigInt(process.getuid!()) || (stat.mode & 0o077n) || !stat.size)) return ''
    return stat.ino+'-'+stat.birthtimeNs
  } catch { /* Missing or inaccessible token. */ }
  return ''
}

function signInRequired(version:string) {
  return new SignInRequired('claude',version,'Claude sign-in missing or expired: run pipeline login')
}

function token() {
  const file=tokenFile()
  const version=loginVersion()
  let fd
  try {
    fd = openSync(file,constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    const stat = fstatSync(fd)
    if (stat.isFile() && stat.uid === process.getuid!() && !(stat.mode & 0o077)) {
      const value = readFileSync(fd,'utf8').trim()
      if (value) return value
    }
  } catch { /* Never include credential content in diagnostics. */ }
  finally { if (fd !== undefined) closeSync(fd) }
  throw signInRequired(version)
}

function environment(config: string) {
  const env = commandEnv()
  mkdirSync(config, { recursive: true, mode: 0o700 })
  env.CLAUDE_CONFIG_DIR = config
  // After two minutes a command moved to the background, the agent reported while it still ran, and the step failed.
  env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS = '1'
  // A command that never ends must not use up the whole step. The agent can ask for up to two hours, for the tests of a large project.
  env.BASH_DEFAULT_TIMEOUT_MS = '600000'
  env.BASH_MAX_TIMEOUT_MS = '7200000'
  return env
}

function literal(path:string) {
  return path.replace(/[*?\[\]{}()]/g,'[$&]')
}

function instructionExclusions(worktree:string) {
  const claudeMdExcludes:string[]=[]
  const names = ['CLAUDE.md','CLAUDE.local.md','.claude/CLAUDE.md','.claude/rules/**']
  for (let dir = worktree; ; dir = dirname(dir)) {
    for (const name of names) claudeMdExcludes.push(join(literal(dir),name))
    if (dir === dirname(dir)) break
  }
  for (const name of names) claudeMdExcludes.push(join(literal(worktree),'**',name))
  // Claude includes dot folders in **. Keep explicit patterns for matchers
  // that skip them without consulting the (possibly ignored) task files.
  for (const name of names) claudeMdExcludes.push(join(literal(worktree),'**/.*/**',name))
  claudeMdExcludes.push(join(literal(worktree),'**/.claude/rules/**/.*/**'))
  return claudeMdExcludes
}

function stepSettings(worktree:string, rules:ProjectRules, copy?:string, drift?:Paths) {
  const {permissions,warning} = mainSettings(worktree,rules.files)
  const claudeMdExcludes = ['**/CLAUDE.local.md',...instructionExclusions(worktree)]
  if (copy) claudeMdExcludes.push(...instructionExclusions(copy))
  const hooks = claudeHooks({worktree,log:join(dirname(rules.files.dir),"stderr.log"),hooks:rules.afterEdit},rules.files.dir,drift)
  const json = JSON.stringify({ permissions, hooks, claudeMdExcludes })
  return {json,warning}
}

async function runClaude(paths: Paths, attempt: Attempt, prompt: string, rules: ProjectRules, schema: object) {
  const dir = dirname(join(paths.state, attempt.log))
  const step = attempt.step as AgentStep
  const settings = stepSettings(paths.worktree,rules,attempt.step==='Check' ? paths.startCopy : undefined,attempt.step==='Build' ? paths : undefined)
  const args = [
    '-p', '--verbose', '--output-format', 'stream-json',
    ...(process.env.PIPELINE_MODEL ? ['--model', process.env.PIPELINE_MODEL] : []),
    '--json-schema', JSON.stringify(schema),
    '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands',
    '--settings', settings.json,
    attempt.resume ? '--resume' : '--session-id', attempt.sessionId,
    '--add-dir', dirname(paths.record), rules.files.dir, dir,
    ...(attempt.step==='Check' ? [paths.startCopy] : []),
    '--allowedTools', 'Read', 'Glob', 'Grep', 'Bash',
    `Edit(/${paths.record})`,
    ...(attempt.step==='Check' ? [`Edit(/${paths.startCopy}/**)`] : []),
    ...(permissions[step].code ? [`Edit(/${paths.worktree}/**)`] : []),
    '--disallowedTools', 'Bash(git push)', 'Bash(gh pr merge)', 'Bash(git push *)', 'Bash(git rebase *)', 'Bash(git pull *)', 'Bash(gh pr merge *)', 'Bash(gh pr review *)', 'Bash(git merge *)',
  ]
  if (rules.instructionFile) {
    writeFileSync(rules.instructionFile,rules.instructions,{flag:'wx',mode:0o600})
    args.push('--append-system-prompt-file',rules.instructionFile,'--append-subagent-system-prompt','Project rules: read '+rules.instructionFile)
  // Helper agents see only their own system prompt, so they need the project's rules too.
  } else if (rules.instructions) args.push('--append-system-prompt',rules.instructions,'--append-subagent-system-prompt',rules.instructions)
  const env = environment(join(paths.state, 'sessions', attempt.sessionId))
  env.CLAUDE_CODE_OAUTH_TOKEN=token()
  // No in-memory transcript or buffering in the driver. Readers can tail the
  // same file that will be used for recovery.
  const fd = openSync(join(paths.state, attempt.log), 'wx', 0o600)
  try {
    const error = openSync(join(dir, 'stderr.log'), 'ax', 0o600)
    try {
      if (rules.warning || settings.warning) writeSync(error,rules.warning+settings.warning)
      await runChild(paths, 'claude', args, {
        cwd: paths.worktree, input: prompt, output: fd, error, env, maskVariable:'CLAUDE_CODE_OAUTH_TOKEN',
        endFile: join(dir, 'exit.json'),
      })
    } finally {
      closeSync(error)
    }
  } finally {
    closeSync(fd)
  }
}

async function inspectLog(paths: Paths, attempt: Attempt) {
  const file = join(paths.state, attempt.log)
  let signInFailed = false
  let result
  let reset: unknown
  const errors: string[] = []
  let failed: string | undefined
  if (existsSync(file)) {
    const lines = createInterface({ input: createReadStream(file), crlfDelay: Infinity })
    for await (const line of lines) {
      let event
      try {
        event = JSON.parse(line)
      } catch {
        // A killed writer may have left part of an event. It cannot be a result.
        continue
      }
      if (event?.session_id && event.session_id !== attempt.sessionId) continue
      if (event?.type==='assistant' || event?.type==='error' || event?.type==='result') {
        const tag='authentication_failed'
        if (event.error===tag || event.message?.error===tag || event.error?.type===tag) signInFailed=true
      }
      if (event?.type==='error') {
        const statuses=[event.status,event.status_code,event.error?.status,event.error?.status_code]
        if (statuses.some(status=>status===401 || status==='401')) signInFailed=true
      }
      if (event?.type === 'rate_limit_event' && event.rate_limit_info?.status === 'rejected') {
        errors.push('rate limit')
        reset ??= event.rate_limit_info.resetsAt
      }
      if (event?.type === 'error' || (event?.type === 'result' && (event.is_error || event.subtype !== 'success'))) {
        const details=Array.isArray(event.errors) ? event.errors.join(' ') : event.errors
        errors.push([event.result,details,event.message,
          event.error?.message,event.error?.type,
          typeof event.error==='string' ? event.error : ''].join(' '))
        reset ??= event.reset_at ?? event.error?.reset_at
        if (event.session_id === attempt.sessionId) failed = details || event.result || event.error?.message || event.subtype || 'unknown error'
        continue
      }
      if (event?.session_id !== attempt.sessionId) continue
      if (event.type === 'system' && event.subtype === 'init') attempt.initialized = true
      if (event.type === 'result') result={data:event.structured_output}
    }
  }
  const stderr = join(dirname(file),'stderr.log')
  if (!result && existsSync(stderr)) errors.push(readFileSync(stderr,'utf8'))
  if (!result && signInFailed) throw signInRequired(attempt.loginVersion ?? loginVersion())
  const until = result ? undefined : usageReset(errors.join(' '),attempt.finishedAt!,reset)
  if (failed && !until) throw new Error('Agent failed: '+failed)
  return { result, reset: until }
}

// Only inspect the tail. A live writer can leave either boundary incomplete.
function activity(paths:Paths,run:Attempt) {
  const fd=openSync(join(paths.state,run.log),'r')
  try {
    const {size,mtimeMs}=fstatSync(fd)
    const tail=Buffer.alloc(Math.min(65536,size))
    readSync(fd,tail,0,tail.length,size-tail.length)
    for (const line of tail.toString().split('\n').reverse()) {
      let event
      try { event=JSON.parse(line) } catch { continue }
      if (event?.type!=='assistant' || !Array.isArray(event.message?.content)) continue
      for (const block of event.message.content.reverse()) {
        const text=block?.type==='tool_use' ? block.input?.description || block.name : block?.text
        if (typeof text==='string' && text.trim()) {
          return {text:text.trim().slice(0,160),seconds:Math.max(0,Math.floor((Date.now()-mtimeMs)/1000))}
        }
      }
    }
  } finally { closeSync(fd) }
}

export const claude: Adapter = {
  loginVersion,
  login: ()=>loginClaude(tokenFile(),environment,message=>usageReset(message,Date.now())!==undefined),
  activity,
  commands,
  checkLogin: token,
  run: runClaude,
  inspect: inspectLog,
}

// Keep provisional Claude error formats here. Never classify ordinary
// assistant prose, prompts, or a successful structured result as a limit.
export function usageReset(message:string, finished:number, reset?:unknown) {
  if (!/\b(?:usage|rate|session|weekly|claude(?: code)?) limit\b|rate_limit_error|hit your limit\b/i.test(message)) return
  const value = reset ?? /resets?(?: at| on)?[:\s]+(\d{4}-\d\d-\d\dT[\d:.+Z-]+|\d{10,13})/i.exec(message)?.[1]
  if (value) {
    const n = Number(value)
    const time = Number.isFinite(n) ? (n < 1e12 ? n*1000 : n) : Date.parse(String(value).replace(/\.$/,''))
    if (Number.isFinite(time)) return time
  }
  const relative = /(?:resets?|try again) in (\d+) (hours?|minutes?|seconds?)/i.exec(message)
  if (relative) {
    const scale = /^hour/i.test(relative[2]!) ? 3600 : /^minute/i.test(relative[2]!) ? 60 : 1
    return finished+Number(relative[1])*scale*1000
  }
  const clock = /resets?(?: at)?[:\s]+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b\s*\(?(UTC|GMT|[a-z_]+\/[a-z_]+)?/i.exec(message)
  if (clock) {
    const hour = Number(clock[1])
    const minutes = Number(clock[2] ?? 0)
    const target = (clock[3] ? hour%12 + (/pm/i.test(clock[3])?12:0) : hour)*60+minutes
    try {
      const format = new Intl.DateTimeFormat('en-GB',{timeZone:clock[4],hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
      // The next occurrence in the reported zone also handles a clock change.
      const start = Math.floor(finished/60000)*60000
      for (let delta=1;delta<=26*60;delta++) {
        const at = start+delta*60000
        const [h,m] = format.format(at).split(':')
        if (Number(h)*60+Number(m) === target) return at
      }
    } catch { /* Unknown zone. Use the normal probe interval. */ }
  }
  return finished+15*60000
}
