import { appPort, setupNotice, shutdownNotice } from './lanes.ts'
import { adapter } from './adapters.ts'
import { existsSync, statSync } from 'node:fs'
import { readProfile, websitePort } from './project.ts'
import { basename, join } from 'node:path'
import { budgetMinutes, currentOperation } from './clock.ts'
import { issues, job, jobFile, failureFile, readOptional } from './jobs.ts'
import { workingCopies } from './copies.ts'
import { agreeOption } from './routing.ts'
import { failed, finished as isFinished, load, taskPaths, type Paths } from './state.ts'

function details(paths:Paths) {
  const task=load(paths)
  const error=readOptional(failureFile(paths))
  if (!task) return {id:paths.issue,rank:error?0:4,phase:error?'failed':'queued',message:error}
  const request=job(paths)
  const phase=!task.releaseError && request && request.id!==task.jobId?'queued':task.phase
  const run=task.attempts.at(-1)
  let live
  if (phase==='running' && run) {
    try { live=adapter(run.agent,run.step).activity(paths,run) } catch { /* Agent is starting. */ }
  }
  const op=currentOperation(task)
  const steps=Object.entries(budgetMinutes).map(([name,budget])=>{
    const key=name as keyof typeof task.elapsed
    const elapsed=task.elapsed[key] ?? 0
    const active=op?.name===name && (phase==='running' || op.name==='Check')
    return {name,budget,ms:elapsed+(active?Math.max(0,Date.now()-op.startedAt):0)}
  })
  const operation=op?.name==='Merge' && phase==='shipping'?'Delivery':op?.name
  if (op && operation && phase!=='running' && operation!=='Check') steps.push({name:operation,budget:op.minutes,ms:Math.max(0,Date.now()-op.startedAt)})
  const current=steps.findLast(s=>s.name===(operation ?? task.step))!
  const waiting=phase!=='queued' && (!!task.releaseError || !!task.waitingSince || !!task.leftovers?.length || !!error || failed(task.phase))
  const finished=phase!=='queued' && isFinished(phase)
  const over=!finished && phase!=='queued' && current.ms>current.budget*60000
  const rank=waiting?0:over?1:phase==='paused'?2:finished?5:phase==='queued'?4:3
  const port=appPort(paths,task)
  const rows=task.criteria ?? []
  const links=[{name:'Record',file:'record.md'}, {name:'Setup log',file:'setup.log'}]
  links.push({name:'Starting-copy changes',file:'start/changes.txt'})
  links.push({name:'Starting-copy setup log',file:'start/setup.log'})
  for (const [i,a] of task.attempts.entries()) {
    const label=(i+1)+' '+a.step
    links.push({name:label+' log',file:a.log},{name:label+' errors',file:a.log.replace(/live.jsonl$/,'stderr.log')})
  }
  return {id:paths.issue,phase,rank,over,steps,current,live,rows,
    total:steps.reduce((sum,s)=>sum+(s.name==='Setup' || s.name==='Delivery'?0:s.ms),0),
    agent:task.pause?.agent ?? run?.agent,until:task.pause?.until,
    setupNotice:setupNotice(paths,task),
    startCopy:existsSync(paths.startCopy) ? paths.startCopy : undefined,
    message:[task.startNotice,error || task.setupError || task.message,agreeOption(task),
      task.phase==='dropped' ? task.leftovers?.join('\n') : undefined,shutdownNotice(task)].filter(Boolean).join('\n'), leftovers:task.leftovers,
    port,lane:task.lane,stopped:!!task.waitingSince && !task.lane && phase!=='queued',
    links:links.filter(l=>existsSync(l.file==='record.md'?paths.record:join(paths.state,l.file)))}
}

function card(root:string,id:string) {
  try { return details(taskPaths(root,id)) }
  catch { return {id,phase:'unreadable',rank:0,message:'Cannot read saved task.'} }
}

export async function overview(root:string,issue?:string) {
  let profileError:string|undefined
  try {
    readProfile(root,'Agree')
    websitePort(root)
  } catch (error) {
    profileError='Cannot use .pipeline/profile.yaml — '+String(error).split('\n')[0]
  }
  const site={project:basename(root),profileError}
  if (issue) {
    const paths=taskPaths(root,issue)
    const present=[paths.snapshot,jobFile(paths),failureFile(paths)].some(file=>existsSync(file))
    return {...site,tasks:present?[card(root,issue)]:[],copies:[],others:[],checking:false,unavailable:false}
  }
  const ids=issues(root).filter(id=>{
    const paths=taskPaths(root,id)
    return [paths.snapshot,jobFile(paths),failureFile(paths)].some(file=>existsSync(file))
  })
  const archived=new Set<string>()
  const owned=new Set<string>()
  const cutoff=Date.now()-24*3600000
  const tasks=[]
  for (const id of ids) {
    const paths=taskPaths(root,id)
    try {
      const task=load(paths)
      if (task && isFinished(task.phase) && !task.leftovers?.length && !task.waitingSince &&
          !existsSync(jobFile(paths)) && !existsSync(failureFile(paths)) &&
          (task.completedAt ?? statSync(paths.snapshot).mtimeMs)<=cutoff) {
        archived.add(id)
        continue
      }
      if (task?.base) owned.add(id)
    } catch { owned.add(id) }
    tasks.push(card(root,id))
  }
  const copies=workingCopies(root,owned,archived,profileError)
  tasks.sort((a,b)=>a.rank-b.rank)
  return {...site,tasks,...copies}
}
export type Overview=Awaited<ReturnType<typeof overview>>
