import { execFileSync } from 'node:child_process'
import { startCopy } from './lanes.ts'
import { chmodSync, fsyncSync, lstatSync, writeFileSync, appendFileSync, rmSync, accessSync, constants, closeSync, existsSync, openSync, readFileSync, mkdirSync, readdirSync } from 'node:fs'
import { dirname, join, matchesGlob } from 'node:path'
import { serviceProcesses, stopServices } from './services.ts'
import { repository } from './github.ts'
import { git, checkWorktree, readProfile, setupCopy } from './project.ts'
import { load, withLock, save, type Paths, type Task } from './state.ts'

export const directoryAccess = constants.W_OK | constants.X_OK

// Git can remove tracked files before discovering a read-only subdirectory.
// Check every directory, including disposable output, without following links.
function inspectPermissions(cwd: string, notes: string[]) {
  const pending = [cwd]
  try {
    accessSync(dirname(cwd), directoryAccess)
    while (pending.length) {
      const dir = pending.pop()!
      accessSync(dir, directoryAccess)
      for (const entry of readdirSync(dir, {withFileTypes:true})) {
        if (entry.isDirectory()) pending.push(join(dir, entry.name))
      }
    }
  } catch (error) {
    notes.push('Directory not writable or accessible: '+error)
  }
}

export function disposableIgnored(file:string,patterns:string[]) {
  for (let path=file;path!=='.';path=dirname(path)) {
    if (patterns.some(pattern=>matchesGlob(path,pattern))) return true
  }
  return false
}

// Git removes ignored files along with a clean worktree. Do not move or
// delete individual entries. Anything outside the profile keeps the tree.
function inspectFiles(cwd: string, disposable: string[], notes: string[]) {
  inspectPermissions(cwd,notes)
  const hidden = git(cwd, 'ls-files', '-v', '-z').split('\0').filter(row => /^[a-zS] /.test(row))
  if (hidden.length) notes.push('Files hidden from status: ' + hidden.join(', '))
  const dirty = git(cwd, 'status', '--porcelain', '--untracked-files=all', '--ignore-submodules=none')
  if (dirty) notes.push('Uncommitted or untracked files: ' + dirty)
  const ignored = git(cwd, 'ls-files', '-z', '--others', '--ignored', '--exclude-standard')
    .split('\0').filter(file => file && !disposableIgnored(file,disposable))
  if (ignored.length) notes.push('Ignored files retained: ' + ignored.slice(0,20).join(', ') +
    (ignored.length > 20 ? ' and ' + (ignored.length-20) + ' more' : ''))
}

function removeLocal(paths: Paths, task: Task, notes: string[]) {
  const {root,worktree} = paths
  const repo = repository(paths,task)
  const branch = 'pipeline/'+task.issue
  const expected = task.ready!.head
  const local = 'refs/heads/'+branch
  const tracking = 'refs/remotes/'+repo.remote+'/'+branch
  const refs = []
  for (const ref of [local,tracking]) {
    const value = git(root,'for-each-ref','--format=%(objectname)',ref)
    if (!value) continue
    if (git(root,'for-each-ref','--format=%(symref)',ref)) notes.push('Preserved unexpected symbolic ref '+ref)
    else if (value !== expected) notes.push('Unpushed or unexpected commits on '+ref)
    else refs.push(ref)
  }
  if (repo.tip(branch)) { task.cleanupUnverified=true; notes.push('Remote branch remains: '+branch) }
  const registered = git(root,'-c','core.quotePath=false','worktree','list','--porcelain').split('\n\n')
  for (const entry of registered) {
    const lines = entry.split('\n')
    if (!lines.includes('branch '+local) && !lines.includes('worktree '+worktree)) continue
    if (!existsSync(worktree) || !lines.includes('worktree '+worktree) || lines.some(line=>/^locked|^prunable/.test(line))) {
      notes.push('Check working copy registration: '+entry)
    }
  }
  if (existsSync(worktree)) {
    checkWorktree(paths)
    inspectFiles(worktree, readProfile(root,'Merge').disposableFolders, notes)
    if (git(worktree,'rev-parse','HEAD') !== expected) notes.push('Task branch changed during cleanup.')
    if (notes.length) return
    git(root,'worktree','remove','--',worktree)
  }
  if (notes.length) return
  for (const ref of refs) git(root,'update-ref','--no-deref','-d',ref,expected)
  if (existsSync(worktree) || git(root,'for-each-ref','--format=%(refname)',local,tracking)) {
    notes.push('Local branch or working copy remains for '+branch)
  }
}

function verifyDetached(cwd:string,commit?:string) {
  if (!commit || git(cwd,'rev-parse','--show-toplevel') !== cwd || git(cwd,'branch','--show-current') ||
      git(cwd,'rev-parse','HEAD') !== commit) throw new Error('Unexpected checkout')
}

