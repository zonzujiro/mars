import { mainFiles } from './main-files.ts'
import { template } from './record.ts'
import { execFileSync } from 'node:child_process'
import { closeSync, openSync, rmSync, readdirSync, renameSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parse } from 'yaml'
import { runChild } from './process.ts'
import { save, type Task, type Paths } from './state.ts'
import type { Step } from './steps.ts'

export function git(cwd: string, ...args: string[]) {
  const output = execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer:64*1024*1024 })
  return args.includes('-z') || args[0] === 'diff' ? output : output.trim()
}

export function projectRoot() {
  return git(process.cwd(), 'rev-parse', '--show-toplevel')
}

function mapping(value: unknown, name: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`Expected a mapping at ${name} in profile.yaml.`)
  }
  return value as Record<string, unknown>
}

function text(value: unknown, name: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Expected a nonempty string at ${name} in profile.yaml.`)
  }
  return value
}

function settings(root:string) {
  const file = join(root, '.pipeline/profile.yaml')
  return mapping(parse(readFileSync(file, 'utf8')), 'root')
}

export function websitePort(root:string) {
  const port=settings(root).website_port
  if (port===undefined) return
  if (typeof port!=='number' || !Number.isInteger(port) || port<1 || port>65535)
    throw new Error('website_port must be an integer from 1 to 65535.')
  return port
}

function editHooks(value:unknown) {
  const hooks = mapping(value===undefined ? {} : value,'hooks')
  for (const name of Object.keys(hooks)) {
    if (name!=='after_edit') throw new Error('Unknown hook event hooks.'+name+' in profile.yaml.')
  }
  const list = hooks.after_edit===undefined ? [] : hooks.after_edit
  if (!Array.isArray(list)) throw new Error('Expected a list at hooks.after_edit in profile.yaml.')
  return list.map((entry,index)=>{
    const location = 'hooks.after_edit['+index+']'
    const item = mapping(entry,location)
    for (const key of Object.keys(item)) {
      if (key!=='match' && key!=='run') throw new Error('Unknown key '+location+'.'+key+' in profile.yaml.')
    }
    const match = text(item.match,location+'.match')
    const run = text(item.run,location+'.run')
    for (const [key,path] of Object.entries({match,run})) {
      if (path.includes('\0') || path.split('/').some(part=>!part || part==='.' || part==='..'))
        throw new Error('Expected a repository-relative path at '+location+'.'+key+' in profile.yaml.')
    }
    return {match,run}
  })
}

export function readProfile(root: string, step: Step, commit?: string) {
  const profile = commit
    ? mapping(parse(git(root,'--no-replace-objects','show','-z',commit+':.pipeline/profile.yaml')), 'root')
    : settings(root)
  const parallel = profile.parallel_tasks ?? 2
  if (typeof parallel !== 'number' || !Number.isSafeInteger(parallel) || parallel < 1) {
    throw new Error('parallel_tasks must be a positive integer.')
  }
  const serviceStopSeconds=profile.service_stop_seconds ?? 10
  if (typeof serviceStopSeconds!=='number' || !Number.isFinite(serviceStopSeconds) || serviceStopSeconds<0)
    throw new Error('Expected nonnegative service_stop_seconds.')
  const setupMinutes = profile.setup_minutes ?? 5
  if (typeof setupMinutes !== "number" || !Number.isFinite(setupMinutes) || setupMinutes <= 0) throw new Error("Expected positive setup_minutes.")
  const scripts = mapping(profile.scripts ?? {}, 'scripts')
  const cleanup = mapping(profile.cleanup ?? {}, 'cleanup')
  const disposable = cleanup.disposable_ignored_folders ?? []
  if (!Array.isArray(disposable)) throw new Error('Expected a list at cleanup.disposable_ignored_folders.')
  const disposableFolders = disposable.map(entry => {
    const folder = text(entry, 'disposable folder').replace(/\/$/, '')
    if (folder.split('/').some(part => !part || ['.', '..', '.git'].includes(part))) {
      throw new Error('Expected a folder relative to the working copy: ' + entry)
    }
    return folder
  })
  const skipped = profile.skip_folders ?? []
  if (!Array.isArray(skipped)) throw new Error('Expected a list at skip_folders.')
  const skipFolders = skipped.map(folder => text(folder,'skip_folders').replace(/\/$/, ''))
  const warningBytes = profile.agents_warning_bytes ?? 65536
  if (typeof warningBytes !== 'number' || !Number.isSafeInteger(warningBytes) || warningBytes < 1)
    throw new Error('agents_warning_bytes must be a positive integer.')
  const agents = mapping(profile.agents ?? {}, 'agents')
  const agent = agents[step.toLowerCase()] ?? 'claude'

  const commands: Record<string, string> = {}
  for (const key of ['quick_checks', 'full_checks', 'start_app', 'open_screen']) {
    if (key in scripts) commands[key] = text(scripts[key], 'scripts.' + key)
  }
  return {
    prototype: 'prototype' in profile ? text(profile.prototype,'prototype') : undefined,
    approvalText: text(profile.approval_text ?? 'Approved by the owner','approval_text'),
    agent: text(agent, 'agents.' + step),
    sources: mapping(profile.sources ?? {}, 'sources'),
    main: text(profile.main_branch, 'main_branch'),
    repository: profile.github_repository ? text(profile.github_repository,'github_repository') : undefined,
    remote: text(profile.remote ?? 'origin', 'remote'),
    setup: 'setup_worktree' in scripts ? text(scripts.setup_worktree, 'scripts.setup_worktree') : undefined,
    afterEdit: editHooks(profile.hooks),
    commands, disposableFolders, skipFolders, warningBytes, parallel, setupMinutes, serviceStopSeconds,
  }
}
export type Profile = ReturnType<typeof readProfile>

export function workingStatus(paths:Paths) {
  return execFileSync('git',['status','--porcelain','--untracked-files=all'],
    {cwd:paths.worktree,encoding:'utf8',maxBuffer:64*1024*1024}).split('\n').filter(Boolean)
}

export function restoreInstruction(paths:Paths,run:{baseline:string[],baselineHead?:string}) {
  const before=new Set(run.baseline)
  const after=new Set(workingStatus(paths))
  const changes=[...before,...after].filter(line=>before.has(line)!==after.has(line))
  const head=git(paths.worktree,'rev-parse','HEAD')
  const instructions=[]
  if (run.baselineHead && run.baselineHead!==head) {
    const commits=git(paths.worktree,'rev-list',run.baselineHead+'..'+head)
    if (commits) instructions.push('Remove the commits you made: '+commits.split('\n').join(', ')+'.')
    instructions.push('Restore the task branch to '+run.baselineHead+'.')
  }
  if (changes.length) {
    const names=new Set(changes.map(line=>line.slice(3)))
    instructions.push('Restore the working copy. Changed: '+[...names].join(', ')+'.')
  }
  return instructions.join(' ')
}

export function checkWorktree({ worktree, root, issue }: Paths, allowMerge = false) {
  const commonDir = (cwd: string) => git(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir')
  if (git(worktree, 'rev-parse', '--show-toplevel') === worktree && commonDir(worktree) === commonDir(root)) {
    const branch = git(worktree, 'branch', '--show-current')
    if (branch === `pipeline/${issue}`) {
      const dir = git(worktree, 'rev-parse', '--absolute-git-dir')
      const merging = existsSync(join(dir, 'MERGE_HEAD'))
      if (merging && !allowMerge) throw new Error('unfinished merge in the task working copy.')
      return merging
    }
  }
  throw new Error(`Unexpected working copy at ${worktree}.`)
}

function branchTip(root: string, branch: string) {
  return git(root, 'branch', '--list', '--format=%(objectname)', branch)
}

// A worktree registration can survive loss of its .git pointer. Reconnect
// only the exact path and branch, preserving the original index and reflog.
function reconnect({root, worktree}: Paths, branch: string) {
  const common = git(root, 'rev-parse', '--path-format=absolute', '--git-common-dir')
  const registrations = join(common, 'worktrees')
  if (!existsSync(registrations)) return false
  const pointer = join(worktree, '.git')
  const matches = readdirSync(registrations).map(id => join(registrations, id)).filter(dir => {
    const file = join(dir, 'gitdir')
    return existsSync(file) && resolve(dir, readFileSync(file, 'utf8').trimEnd()) === pointer
  })
  const dir = matches[0]
  if (!dir) return false
  if (matches.length !== 1 || existsSync(join(dir, 'locked')) ||
      readFileSync(join(dir, 'HEAD'), 'utf8').trimEnd() !== 'ref: refs/heads/' + branch) {
    throw new Error('Unexpected or locked worktree registration for ' + worktree)
  }
  mkdirSync(worktree, { recursive: true })
  writeFileSync(pointer, 'gitdir: ' + dir + '\n', { flag: 'wx' })
  return true
}

export async function prepare(paths: Paths, profile: Profile, task: Task, fetchBase: () => string) {
  const { root, worktree, issue, record } = paths
  const branch = `pipeline/${issue}`
  const tip = branchTip(root, branch)
  if (!task.base) {
    if (tip || existsSync(worktree)) throw new Error('Existing branch or working copy. Refusing to take ownership.')
    git(root, 'check-ref-format', 'refs/heads/' + profile.main)
    task.base = fetchBase()
    save(paths, task)
  }
  if (!task.checkedOut) {
    if (tip && tip !== task.base) throw new Error('Task branch moved during preparation.')
    if (!tip) await runChild(paths, 'git', ['branch', branch, task.base], { cwd: root })
    if (!existsSync(join(worktree, '.git')) && !reconnect(paths, branch)) {
      if (existsSync(worktree) && readdirSync(worktree).length) {
        const backup = worktree + '.preserved-' + Date.now()
        renameSync(worktree, backup)
        console.error('Preserved incomplete directory at ' + backup)
      }
      await runChild(paths, 'git', ['worktree', 'add', '-q', '--no-checkout', '--', worktree, branch], { cwd: root })
    }
    checkWorktree(paths)
    // Never force a checkout over files or replace an unfamiliar staged change.
    if (!git(worktree, 'ls-files')) {
      await runChild(paths, 'git', ['read-tree', task.base], { cwd: worktree })
    }
    git(worktree, 'diff', '--cached', '--quiet', task.base)
    const missing = execFileSync('git', ['ls-files', '--deleted', '-z'], {
      cwd: worktree, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    })
    if (missing) await runChild(paths, 'git', ['checkout-index', '-z', '--stdin'], { cwd: worktree, input: missing })
    task.checkedOut = true
    save(paths, task)
  }
  checkWorktree(paths)
  mkdirSync(dirname(record), { recursive: true })
  if (!existsSync(record)) writeFileSync(record, template(issue), { flag: 'wx' })
  await setupLane(paths,task,readProfile(root,task.step,task.base),task.base)
}

export async function setupLane(paths:Paths,task:Task,profile:Profile,commit:string) {
  delete task.setupCommit
  if (!profile.setup) return
  const head=git(paths.worktree,'rev-parse','HEAD')
  await setupCopy(paths,profile,paths.worktree,'setup.log',commit,task.lane!)
  verifyCommit(paths,head)
  task.setupCommit=head
}

export async function setupCopy(paths: Paths, profile: Profile, worktree: string, log: string, commit:string, lane:number, copy=false) {
  if (profile.setup) {
    if (!resolve(worktree,profile.setup).startsWith(worktree + '/')) throw new Error('setup_worktree must be inside the working copy.')
    const script = mainFiles(paths.root,commit,paths.state).copyWithSiblings(profile.setup)
    const output = openSync(join(paths.state, log), 'a', 0o600)
    try {
      const endFile=join(paths.state,'exit.json')
      rmSync(endFile,{force:true})
      await runChild(paths, script, [], { cwd: worktree, setup: true, endFile, output, error: output,
        env: {...process.env, PIPELINE_SETUP:copy ? 'copy' : undefined, PIPELINE_LANE:String(lane), PIPELINE_APP_PORT_FILE:join(paths.state,"app-port")} })
    } finally {
      closeSync(output)
    }
  }
}

export function verifyCommit(paths: Paths, commit: string) {
  if (!/^[0-9a-f]{7,64}$/.test(commit) || !git(paths.worktree, 'rev-parse', 'HEAD').startsWith(commit)) {
    throw new Error('The task branch HEAD moved away from commit '+commit+'.')
  }
}
