import { LaneBusy, Reschedule, releaseLane } from './lanes.ts'
import { dlopen } from 'node:ffi'
import { existsSync } from 'node:fs'
import { SignInRequired } from './sign-in.ts'
import { active, advance, loginReady } from './pipeline.ts'
import { failureFile, finishJob, job } from './jobs.ts'
import { IssueBusy, load, taskPaths, TurnBusy, withLock } from './state.ts'
import { SupervisorLost } from './process.ts'

// Die with the scheduler even during synchronous Git calls. Supervised agents
// then stop under the existing issue lock before another runner can recover.
const {functions} = dlopen(null,{prctl:{arguments:['i32','u64','u64','u64','u64'],return:'i32'}})
if (functions.prctl(1,9n,0n,0n,0n) !== 0 || process.ppid !== Number(process.argv[2])) process.exit(1)
const paths = taskPaths(process.cwd(),process.argv[3]!)
await withLock(paths,async()=>{
  const request = job(paths)
  const task = load(paths)
  if (task?.lane && (!active(task) || (!request && existsSync(failureFile(paths))))) {
    await releaseLane(paths,task)
    if (request && request.id===task.jobId) finishJob(paths,request)
    return
  }
  if (!request && (!task || (!active(task) && !loginReady(task)) || existsSync(failureFile(paths)))) return
  let failure
  try {
    await advance(paths,request?.action ?? {command:'start'},request?.id,Number(process.argv[4]))
  } catch (error) {
    if (error instanceof Reschedule) return
    if (error instanceof LaneBusy || error instanceof TurnBusy || error instanceof SupervisorLost) {
      process.exitCode = 75
      return
    }
    if (!(error instanceof SignInRequired)) failure=String(error)+'\nRetry with start '+paths.issue+'.'
  }
  if (request || failure) finishJob(paths,request,failure,task?.stopId)
}).catch(error=>{
  if (!(error instanceof IssueBusy || error instanceof LaneBusy)) throw error
  process.exitCode = 75
})