// Check deliberately brings tests into this copy. Preserve each attempt's
// evidence before discarding its contents, including on a recovered attempt.
function saveStartChanges(run:Paths,commit:string,attempt:number) {
  mkdirSync(run.state,{recursive:true})
  const fd=openSync(join(run.state,'changes.txt'),'a',0o600)
  try {
    appendFileSync(fd,'\nAttempt '+attempt+' — Starting commit '+commit+'\n')
    const options={cwd:run.worktree,stdio:['ignore',fd,'pipe'] as ['ignore',number,'pipe']}
    execFileSync('git',['status','--porcelain','--untracked-files=all'],options)
    execFileSync('git',['diff','--no-ext-diff','--no-textconv','--diff-filter=d','HEAD'],options)
    for (const name of git(run.worktree,'ls-files','--others','--exclude-standard','-z').split('\0')) {
      if (!name) continue
      const path=join(run.worktree,name)
      const file=lstatSync(path)
      if (!file.isFile() || file.size>65536) continue
      const content=readFileSync(path)
      if (!content.includes(0)) appendFileSync(fd,'\nUntracked '+JSON.stringify(name)+'\n'+content+'\n')
    }
    fsyncSync(fd)
  } finally { closeSync(fd) }
}

function makeWritable(dir:string) {
  const mode=lstatSync(dir).mode
  if ((mode & 0o700)!==0o700) chmodSync(dir,mode | 0o700)
  for (const entry of readdirSync(dir,{withFileTypes:true}))
    if (entry.isDirectory()) makeWritable(join(dir,entry.name))
}

function finishStartCopy(paths:Paths,task:Task,run:Paths,keep:boolean) {
  const cwd=run.worktree
  const dir=lstatSync(cwd,{throwIfNoEntry:false})
  if (!dir && !task.startCommit) return
  const entries=git(paths.root,'-c','core.quotePath=false','worktree','list','--porcelain').split('\n\n')
    .map(block=>block.split('\n'))
  const registration=entries.find(lines=>lines[0]==='worktree '+cwd)
  if (!dir && !registration) return
  if (!registration || registration.some(line=>line.startsWith('locked') && line!=='locked initializing'))
    throw new Error('Unexpected checkout or registration')
  if (registration.includes('locked initializing') &&
      (!task.startCommit || !registration.includes('HEAD '+task.startCommit) || !registration.includes('detached')))
    throw new Error('Unexpected initializing checkout')
  if (!dir) {
    // Pruning is repository-wide. Another interrupted removal may still
    // need its registration to recover a partially deleted directory.
    if (registration.includes('locked initializing') || entries.some(entry=>entry!==registration && entry.some(line=>line.startsWith('prunable'))))
      git(paths.root,'worktree','remove','--force','--force',cwd)
    else git(paths.root,'worktree','prune')
    return
  }
  if (!task.startCommit || !registration.includes('HEAD '+task.startCommit) ||
      !registration.includes('detached')) throw new Error('Unexpected checkout')
  if (!dir.isDirectory()) throw new Error('Unexpected checkout path')
  const pointer=join(cwd,'.git')
  const file=lstatSync(pointer,{throwIfNoEntry:false})
  if (!file) {
    // A killed git worktree remove can unlink .git before finishing the
    // directory. Restore only this registration's pointer, never other trees.
    if (!registration.some(line=>line.startsWith('prunable')) ||
        task.startDirectory!==dir.dev+':'+dir.ino) throw new Error('Unrecognized directory')
    const common=git(paths.root,'rev-parse','--path-format=absolute','--git-common-dir')
    const trees=join(common,'worktrees')
    const admin=readdirSync(trees).map(name=>join(trees,name)).find(path=>{
      const back=join(path,'gitdir')
      return existsSync(back) && readFileSync(back,'utf8').trimEnd()===pointer
    })
    if (!admin) throw new Error('Missing worktree registration')
    writeFileSync(pointer,'gitdir: '+admin+'\n',{flag:'wx'})
  } else if (!file.isFile()) throw new Error('Unexpected Git pointer')
  verifyDetached(cwd,task.startCommit)
  const admin=git(cwd,'rev-parse','--absolute-git-dir')
  if (git(cwd,'rev-parse','--path-format=absolute','--git-common-dir') !==
      git(paths.root,'rev-parse','--path-format=absolute','--git-common-dir') ||
      readFileSync(join(admin,'gitdir'),'utf8').trimEnd()!==pointer)
    throw new Error('Unexpected worktree registration')
  const attempt=task.attempts.filter(a=>a.step==='Check').length
  if (attempt && task.savedStartAttempt!==attempt) {
    saveStartChanges(run,task.startCommit,attempt)
    task.savedStartAttempt=attempt
  }
  if (keep && file && task.startLane && task.startLane===task.lane && task.startDirectory===dir.dev+':'+dir.ino &&
      !registration.includes('locked initializing')) return true
  makeWritable(cwd)
  git(paths.root,'worktree','remove','--force','--force',cwd)
}

