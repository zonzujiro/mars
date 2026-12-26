import { adopt, discardPreview, predecessor, preview } from './candidate.ts'
import { claimLane, LaneBusy, Reschedule, drainLane, releaseLane } from './lanes.ts'
import { projectRules } from './rules.ts'
import { SignInRequired } from './sign-in.ts'
import { pausedUntil, publishLimit } from './usage.ts'
import { fileKnownFailures, repository } from './github.ts'
import { cleanup, prepareStartCopy, removeStartCopy } from './cleanup.ts'
import { deliver } from './delivery.ts'
import { randomUUID } from 'node:crypto'
import { closeSync, existsSync, fstatSync, openSync, readSync, statSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { adapter, type Inspection } from './adapters.ts'
import { budgetMinutes, copySetupDuration, lastEvidence, logTime } from './clock.ts'
import { commandEnv, runChild, SupervisorLost } from './process.ts'
import { type Profile, checkWorktree, workingStatus, restoreInstruction, git, prepare, setupLane, readProfile, verifyCommit } from './project.ts'
import { newDetours } from './drift.ts'
import { greenLight, saveFullRun } from './approval.ts'
import { dropping, answer, describe, handleIssue, next, ready, route, type Action } from './routing.ts'
import { held, load, save, taskPaths, TurnBusy, withLock, type Attempt, type Paths, type Task } from './state.ts'
import { permissions, promptFor, resultSchema, type AgentStep } from './steps.ts'

export type { Action }

function checkpoint(paths: Paths, task: Task) {
  save(paths, task)
  logTime(paths, task)
}

function fail(paths: Paths, task: Task, error: unknown, attempt?: Attempt): never {
  const message = error instanceof Error ? error.message : String(error)
  if (error instanceof SignInRequired) {
    task.signIn={agent:error.agent,version:error.version}
    if (attempt && (attempt.initialized || attempt.resume)) task.resumeId=attempt.sessionId
  }
  if (attempt) attempt.error = message
  task.stopId = randomUUID()
  task.phase = 'failed'
  task.message = message
  if (message===task.startNotice) delete task.startNotice
  checkpoint(paths, task)
  throw error
}

// A verified replacement wakes all workers using the same configuration.
// Keep the stop inactive until then, including across worker restarts.
export function loginReady(task:Task) {
  if (!task.signIn) return false
  const version=adapter(task.signIn.agent,task.step).loginVersion(true)
  return !!version && version!==task.signIn.version
}

export function active(task: Task) {
  return ['paused', 'running', 'preparing', 'pending', 'opening', 'shipping', 'cleanup'].includes(task.phase)
}

async function setup(paths: Paths, task: Task) {
  delete task.setupError
  task.phase = 'preparing'
  save(paths, task)
  try {
    const profile = readProfile(paths.root, task.step)
    adapter(profile.agent, task.step).checkLogin()
    task.operation = {name:"Setup", startedAt:Date.now(), minutes:profile.setupMinutes}
    save(paths,task)
    await drainLane(paths,task)
    await prepare(paths, profile, task, () => repository(paths, task).fetchMain())
    delete task.operation
  } catch (error) {
    delete task.operation
    if (error instanceof SignInRequired) task.signIn={agent:error.agent,version:error.version}
    task.setupError = error instanceof SignInRequired ? error.message : String(error)
    task.stopId = randomUUID()
    task.phase = 'setup_failed'
    save(paths, task)
    throw error
  }
  task.phase = 'pending'
  checkpoint(paths, task)
}

function pause(task:Task, agent:string, until:number) {
  task.pause = {agent,until}
  task.phase = 'paused'
  task.message = agent+' usage limit until '+new Date(until).toISOString()
}

function needsRestore(paths:Paths, task:Task, run:Attempt) {
  if (!run.baseline) return false
  const message=restoreInstruction(paths,{baseline:run.baseline,baselineHead:run.baselineHead})
  if (!message) {
    delete task.restore
    return false
  }
  const repeated=!!task.restore
  task.restore={baseline:run.baseline,baselineHead:run.baselineHead,message}
  task.resumeId=run.sessionId
  run.error=message
  run.cause??='correction'
  if (repeated) throw new Error(message)
  task.phase='pending'
  return true
}

// Inspect at agent exit so a usage pause starts then, even if cleanup takes longer.
async function settle(paths: Paths, task: Task, recovering: boolean, failure?: unknown) {
  const run = task.attempts.at(-1)!
  const exitPath = join(paths.state, dirname(run.log), 'exit.json')
  const exit = existsSync(exitPath) ? JSON.parse(readFileSync(exitPath, 'utf8')) : undefined
  run.estimated = !exit
  run.finishedAt = exit?.finishedAt ?? (recovering ? lastEvidence(paths, run) : Date.now())
  if (failure instanceof SupervisorLost) throw failure
  let report:Inspection | undefined
  try {
    const agent=adapter(run.agent,run.step)
    run.commands=agent.commands(paths,run)
    report=await agent.inspect(paths,run)
  } catch (error) { failure=error }
  if (run.initialized) {
    if (run.step==='Check') task.reviewer=run.sessionId
    if (run.step==='Prototype' || run.step==='Build') task.working=run.sessionId
  }
  run.detours = newDetours(paths, task)
  const duration = Math.max(0, run.finishedAt! - run.startedAt)
  task.elapsed[run.step] = (task.elapsed[run.step] ?? 0) + duration
  try {
    settleResult(paths,task,run,report,failure,recovering && (!exit || exit.interrupted))
  } finally {
    if (run.step==='Check') {
      const retry=task.step==='Check' && ['pending','paused','failed'].includes(task.phase)
      await removeStartCopy(paths,task,retry)
      save(paths,task)
    }
  }
}

function settleResult(paths:Paths,task:Task,run:Attempt,report:Inspection|undefined,failure:unknown,interrupted:boolean) {
  let inspecting=true
  try {
    if (!report) throw failure
    const {result:output,reset}=report
    inspecting=false
    const known = run.initialized || run.resume
    delete task.resumeId
    if (reset) {
      run.error = 'Usage limit'
      if (known) task.resumeId = run.sessionId
      pause(task,run.agent,publishLimit(run.agent,reset))
    } else if (output) {
      checkWorktree(paths,!!task.updateBase)
      if (needsRestore(paths,task,run)) return checkpoint(paths,task)
      if (run.step === 'Check') {
        run.head = git(paths.worktree,'rev-parse','HEAD')
        if (task.setupCommit && task.setupCommit!==run.head) {
          run.error='HEAD was restored after Check preparation. Repeat Check on the restored commit.'
          run.cause='correction'
          task.comment=run.error
          task.resumeId=run.sessionId
          task.phase='pending'
          return checkpoint(paths,task)
        }
      }
      const repair=task.resumeSetupError && permissions[run.step as AgentStep].code
      route(paths, task, run, output.data)
      if (repair && task.phase==='pending') task.retrySetup=true
    } else if (interrupted) {
      run.error = 'Interrupted'
      if (known) task.resumeId = run.sessionId
      task.phase = 'pending'
    } else {
      inspecting = true
      throw failure ?? new Error(`Missing final result in ${run.log}.`)
    }
  } catch (error) {
    if (error instanceof SignInRequired) fail(paths,task,error,run)
    if (!inspecting || run.initialized || !run.resume) fail(paths, task, error, run)
    run.error = `Session resume failed (${String(error)}). Starting a fresh session.`
    if (run.step==='Check') delete task.reviewer
    if (run.step==='Build' || run.step==='Prototype') delete task.working
    delete task.resumeId
    task.phase = 'pending'
  }
  checkpoint(paths, task)
}

// The task's app and, for comparison, a copy of main without this change.
async function prepareCheck(paths:Paths,task:Task,profile:Profile,commit:string,sessionId:string) {
  const startedAt=Date.now()
  const refresh=!!profile.setup && (!!task.retrySetup || task.setupCommit!==git(paths.worktree,'rev-parse','HEAD'))
  const operation=task.operation={name:'Check' as const,startedAt,minutes:budgetMinutes.Check,refreshing:refresh}
  const setupLog=join(paths.state,'setup.log')
  const offset=setupLogSize(setupLog)
  if (refresh || !profile.setup) delete task.setupCommit
  save(paths,task)

  async function refreshApp() {
    if (!refresh) return
    await setupLane(paths,task,profile,commit)
    delete task.resumeSetupError
    delete task.retrySetup
    operation.refreshing=false
    save(paths,task)
  }

  try {
    if (refresh) await drainLane(paths,task)
    const [lane,copy]=await Promise.allSettled([
      refreshApp(), prepareStartCopy(paths,task,commit,sessionId),
    ])
    if (lane.status==='rejected') throw lane.reason
    if (copy.status==='rejected') throw copy.reason
    if (profile.setup) verifyCommit(paths,task.setupCommit!)
    return copy.value
  } catch (error) {
    if (operation.refreshing) {
      await removeStartCopy(paths,task)
      // Build gets the log once. If the app still does not start after that, the owner has to look.
      if (!task.resumeSetupError) {
        task.resumeSetupError=String(error)+'\n'+setupLogTail(setupLog,offset)
        next(task,'Build','The app does not start with the latest main.')
        return false
      }
      task.setupError=String(error)+' See state/'+task.issue+'/setup.log.'
      task.stopId=randomUUID()
      task.phase='setup_failed'
    }
    throw error
  } finally {
    task.elapsed.Check=(task.elapsed.Check ?? 0)+Date.now()-startedAt
    delete task.operation
    if (task.phase==='setup_failed' || task.step==='Build') checkpoint(paths,task)
  }
}

// The one place where main comes in: before each round of Prototype, Build and Check, and before the merge.
// A conflict leaves the merge open for the agent that writes the code.
function bringMain(paths:Paths, task:Task) {
  const base = repository(paths,task).fetchMain()
  // A merge left by an interrupted pass starts over.
  if (checkWorktree(paths,true)) git(paths.worktree,'merge','--abort')
  delete task.updateBase
  try {
    if (git(paths.worktree,'merge-base',base,'HEAD')!==base) git(paths.worktree,'merge','--no-edit',base)
    task.rulesBase = base
  } catch (error) {
    if (!checkWorktree(paths,true)) throw error
    task.updateBase = base
  }
}

function startRound(paths:Paths, task:Task) {
  // Build can go on with unfinished work, such as a merge with conflicts. Main then comes in before Check.
  if (task.step!=='Check' && (checkWorktree(paths,true) ? task.updateBase : workingStatus(paths).length)) return
  const before = git(paths.worktree,'rev-parse','HEAD')
  bringMain(paths,task)
  if (task.lane && git(paths.worktree,'rev-parse','HEAD')!==before) task.retrySetup = true
  if (task.updateBase && task.step==='Check') next(task,'Build')
  save(paths,task)
}

// Merge has no agent. Ready needs main in the branch, and the full checks green on exactly the commit
// that will be merged. The reviewer judges red ones.
async function finish(paths: Paths, task: Task, reserve: () => void) {
  const startedAt = Date.now()
  bringMain(paths,task)
  const original = git(paths.worktree,'rev-parse','HEAD')
  const base = task.rulesBase!
  const profile = readProfile(paths.root,'Check',base)
  const command = !task.updateBase && !greenLight(paths,task,original) ? profile.commands.full_checks : undefined
  if (command && !task.lane) {
    delete task.setupCommit
    reserve()
  }
  const prior = command && predecessor(paths,task,base)
  const copy = prior ? preview(paths,original,prior) : undefined
  const checking = copy ?? paths
  const head = git(checking.worktree,'rev-parse','HEAD')
  task.operation = {checking:command ? head : undefined, name:'Merge', startedAt, minutes:budgetMinutes.Merge}
  const log = `${task.attempts.length + 1}-Merge/live.jsonl`
  const attempt: Attempt = {step:'Merge', agent:'program', resume:false, sessionId:'', startedAt, log, rulesBase:base}
  task.attempts.push(attempt)
  save(paths,task)
  let broken = false
  try {
    if (command && profile.setup && task.setupCommit!==head) {
      await drainLane(paths,task)
      try { await setupLane(checking,task,profile,base) }
      catch (error) {
        if (error instanceof SupervisorLost) throw error
        broken = true
      }
    }
    if (command && !broken) {
      const dir = dirname(join(paths.state,log))
      const rules = projectRules(checking,base,profile,dir,'Check')
      const output = join(dir,'output.log')
      const fd = openSync(output,'w',0o600)
      try {
        const code = await runChild(paths,'sh',['-c',rules.profile.commands.full_checks!],
          {cwd:checking.worktree,output:fd,error:fd,env:commandEnv(),endFile:join(dir,'exit.json'),allowFailure:true})
        verifyCommit(checking,head)
        attempt.full = {head,output,code}
        saveFullRun(paths,head,code)
      } finally { closeSync(fd) }
    }
  } finally {
    if (copy) {
      await drainLane(paths,task)
      discardPreview(paths)
      delete task.setupCommit
    }
  }
  attempt.finishedAt = Date.now()
  task.elapsed.Merge = (task.elapsed.Merge ?? 0)+attempt.finishedAt-startedAt
  const invalid = copy && prior && !await adopt(paths,task,original,head,prior)
  delete task.operation
  if (invalid) {
    next(task,'Merge')
  } else if (task.updateBase) {
    attempt.cause = 'main moved'
    attempt.error = 'Conflicts with main '+task.updateBase+'.'
    next(task,'Build')
  } else if (broken || attempt.full?.code) {
    attempt.cause = 'red tests'
    attempt.error = (broken ? 'The app does not start on ' : 'The full checks are red on ')+head+'.'
    next(task,'Check')
  } else {
    fileKnownFailures(paths,task)
    ready(paths,task)
  }
  checkpoint(paths,task)
}

async function runStep(paths: Paths, task: Task, reserve: () => void) {
  if (task.step==='Merge') return finish(paths,task,reserve)
  checkWorktree(paths,!!task.updateBase)
  const step = task.step
  const commit = task.rulesBase ?? task.base!
  const profile = readProfile(paths.root, step, commit)
  const agent = adapter(profile.agent, step)
  const until = pausedUntil(profile.agent)
  if (until > Date.now()) {
    pause(task,profile.agent,until)
    return checkpoint(paths,task)
  }
  agent.checkLogin()
  const log = `${task.attempts.length + 1}-${step}/live.jsonl`
  const dir = dirname(join(paths.state,log))
  const session = step === 'Check' ? task.reviewer : step==='Build' || step==='Prototype' ? task.working : undefined
  const resume = task.resumeId ?? session
  const sessionId = resume ?? randomUUID()
  const prior=task.attempts.at(-1)
  const rules=projectRules(paths,commit,profile,dir,step)
  const reusedCopy=step==='Check' ? await prepareCheck(paths,task,profile,commit,sessionId) : false
  if (task.step!==step) return
  const startedAt = Date.now()
  let prompt = promptFor(task,paths,rules.profile,sessionId,reusedCopy)
  if (task.resumeSetupError && profile.setup) {
    prompt += '\nThe app does not start: its setup failed. Full log: '+join(paths.state,'setup.log')+'\n'+task.resumeSetupError
    try {
      prompt += permissions[step].code
        ? '\nRepair the working copy if necessary, then retry setup from its root.'
        : '\nStay within your step permissions. Report any remaining setup problem.'
      prompt += '\nsetup_worktree = '+rules.retrySetup(profile.setup)
    } catch (error) { prompt += '\nSetup command unavailable: '+String(error) }
  }
  // Pauses and lost supervisors are still the same
  // read-only step. A new baseline here would legitimize a leftover edit.
  const interrupted=prior?.step===step && !prior.result ? prior : undefined
  const original=task.restore ?? interrupted
  const attempt: Attempt = {
    baseline: permissions[step].code ? undefined : original?.baseline ?? workingStatus(paths),
    baselineHead: permissions[step].code ? undefined : original?.baselineHead ?? git(paths.worktree,'rev-parse','HEAD'),
    step, rulesBase:commit, agent: profile.agent, startedAt, loginVersion:agent.loginVersion(),
    resume: !!resume, sessionId,
    log,
  }
  task.attempts.push(attempt)
  task.phase = 'running'
  delete task.message
  save(paths, task)
  let failure
  try {
    writeFileSync(join(dir, 'brief.md'), prompt)
    await agent.run(paths,attempt,prompt,rules,resultSchema(attempt.step as AgentStep,task.criteria))
  } catch (error) {
    failure=error
  }
  await settle(paths,task,false,failure)
}

function initial(issue: string): Task {
  return { issue, step: 'Agree', phase: 'preparing', attempts: [], answers: [], elapsed: {}, ownerWaitMs: 0 }
}

export async function advance(paths: Paths, action: Action, jobId?: string, lane?:number) {
  if (action.command==='status') return runTask(paths,action)
  try {
    await runTask(paths,action,jobId,lane)
  } catch (error) {
    if (error instanceof LaneBusy || error instanceof TurnBusy || error instanceof SupervisorLost) throw error
    const saved=load(paths)
    if (saved?.lane) {
      // Preserve the command failure while the worker retries shutdown separately.
      try { await releaseLane(paths,saved) }
      catch (shutdown) { if (!(shutdown instanceof LaneBusy)) throw shutdown }
    }
    throw error
  }
  const task=load(paths)!
  if (!active(task)) await releaseLane(paths,task)
  return describe(paths,task,false)
}

function setupLogSize(file:string) {
  try { return statSync(file).size } catch { return 0 }
}

function setupLogTail(file:string,offset:number) {
  try {
    const fd=openSync(file,'r')
    try {
      const size=fstatSync(fd).size
      const start=Math.max(offset,size-8192)
      if (size<=start) return ''
      const buffer=Buffer.alloc(size-start)
      const count=readSync(fd,buffer,0,buffer.length,start)
      return buffer.toString('utf8',0,count).slice(-2000)
    } finally { closeSync(fd) }
  } catch { return 'Setup log unavailable.' }
}

async function runTask(paths: Paths, action: Action, jobId?: string, lane?:number) {
  const saved = load(paths)
  if (saved?.lane && (!active(saved) || saved.releaseError) && action.command!=='status') await releaseLane(paths,saved)
  if (!saved && action.command !== 'start') throw new Error(`No task for issue #${paths.issue}.`)
  const task = saved ?? initial(paths.issue)
  // The first checkpoint consumes the answer atomically with its effect.
  // A surviving job after a crash only needs to resume from that checkpoint.
  if (jobId && task.jobId === jobId) {
    if (!active(task)) return describe(paths, task, false)
    action = {command:'start'}
  }
  if (jobId) task.jobId = jobId
  paths.serviceKey = task.serviceKey ??= randomUUID()
  if (action.command === 'status') {
    return describe(paths, task, active(task) && !held(paths))
  }
  if (existsSync(join(paths.state,'candidate',paths.issue))) {
    await drainLane(paths,task)
    discardPreview(paths)
    delete task.setupCommit
  }
  function reserve() {
    if (!task.lane && lane===0) throw new Reschedule()
    if (!task.lane) {
      const profile=readProfile(paths.root,task.step)
      task.serviceStopSeconds=profile.serviceStopSeconds
      claimLane(paths,task,profile.parallel,lane)
    }
  }
  if (action.command==='start') delete task.signIn
  if (task.operation?.name==='Check') {
    const {startedAt,refreshing}=task.operation
    task.elapsed.Check=(task.elapsed.Check ?? 0)+copySetupDuration(paths,startedAt)
    delete task.operation
    await removeStartCopy(paths,task,refreshing)
    save(paths,task)
  }
  if (task.phase === 'running') {
    try { checkWorktree(paths,!!task.updateBase) }
    catch (error) {
      if (task.step==='Check') await removeStartCopy(paths,task)
      throw error
    }
    await settle(paths, task, true)
  } else if (action.command !== 'start') {
    if (!dropping(action)) checkWorktree(paths,!!task.updateBase)
    answer(paths, task, action)
    if (dropping(action)) {
      const notes=await removeStartCopy(paths,task)
      delete task.startNotice
      if (notes.length) task.leftovers=notes
    }
    checkpoint(paths, task)
  } else if (task.phase==='setup_failed' && task.step==='Check') {
    delete task.setupError
    task.phase='pending'
  } else if (task.phase === 'preparing' || task.phase === 'setup_failed') {
    task.phase='preparing'
    reserve()
    await setup(paths, task)
  } else if (task.phase === 'failed' || task.phase === 'paused') {
    delete task.pause
    delete task.message
    task.phase = 'pending'
  }
  while (task.phase === 'pending' || task.phase === 'shipping' || task.phase === 'opening') {
    // Continue directly to delivery while making the lane available to other checks.
    if (task.phase!=='pending' && task.lane) {
      await releaseLane(paths,task)
      if (lane) process.send?.('lane free')
      if (lane!==undefined) lane=0
    }
    if (task.phase === 'opening') {
      handleIssue(paths,task)
      checkpoint(paths,task)
      continue
    }
    if (task.phase === 'shipping') {
      task.operation = {name:"Merge", startedAt:Date.now(), minutes:budgetMinutes.Merge}
      save(paths,task)
      deliver(paths,task)
      delete task.operation
      checkpoint(paths,task)
      continue
    }
    if (!['Agree','Merge'].includes(task.step) && task.round?.firstAttempt===task.attempts.length) {
      try { startRound(paths,task) }
      catch (error) { fail(paths,task,error) }
    }
    if (task.step==='Check') {
      if (!task.lane) delete task.setupCommit
      reserve()
    } else if (task.step!=='Merge' && (!task.lane || task.operation?.name==='Setup' || task.retrySetup)) {
      const commit=task.rulesBase ?? task.base!
      const profile=readProfile(paths.root,task.step,commit)
      task.operation={name:'Setup',startedAt:Date.now(),minutes:profile.setupMinutes}
      reserve()
      save(paths,task)
      await drainLane(paths,task)
      delete task.retrySetup
      delete task.resumeSetupError
      if (profile.setup) {
        checkWorktree(paths,!!task.updateBase)
        const log=join(paths.state,'setup.log')
        const offset=setupLogSize(log)
        try { await setupLane(paths,task,profile,commit) }
        catch (error) {
          const tail=setupLogTail(log,offset)
          task.resumeSetupError=String(error)+'\n'+tail
        }
      }
      delete task.operation
      save(paths,task)
    }
    await runStep(paths, task, reserve).catch(async error => {
      if (error instanceof SupervisorLost || error instanceof TurnBusy || error instanceof LaneBusy) throw error
      if (task.phase === 'pending') {
        if (task.step==='Check' && existsSync(paths.startCopy)) await removeStartCopy(paths,task)
        fail(paths, task, error)
      }
      throw error
    })
  }
  if (task.phase === 'cleanup') {
    await cleanup(paths,task)
    checkpoint(paths,task)
  }
  return describe(paths, task, false)
}

export function dispatch(paths: Paths, action: Action) {
  if (action.command === 'status') return advance(paths, action)
  return withLock(paths, () => advance(paths, action))
}

export async function list(root: string) {
  const state = join(root, '.pipeline/state')
  const lines = []
  if (existsSync(state)) {
    for (const id of readdirSync(state).filter(id => /^[1-9]\d*$/.test(id)).sort((a, b) => Number(a) - Number(b))) {
      const paths = taskPaths(root, id)
      if (existsSync(paths.snapshot)) lines.push(await dispatch(paths, {command: 'status'}))
    }
  }
  return lines.join('\n') || 'No tasks.'
}
