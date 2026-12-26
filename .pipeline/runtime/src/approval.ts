import { createHash } from 'node:crypto'
import { checkScript, commitTree, hookSibling } from './main-files.ts'
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join, normalize } from 'node:path'
import { git, readProfile } from './project.ts'
import { latestCheck, type Paths, type Task } from './state.ts'

export function knownFailures(task:Task) {
  const failures=latestCheck(task)?.result?.known_failures ?? []
  return failures.length ? 'Known failures: '+failures.map(({test,why,issue})=>test+' — '+why+(issue ? ' (#'+issue+')' : '')).join('; ').replace(/\s*\n\s*/g,' ') : ''
}

const runsFile = (paths:Paths) => join(paths.state,'full_checks/runs')

// Finished runs of all tests: the reviewer's, which run-lane writes, and the program's own.
export function fullRuns(paths:Paths) {
  const file = runsFile(paths)
  return existsSync(file) ? readFileSync(file,'utf8').trim().split('\n').map(line => {
    const [head,code] = line.split(' ')
    return {head,code:Number(code)}
  }) : []
}

export function saveFullRun(paths:Paths, head:string, code:number) {
  mkdirSync(join(paths.state,'full_checks'),{recursive:true})
  appendFileSync(runsFile(paths),head+' '+code+'\n')
}

// Green on exactly this commit, or the reviewer judged this commit and named the known failures. Undefined without a run.
export function greenLight(paths:Paths, task:Task, head:string) {
  const run = fullRuns(paths).findLast(run => run.head===head)
  const review = latestCheck(task)
  return run && (run.code===0 || review?.head===head && !!review.result?.known_failures?.length)
}

export function snapshot(paths: Paths, task: Task, message: string, approvedBase?: string) {
  const { main, remote } = readProfile(paths.root, 'Merge')
  const base = approvedBase ?? task.rulesBase ?? task.base!
  const head = git(paths.worktree,'rev-parse','HEAD')
  const ancestor = git(paths.root,'merge-base',base,head)
  const patch = git(paths.root,'diff','--no-ext-diff','--no-textconv','--binary','-U0',ancestor,head)
    .replace(/^index .*$/gm,'').replace(/^@@ .*?@@.*$/gm,'@@')
  // The verdicts are part of what the owner approves. Their evidence can be rephrased.
  const rows = task.criteria!.map(row => [row[0],row[3]!.split(':')[0]])
  if (rows.some(row => row[1]!=='Met')) throw new Error('Not every criterion is met.')
  if (latestCheck(task)?.result?.status!=='Passed') throw new Error('Missing Passed review.')
  const named = new Set<string>()
  const sources = new Set<string>()
  const withHelpers = new Set<string>()
  const commits = new Set([base,head])
  for (const commit of commits) {
    let profile
    try { profile = readProfile(paths.root,'Check',commit) }
    catch (error) {
      // A broken proposed profile is itself a flagged change, never active configuration.
      if (commit===head && head!==base) continue
      throw error
    }
    for (const {run} of profile.afterEdit) withHelpers.add(normalize(run))
    if (profile.setup) withHelpers.add(normalize(profile.setup))
    for (const file of Object.values(commit===head && head!==base ? {} : profile.sources)) {
      if (typeof file!=='string') continue
      for (const path of file.split(',')) if (path.trim()) sources.add(normalize(path.trim()).replace(/\/$/,''))
    }
    for (const [key,command] of Object.entries(profile.commands)) {
      try {
        const path=checkScript(key,command).path
        if (key.endsWith('_checks')) withHelpers.add(path)
        else named.add(path)
      } catch (error) {
        if (key.endsWith('_checks') && commit===base) throw error
        named.add(normalize(command))
      }
    }
  }
  const isSource = (path:string) => [...sources].some(dir=>dir==='.' || path===dir || path.startsWith(dir+'/'))
  const isRule = (path:string) => named.has(path) || isSource(path) ||
    [...withHelpers].some(script=>hookSibling(script,path)) ||
    /(^|\/)(AGENTS(?:\.override)?\.md$|CLAUDE(?:\.local)?\.md$|(?:\.claude|\.pipeline|\.codex|\.agents\/skills|\.github\/workflows)(?:\/|$)|(?:ci|\.gitlab-ci)\.ya?ml$)/.test(path)
  for (const commit of commits) {
    const tree = commitTree(paths.root,commit)
    for (const [path,mode] of tree.modes) {
      if (mode!=='120000' || !isRule(path)) continue
      // A skipped link need not resolve. Validate only when loading the file.
      const target = tree.linkTarget(path)
      if (target) named.add(target)
    }
  }
  function notice(prefix:string, files:string[]) {
    const list = files.map(path => /[\r\n,]/.test(path) ? JSON.stringify(path) : path)
    return list.length ? prefix+list.join(', ')+'\n' : ''
  }
  const own = git(paths.root,'diff','--name-only','--no-renames','-z',ancestor,head).split('\0').filter(path=>path && isRule(path))
  const proof = createHash('sha256').update(JSON.stringify([patch, rows])).digest('hex')
  const warning = notice("This task changes the agents' rules: ",own.filter(path=>!isSource(path))) +
    notice("This task changes its sources: ",own.filter(isSource))
  return {main,remote,base,head,message:approvedBase ? message : warning+message,proof,warning}
}
export type Snapshot = ReturnType<typeof snapshot>
