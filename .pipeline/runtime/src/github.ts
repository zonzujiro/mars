import { promisify } from 'node:util'
import { execFile, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { git, readProfile } from './project.ts'
import { takeTurn, releaseTurn, latestCheck, save, type Paths, type Task } from './state.ts'

// Keep the issue lock alive even if the driver dies while a write is in flight.
// Every retry starts from observations, never by replaying the last command.
export function repository(paths: Paths, task: Task) {
  const {main,remote,name,destination}=githubDestination(paths.root,readProfile(paths.root,task.step))
  task.destination ??= destination
  if (destination!==task.destination) throw new Error('Unknown or changed GitHub destination. Check profile and remote.')
  function run(command: string, args: string[]) {
    task.github = {action: command + ' ' + args.slice(0, 4).join(' '), finished: false}
    save(paths, task)
    const output = execFileSync(command, args, {
      cwd: paths.root, encoding: 'utf8', maxBuffer: 64*1024*1024,
      stdio: ['ignore','pipe','pipe',paths.lock!,paths.turn ?? 'ignore'],
      env: {...process.env, GH_PROMPT_DISABLED: '1', GIT_TERMINAL_PROMPT: '0'},
    })
    task.github.finished = true
    save(paths, task)
    return output.trim()
  }
  function api<T>(path: string, method = 'GET', fields: Record<string,string> = {}, pages = false): T {
    const args = ['api', 'repos/'+name+'/'+path, '-X', method,'--hostname','github.com']
    if (pages) args.push('--paginate', '--slurp')
    for (const [key,value] of Object.entries(fields)) args.push('-f', key+'='+value)
    const data = JSON.parse(run('gh',args))
    return pages ? data.flat() : data
  }
  function list<T extends Issue>(kind: string, key: string, state = 'all') {
    const records = api<T[]>(kind+'?state='+state+'&per_page=100', 'GET', {}, true)
    const matches = records.filter(item=>item.body?.includes(key))
    if (matches.length > 1) throw new Error('Ambiguous GitHub action marker.')
    return matches[0]
  }
  const tipArgs = (branch:string)=>['ls-remote','--heads',remote,'refs/heads/'+branch]
  function tip(branch: string) {
    return run('git',tipArgs(branch)).split(/\s/)[0]!
  }
  // A background observation needs neither an action checkpoint nor a
  // task lock. A failed lookup is never evidence of deletion.
  async function branchExists(branch:string,signal:AbortSignal) {
    const {stdout}=await promisify(execFile)('git',tipArgs(branch),{
      cwd:paths.root,signal,timeout:15000,env:{...process.env,GIT_TERMINAL_PROMPT:'0'},
    })
    return !!stdout.trim()
  }
  function fetchMain() {
    // Worktrees share mutable refs, including remote-tracking ones. Fetch
    // the exact object advertised by the remote and keep that identity.
    const commit = tip(main)
    if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(commit)) throw new Error('Missing remote branch '+main)
    run('git',['fetch','--no-tags','--no-write-fetch-head',remote,commit])
    return commit
  }
  return {api,list,tip,branchExists,fetchMain,main,remote,
    push: (head:string, branch:string)=>run('git',['push',remote,head+':refs/heads/'+branch])}
}

export type Issue = {number: number, state: string, body?: string, pull_request?: unknown}
export type Pull = Issue & {
  merged_at?: string, merge_commit_sha?: string, head: {ref:string, sha:string}, base: {ref:string}
}

export function openIssue(paths: Paths, task: Task) {
  const request = task.request!
  const repo = repository(paths, task)
  const title = request.text.split('\n')[0]!.slice(0,180) || 'Split from #'+task.issue
  request.number = openOnce(repo,task,title,request.text,request.key)
  save(paths,task)
  return request.number
}

// Every test that is red on main has one open issue. The reviewer names the one it found.
export function fileKnownFailures(paths:Paths, task:Task) {
  const repo = repository(paths,task)
  for (const failure of latestCheck(task)!.result!.known_failures ?? []) {
    if (failure.issue) continue
    const key = '<!-- pipeline red '+encodeURIComponent(failure.test)+' -->'
    // Two parallel reviews may discover the same failure on main.
    takeTurn(paths,'failure-'+createHash('sha256').update(key).digest('hex'))
    try {
      failure.issue = openOnce(repo,task,('Test fails on '+repo.main+': '+failure.test).slice(0,180),failure.test+'\n\n'+failure.why,key,'open')
    } finally { releaseTurn(paths) }
    save(paths,task)
  }
}

