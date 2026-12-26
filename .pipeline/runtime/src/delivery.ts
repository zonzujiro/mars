import { next } from './routing.ts'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { knownFailures, snapshot } from './approval.ts'
import { briefFile, section, date, firstLine } from './record.ts'
import { fileFollowUps, reconcileFiling, repository, type Issue, type Pull } from './github.ts'
import { checkWorktree, git, readProfile } from './project.ts'
import { latestCheck, releaseTurn, save, takeTurn, type Paths, type Task } from './state.ts'

function description(paths: Paths, task: Task) {
  const record = readFileSync(paths.record,'utf8')
  const ready=task.ready!
  const change=firstLine(ready.message.slice(ready.warning.length))
  const check=section(record,'Check')
  const findings=check.match(/^Findings:[ \t]*\r?\n(?:[ \t]*\r?\n)*((?:\|.*(?:\n|$))+)/m)?.[1]?.trim()
  const merged=task.attempts.findLast(a=>a.full)?.full
  const verdict=merged?.code===0 && merged.head===ready.head ? 'Full checks passed.' : 'Check passed '+latestCheck(task)!.head+'.'
  const time=Object.entries(task.elapsed).map(([step,ms])=>step+' '+(ms/60000).toFixed(2)+' min').join(', ')
  const fields:Record<string,string>={
    n:task.issue, 'what changed':change, "the program's rule-change warnings":ready.warning.trim(),
    each:'\n'+section(record,'Criteria'), 'findings and fixes':'\n'+(findings ?? 'None recorded'),
    'known failures':knownFailures(task)?.replace(/^Known failures:\s*/,'') ?? '', commit:ready.head,
    "the full checks' result":verdict, 'minutes per step':time,
    'approval text':readProfile(paths.root,'Merge').approvalText, date:date(task.approval!.at),
    "the program's hidden marker":task.pull!.key,
  }
  return briefFile('pr-template').trim().split('\n').filter(line=>
    line && (knownFailures(task) || !line.startsWith('Known failures:'))
  ).map(line=>line.replace(/<([^<>,:;]+)(?:[:,;].*)?>/g,(_,key)=>{
    if (!Object.hasOwn(fields,key)) throw new Error('Unknown pull request field '+key)
    return fields[key]!
  }).replace(/: \n/,':\n')).filter(Boolean).join('\n\n')
}

export function deliver(paths: Paths, task: Task) {
  const repo = repository(paths,task)
  const ready = task.ready!
  const branch = 'pipeline/'+task.issue
  if (repo.main !== ready.main || repo.remote !== ready.remote || ready.proof !== task.approval?.proof) {
    throw new Error('The destination or approval changed.')
  }
  reconcileFiling(task,repo)
  task.pull ??= {key:'<!-- pipeline:'+randomUUID()+' -->'}
  const pull = task.pull
  // Look for the merge first. GitHub may already have deleted the head ref.
  let pr = pull.number ? repo.api<Pull>('pulls/'+pull.number) : repo.list<Pull>('pulls',pull.key)
  if (pr) {
    if (pr.head.ref !== branch || pr.base.ref !== ready.main || !pr.body?.includes(pull.key)) {
      throw new Error('Unexpected pull request.')
    }
    pull.number = pr.number
  }
  if (!pr?.merged_at) {
    if (pr && pr.state !== 'open') throw new Error('Pull request closed without merging.')
    // Reconcile the original approval before any route can replace it.
    const remoteHead = repo.tip(branch)
    if (remoteHead === ready.head) pull.sent = ready.head
    checkWorktree(paths)
    if (git(paths.worktree,'rev-parse','HEAD') !== ready.head) {
      delete task.approval
      return next(task, 'Check', 'Task branch changed after Ready. Review all changes on HEAD.')
    }
    const current = snapshot(paths,task,ready.message,ready.base)
    if (current.proof !== ready.proof) {
      delete task.approval
      return next(task, 'Merge')
    }
    const base = repo.fetchMain()
    if (base !== ready.base) {
      git(paths.root,'merge-base','--is-ancestor',ready.base,base)
      return next(task, 'Merge')
    }
    if (remoteHead && remoteHead !== ready.head && remoteHead !== pull.sent)
      throw new Error('Unexpected remote task branch. Preserving it.')
    fileFollowUps(paths,task,repo)
    if (remoteHead !== ready.head) repo.push(ready.head,branch)
    pull.sent = ready.head
    const body = description(paths,task)
    if (!pr) {
      pr = repo.api<Pull>('pulls','POST',{head:branch,base:ready.main,title:'Issue #'+task.issue,body})
      pull.number = pr.number
    } else if (body !== pr.body) {
      repo.api('pulls/'+pr.number,'PATCH',{body})
    }
    // Only the base comparison and the merge must exclude other publishers.
    takeTurn(paths)
    try {
      const last = repo.tip(ready.main)
      if (last !== base) return next(task, 'Merge')
      pull.lastBase = base
      repo.api('pulls/'+pr.number+'/merge','PUT',{merge_method:'merge',sha:ready.head})
    } finally { releaseTurn(paths) }
    pr = repo.api<Pull>('pulls/'+pr.number)
  }
  const commit = pr.merge_commit_sha
  if (!pr.merged_at || !commit || !pull.lastBase) throw new Error('Merge not confirmed. Retry start.')
  const main = repo.fetchMain()
  git(paths.root,'merge-base','--is-ancestor',commit,main)
  const parents = git(paths.root,'show','-s','--format=%P',commit).split(' ')
  if (parents.length !== 2 || parents[1] !== ready.head) throw new Error('Unexpected merge parents.')
  pull.landed = commit
  save(paths,task)
  const issue = 'issues/'+task.issue
  if (repo.api<Issue>(issue).state !== 'closed') repo.api(issue,'PATCH',{state:'closed',state_reason:'completed'})
  task.phase = 'cleanup'
  task.message = ['Merged #'+pr.number+' at '+commit,...task.approval.skipped ?? []].filter(Boolean).join('\n')
  if (parents[0] !== pull.lastBase) task.message += "\nMain moved during the merge, so this combination was not tested."
}
