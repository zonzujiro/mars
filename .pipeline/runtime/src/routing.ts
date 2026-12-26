import { adapter } from './adapters.ts'
import { detourMissing } from './drift.ts'
import { appPort, setupNotice, shutdownNotice } from './lanes.ts'
import { readFileSync, writeFileSync } from 'node:fs'
import { fullRuns, greenLight, knownFailures, snapshot } from './approval.ts'
import { randomUUID } from 'node:crypto'
import { followUpTitle, followUps, openIssue } from './github.ts'
import { readProfile, checkWorktree, workingStatus, git } from './project.ts'
import { beginRound, commandTime, summary, timeTaken } from './clock.ts'
import { date, selectedRows, writeCriteria, type Table } from './record.ts'
import { failed, latestCheck, type Attempt, type Paths, type Task } from './state.ts'
import { given, parseResult, type AgentStep, type Step } from './steps.ts'

export type Action =
  | { command: 'start' | 'status' }
  | { command: 'approve', file?: string[], at?: number }
  | { command: 'send back', comment: string, at?: number }

export function stop(task: Task, phase: Task['phase'], message: string) {
  task.phase = phase
  task.message=message
  task.stopId = randomUUID()
  task.waitingSince ??= Date.now()
}

export function next(task: Task, step: Step, comment?: string) {
  resume(task, step, comment)
  beginRound(task)
}

function resume(task: Task, step: Step, comment?: string) {
  task.step = step
  task.phase = 'pending'
  task.comment = comment
  delete task.message
  delete task.resumeId
}

function remainingDraft(task:Task,rows:Table) {
  for (const split of task.splits ?? []) {
    const remaining=rows.filter(row=>split.rows.some(old=>old[1]===row[1]))
    if (remaining.length) return 'Remove '+remaining.map(row=>row[0]).join(', ')+'; they moved to #'+split.number+'.'
  }
}

export function handleIssue(paths:Paths,task:Task) {
  const {rows}=task.request!
  const number=task.request!.number ?? openIssue(paths,task)
  task.splits ??= []
  task.splits.push({number,rows})
  delete task.request
  next(task,'Agree','Remove '+rows.map(r=>r[0]).join(', ')+'; they moved to #'+number+'.')
  task.resumeId=task.attempts.at(-1)!.sessionId
}

// The same session gets one chance to correct its answer.
function correct(task:Task,run:Attempt,problem:string) {
  run.error=problem
  run.cause='correction'
  const repeated=task.correcting
  task.correcting=true
  resume(task,run.step,problem)
  task.resumeId=run.sessionId
  if (repeated) throw new Error(problem+' Retry the correction with start.')
}

export function route(paths:Paths,task:Task,run:Attempt,output:unknown) {
  const step=run.step as AgentStep
  const problems:string[]=[]
  let result
  try { result=run.result=parseResult(step,output,task.criteria) }
  catch (error) {
    if (step!=='Check') throw error
    return correct(task,run,String(error))
  }
  const {status,reason}=result
  const message=status+' — '+reason
  if (step==='Agree') {
    task.criteria=result.criteria!.map(({id,text})=>[id,text,'',''])
    task.screen=given(result.prototype)
    const ids=task.criteria.map(row=>row[0]!)
    if (new Set(ids).size!==ids.length) problems.push('Give every criterion its own number.')
    if (!ids.some(id=>id.startsWith('AC-'))) problems.push('Add an acceptance criterion.')
    const remove=remainingDraft(task,task.criteria)
    if (remove) problems.push(remove)
  }
  if (status==='Needs your decision') {
    if (step==='Agree') writeCriteria(paths,task)
    delete task.correcting
    return stop(task,'decision',message)
  }
  for (const row of task.criteria ?? []) {
    const id=row[0]!
    if (step==='Build') row.splice(2,2,result.proofs![id]!,'')
    if (step==='Check') row[3]=(result.verdicts![id]!.met ? 'Met: ' : 'Unmet: ')+result.verdicts![id]!.evidence
  }
  writeCriteria(paths,task)
  if (step==='Build' || step==='Prototype') {
    const dirty=workingStatus(paths)
    if (dirty.length) problems.push('Commit or remove these changes:\n'+dirty.join('\n'))
    if (task.updateBase && git(paths.worktree,'merge-base',task.updateBase,'HEAD')!==task.updateBase)
      problems.push('Commit the merge of '+task.updateBase+'.')
  }
  if (status==='Passed') {
    const unmet=task.criteria!.filter(row=>!row[3]!.startsWith('Met: ')).map(row=>row[0])
    if (unmet.length) problems.push('Passed with unmet '+unmet.join(', ')+'.')
    if (readProfile(paths.root,step,run.rulesBase).commands.full_checks) {
      if (!fullRuns(paths).length)
        problems.push('Passed needs a finished run of the full_checks command in your prompt, without further arguments. There is none.')
      else if (greenLight(paths,task,run.head!)===false)
        problems.push('The full checks failed on '+run.head+'. Passed needs them green, or the failures named in known_failures.')
    }
  }
  if (step==='Build') {
    if (detourMissing(paths,task,readFileSync(paths.record,'utf8')))
      problems.push('Add one Detour: line in Build: what you are doing now, why the plan did not expect it and what you will cut.')
  }
  if (problems.length) return correct(task,run,problems.join(' '))
  delete task.correcting
  if (task.updateBase) task.rulesBase=task.updateBase
  delete task.updateBase
  switch (status) {
    case 'Criteria ready':
      return stop(task,'waiting_approval',(task.criteria!.length>12 ? 'Too large: '+task.criteria!.length+' criteria. ' : '')+
        message+'\nPrototype: '+(task.screen || 'none'))
    case 'Prototype ready': return stop(task,'waiting_approval',message)
    case 'Built': return next(task,'Check',reason)
    case 'Must fix':
      delete task.approval
      task.revised=true
      return next(task,'Build',reason)
    case 'Passed': return next(task,'Merge')
    default: throw new Error('Unhandled result ' + status)
  }
}