// The hidden key finds an issue that an interrupted pass or another task has already opened.
function openOnce(repo:Repo, task:Task, title:string, text:string, key:string, state?:string) {
  const issue = repo.list<Issue>('issues',key,state) ?? repo.api<Issue>('issues','POST',{
    title, body: text+'\n\nFrom #'+task.issue+'\n'+key,
  })
  if (issue.pull_request || !issue.number) throw new Error('Expected a GitHub issue.')
  return issue.number
}

export function githubDestination(root:string,{main,remote,repository:configured}:ReturnType<typeof readProfile>) {
  if (!/^[\w][\w.-]*$/.test(remote)) throw new Error('Expected a Git remote name.')
  const url = git(root,'remote','get-url',remote)
  const push = git(root,'remote','get-url','--push','--all',remote)
  const inferred = url.match(/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([^/]+\/[^/]+?)(?:\.git)?$/)?.[1]
  const name = configured ?? inferred
  const destination = createHash('sha256').update(JSON.stringify([url,name,main])).digest('hex')
  if (push !== url || !name || !/^[\w.-]+\/[\w.-]+$/.test(name)
    || (inferred && inferred !== name)) throw new Error('Unknown or changed GitHub destination. Check profile and remote.')
  return {main,remote,name,destination}
}

type Repo=ReturnType<typeof repository>

function hasComment(repo:Repo, number:number, key:string) {
  const comments=repo.api<{body:string}[]>('issues/'+number+'/comments?per_page=100','GET',{},true)
  return comments.some(c=>c.body.includes(key))
}

function commentOnce(repo:Repo, number:number, text:string, key:string) {
  if (!hasComment(repo,number,key)) repo.api('issues/'+number+'/comments','POST',{body:text+'\n'+key})
}

export function followUps(message:string,ids:string[]) {
  const blocks=new Map<string,string>()
  for (const match of message.replaceAll('\r\n','\n').matchAll(/^(F-\d+):[ \t]+\S.*(?:\n  .*)*/gm)) {
    const id=match[1]!
    if (ids.includes(id) && blocks.has(id)) throw new Error('Duplicate follow-up '+id)
    blocks.set(id,match[0])
  }
  return [...new Set(ids)].map(id=>{
    const block=blocks.get(id)
    if (!block) throw new Error('Unknown follow-up '+id)
    return block
  })
}

export function followUpTitle(block:string) {
  return block.split('\n')[0]!.replace(/^F-\d+:\s+/,'').trim()
}

function rememberFiling(task:Task,number:number) {
  const {id,title}=task.filing!
  task.filedFollowUps ??= {}
  task.filedFollowUps[id]=number
  task.filedTitles ??= {}
  task.filedTitles[id]=title
  delete task.filing
}

// A crash can leave an external write ahead of its checkpoint. Observe it
// even if a new commit will invalidate the approval on this retry.
export function reconcileFiling(task:Task,repo:Repo) {
  if (!task.filing) return
  const {existing,key}=task.filing
  const number=existing ? hasComment(repo,existing,key) && existing : repo.list<Issue>('issues',key)?.number
  if (number) rememberFiling(task,number)
  else delete task.filing
}

export function fileFollowUps(paths:Paths,task:Task,repo:Repo) {
  if (!task.approval?.followUps) return
  for (const {block,key} of task.approval.followUps) {
    const [header,...body]=block.split('\n')
    const id=header!.split(':')[0]!
    if (task.filedFollowUps?.[id]) continue
    const title=followUpTitle(block)
    if (Object.values(task.filedTitles ?? {}).includes(title)) continue
    const match=/^Existing #([1-9]\d*):/.exec(title)
    const existing=match ? Number(match[1]) : undefined
    // The repository checkpoints the intent before every GitHub call.
    task.filing={key,id,existing,title}
    if (existing) {
      commentOnce(repo,existing,block+'\n\nFrom #'+task.issue,key)
      rememberFiling(task,existing)
    } else {
      rememberFiling(task,openOnce(repo,task,title,body.join('\n'),key))
    }
  }
  delete task.approval.followUps
  save(paths,task)
}