export async function removeStartCopy(paths:Paths,task:Task,keep=false) {
  const run=startCopy(paths,task)
  try {
    await stopServices(join(run.state,'services'),run.serviceKey,task.serviceStopSeconds)
    if (!finishStartCopy(paths,task,run,keep)) {
      delete task.startLane
      delete task.startSession
    }
    delete task.startNotice
  } catch (error) {
    task.startNotice='Inspect '+run.worktree+' — '+error+
      '. Save any work first. For a registered copy run git worktree remove --force --force .pipeline/state/'+task.issue+
      '/start-copy from the project root. Otherwise move the directory aside before retrying Check.'
  }
  return task.startNotice ? [task.startNotice] : []
}

export async function prepareStartCopy(paths:Paths,task:Task,commit:string,sessionId:string) {
  const run=startCopy(paths,task)
  mkdirSync(run.state,{recursive:true})
  rmSync(join(run.state,'app-port'),{force:true})
  try {
    await removeStartCopy(paths,task,task.startCommit===commit && task.startSession===sessionId)
    if (task.startNotice) throw new Error(task.startNotice)
    if (task.startLane) return true
    task.startCommit=commit
    delete task.startDirectory
    save(paths,task)
    git(paths.root,'worktree','add','--detach',run.worktree,commit)
    const dir=lstatSync(run.worktree)
    task.startDirectory=dir.dev+':'+dir.ino
    save(paths,task)
    await setupCopy(run,readProfile(paths.root,'Check',commit),run.worktree,'setup.log',commit,task.lane!,true)
    verifyDetached(run.worktree,commit)
    await stopServices(join(run.state,'services'),run.serviceKey,task.serviceStopSeconds)
    task.startLane=task.lane
    task.startSession=sessionId
    return false
  } catch (error) {
    if (task.startNotice) throw error
    await removeStartCopy(paths,task)
    appendFileSync(join(run.state,'setup.log'),String(error)+'\n',{mode:0o600})
    throw new Error('Could not prepare the copy of main. See state/'+task.issue+'/start/setup.log.')
  }
}

export async function cleanup(paths: Paths, task: Task) {
  const notes = await removeStartCopy(paths,task)
  delete task.startNotice
  const local: string[] = []
  const file = join(paths.state,'services')
  try {
    const live = serviceProcesses(file,task.serviceKey!)
    await stopServices(file,task.serviceKey!,task.serviceStopSeconds)
    try { removeLocal(paths,task,local) }
    catch (error) { task.cleanupUnverified=true; local.push(String(error)) }
    if (live.size && local.length) local.push('Services stopped: '+[...live.keys()].join(', '))
  } catch (error) { local.push(String(error)) }
  notes.push(...local)
  task.leftovers = notes
  task.message += notes.length ? '\nInspect '+paths.worktree+' and '+paths.state+'\n'+notes.join('\n') : '\nCleanup complete.'
  task.phase = 'merged'
}

// Acknowledgement never removes a copy, ref or service.
function clearedLocally(paths:Paths,task:Task) {
  const {root,worktree,state,issue}=paths
  if (existsSync(worktree)) return false
  const run=startCopy(paths,task)
  if (existsSync(run.worktree) || serviceProcesses(join(run.state,'services'),run.serviceKey).size) return false
  const copies=[worktree,run.worktree]
  const branch='refs/heads/pipeline/'+issue
  const tracking='refs/remotes/'+readProfile(root,'Merge').remote+'/pipeline/'+issue
  if (git(root,'for-each-ref','--format=%(refname)',branch)) return false
  const ref=git(root,'for-each-ref','--format=%(objectname)%(symref)',tracking)
  if (ref && ref!==task.ready?.head) return false
  const lines=git(root,'-c','core.quotePath=false','worktree','list','--porcelain').split('\n')
  if (copies.some(path=>lines.includes('worktree '+path)) || lines.includes('branch '+branch)) return false
  return !serviceProcesses(join(state,'services'),task.serviceKey!).size
}

export async function recheckLeftovers(paths:Paths,task:Task,signal:AbortSignal) {
  if (!clearedLocally(paths,task)) return true
  if (task.cleanupUnverified) {
    if (await repository(paths,task).branchExists('pipeline/'+paths.issue,signal)) return true
  }
  await clearLeftovers(paths,false)
  return false
}

export async function clearLeftovers(paths:Paths,manual:boolean) {
  await withLock(paths,async()=>{
    const task=load(paths)
    if (!task?.leftovers?.length || (task.phase!=='merged' && !(manual && task.phase==='dropped'))) {
      if (manual) throw new Error('No cleanup notice for #'+paths.issue)
      return
    }
    if (!manual && !clearedLocally(paths,task)) return
    task.leftovers=[]
    task.message=task.message?.split('\nInspect '+paths.worktree+' and '+paths.state+'\n')[0]+
      (manual?'\nCleanup acknowledged.':'\nLocal cleanup complete.')
    save(paths,task)
  })
}