// Check's message goes to the owner once the branch has main in it.
export function ready(paths:Paths,task:Task) {
  const message=[latestCheck(task)!.result!.reason,timeTaken(task),knownFailures(task)].filter(Boolean).join('\n')
  const candidate = snapshot(paths,task,message)
  const record = readFileSync(paths.record,'utf8')
  const updated = record.replace(/(^## Merge message\n)(?:This task changes (?:the agents' rules|its sources): .*\n)*/m,
    (_, heading) => heading + candidate.warning)
  if (updated !== record) writeFileSync(paths.record,updated)
  task.ready = candidate
  if (task.approval?.proof === task.ready.proof) {
    task.phase = 'shipping'
    return
  }
  delete task.approval
  const filed=Object.entries(task.filedFollowUps ?? {}).map(([id,n])=>id+" '"+task.filedTitles![id]+"' on #"+n)
  stop(task,'ready',candidate.warning+['Ready — '+message,
    filed.length ? 'Already filed: '+filed.join(', ') : ''].filter(Boolean).join('\n'))
}

export function dropping(action:Action) {
  return action.command==='send back' && /^drop$/i.test(action.comment.trim())
}

export function checkAnswer(task:Task, action:Action) {
  const approve = action.command === 'approve'
  const comment = action.command === 'send back' ? action.comment : undefined
  const skipped:string[]=[]
  if (approve && action.file) {
    if (task.phase!=='ready') throw new Error('File follow-ups only at Ready.')
    for (const block of followUps(task.ready!.message,action.file)) {
      const id=block.split(':')[0]!
      const title=followUpTitle(block)
      if (task.filedFollowUps?.[id] && task.filedTitles![id]!==title)
        throw new Error(id+' already filed with a different title.')
      const prior=Object.entries(task.filedTitles ?? {}).find(([,value])=>value===title)
      if (prior && prior[0]!==id)
        skipped.push('Skipped '+id+" '"+title+"' — already filed as "+prior[0]+' on #'+task.filedFollowUps![prior[0]]+'.')
    }
  }
  const phase = task.phase
  if (dropping(action) && (task.waitingSince || failed(phase))) return
  if (comment && task.frozen && /^agree:\s*\S/i.test(comment) && failed(phase)) return
  if (!task.waitingSince) throw new Error('No answer pending.')
  if (approve && !['waiting_approval','ready'].includes(phase)) throw new Error('No approval pending.')
  if (comment && /^split:/i.test(comment)) {
    if (task.step!=='Agree') throw new Error('Split only at Agree.')
    selectedRows(task.criteria!,comment)
  }
  return skipped
}

export function answer(paths: Paths, task: Task, action: Action) {
  const skipped=checkAnswer(task,action)
  const approve = action.command === 'approve'
  const comment = action.command === 'send back' ? action.comment : undefined
  const entry = { command: action.command, comment, at: ('at' in action && action.at) || Date.now(), step: task.step }
  const phase = task.phase
  if (task.waitingSince) task.ownerWaitMs += entry.at - task.waitingSince
  delete task.waitingSince
  if (dropping(action)) {
    task.answers.push(entry)
    delete task.signIn
    delete task.request
    task.phase='dropped'
    task.message='Dropped by owner. Working copy retained.'
    return
  }
  if (comment && task.frozen && /^agree:\s*\S/i.test(comment)) {
    task.answers.push(entry)
    if (checkWorktree(paths,true)) git(paths.worktree,'merge','--abort')
    delete task.updateBase
    if (task.attempts.some(a=>a.step==='Build')) task.revised=true
    delete task.frozen
    delete task.prototype
    delete task.approval
    delete task.correcting
    const record=readFileSync(paths.record,'utf8')
    writeFileSync(paths.record,record.replace(/^## Prototype\nApproved prototype: .*\n/m,''))
    writeCriteria(paths,task)
    next(task,'Agree',comment)
    task.resumeId=task.attempts.findLast(a=>a.step==='Agree')?.sessionId
    return
  }
  if (comment && /^split:/i.test(comment)) {
    delete task.correcting
    task.answers.push(entry)
    task.request={...selectedRows(task.criteria!,comment),key:'<!-- pipeline:'+randomUUID()+' -->'}
    task.phase='opening'
    return
  }
  if (phase==='waiting_approval' && task.step==='Prototype') {
    task.answers.push(entry)
    const run=task.attempts.at(-1)!
    if (!approve) {
      next(task,'Prototype',comment)
      task.resumeId=run.sessionId
      return
    }
    const commit=git(paths.worktree,'rev-parse','HEAD')
    task.prototype='Approved prototype: '+commit+' '+run.result!.reason.trim().replace(/\r?\n/g,' ')
    const record=readFileSync(paths.record,'utf8')
    const heading='## Prototype\n'+task.prototype+'\n'
    writeFileSync(paths.record,record.replace(/^## Prototype\r?\n(?:Approved prototype: .*\r?\n)?|^(?=## Build$)/m,()=>heading))
    return next(task,'Build')
  }
  if (approve && phase==='waiting_approval') {
    task.frozen='Frozen from issue #'+task.issue+' on '+date(entry.at)+'. '+readProfile(paths.root,task.step).approvalText+'.'
    writeCriteria(paths,task)
    task.answers.push(entry)
    return task.screen ? next(task,'Prototype',task.screen) : next(task,'Build')
  }
  task.answers.push(entry)
  if (phase === 'ready') {
    if (approve) {
      task.approval = {proof:task.ready!.proof, at:entry.at, skipped}
      if (action.file) task.approval.followUps=followUps(task.ready!.message,action.file)
        .map(block=>({block,key:`<!-- pipeline:#${task.issue} ${block.split(':')[0]} -->`}))
      task.phase = 'shipping'
      return
    }
    task.revised=true
    return next(task,'Build',comment)
  }
  task.phase='pending'
  delete task.message
  if (comment) task.comment=comment
  task.resumeId=task.attempts.findLast(a=>a.step===task.step)?.sessionId
}

export function agreeOption(task:Task) {
  if (task.frozen && (task.waitingSince || failed(task.phase))) return 'Or send back '+task.issue+' "agree: <change>".'
}

export function describe(paths: Paths, task: Task, interrupted: boolean) {
  const labels = {
    paused: 'paused', preparing: 'preparing working copy', setup_failed: 'preparation failed', pending: 'starting',
    running: 'running', failed: 'failed', waiting_approval: 'waiting for approval',
    decision: 'waiting for details', ready: 'waiting for merge approval',
    opening: 'opening issue', shipping: 'merging', cleanup: 'cleaning up', merged: 'merged', dropped: 'dropped',
  }
  const id = task.issue
  const send = `send back ${id}`
  const options: Partial<Record<Task['phase'], string>> = {
    waiting_approval:'Review '+paths.record+'\nRun approve '+id+' or '+send+' "<comment>".'+(task.step==='Agree'?' Or '+send+' "split: <IDs> <note>".':''),
    ready:`Review ${paths.record}\nRun approve ${id}, approve ${id} file F-1 F-3 or ${send} "<comment>".`,
    decision:`Run ${send} "<details>".`,
    failed:`Retry with start ${id}.`,
    setup_failed:`Retry with start ${id}.`,
  }
  const time = summary(task)
  const port=appPort(paths,task)
  const runs=task.attempts.filter(run=>run.step!=='Merge')
  return [
    `#${id} ${task.step} — ${interrupted ? 'interrupted' : labels[task.phase]}`,
    task.message ?? task.setupError,
    task.startNotice,
    task.phase==='dropped' ? task.leftovers?.join('\n') : undefined,
    setupNotice(paths,task),
    shutdownNotice(task),
    task.lane ? 'Lane '+task.lane+(port ? ' · http://127.0.0.1:'+port+'/' : '') :
      task.waitingSince ? 'App stopped while waiting for you' : undefined,
    ...(task.splits ?? []).map(({number,rows})=>rows.map(row=>row[0]).join(', ')+' split to #'+number+'.'),
    interrupted ? `Run start ${id}.` : task.signIn ? undefined : options[task.phase],
    agreeOption(task),
    options[task.phase] ? `Or ${send} "drop".` : '',
    runs.length ? commandTime(runs,run=>adapter(run.agent,run.step).commands(paths,run)) : '',
    time.missed ? `Missed ${time.targetMinutes} minute target.` : '',
  ].filter(Boolean).join('\n')
}
