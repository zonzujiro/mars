import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { repository } from './github.ts'
import { git, verifyCommit } from './project.ts'
import { held, load, taskPaths, type Paths, type Task } from './state.ts'

function neighbor(paths:Paths) {
  try { return load(paths) }
  catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
}

const copyPath=(paths:Paths)=>join(paths.state,'candidate',paths.issue)

// Only this issue's runner creates this disposable detached copy, under its issue lock.
export function discardPreview(paths:Paths) {
  const copy=copyPath(paths)
  if (existsSync(copy)) git(paths.root,'worktree','remove','--force',copy)
}

// Only stack on an earlier approved check. Its head may itself contain earlier fixes.
// Never run a predecessor's proposed pipeline scripts as trusted main scripts.
export function predecessor(paths:Paths,task:Task,base:string) {
  const approval=task.approval
  if (!approval || !task.jobId) return
  const candidates=[]
  for (const id of readdirSync(join(paths.state,'..'))) {
    if (!/^[1-9]\d*$/.test(id) || id===task.issue) continue
    const other=taskPaths(paths.root,id)
    const prior=neighbor(other)
    const head=prior?.operation?.checking
    if (!head || !prior.approval || prior.rulesBase!==base || prior.phase!=='pending' ||
        prior.destination!==task.destination || prior.ready?.warning || !prior.lane ||
        existsSync(join(other.state,'command-error'))) continue
    const at=prior.approval.at
    if (at<approval.at || at===approval.at && Number(id)<Number(task.issue))
      candidates.push({other,head,at})
  }
  const first=candidates.sort((a,b)=>b.at-a.at || Number(b.other.issue)-Number(a.other.issue))[0]
  if (first && held(first.other) && !git(paths.root,'diff','--name-only',base,first.head,'--','.pipeline')) return first
}

export function preview(paths:Paths,original:string,prior:NonNullable<ReturnType<typeof predecessor>>) {
  const worktree=copyPath(paths)
  git(paths.root,'worktree','add','--detach',worktree,original)
  try {
    git(worktree,'merge','--no-edit','--no-ff',prior.head)
    return {...paths,worktree}
  } catch (error) {
    const conflict=git(worktree,'ls-files','-u')
    discardPreview(paths)
    if (!conflict) throw error
  }
}

// The GitHub merge SHA cannot be predicted. Require its exact second parent
// and tree before fast-forwarding the real task branch to the tested commit.
export async function adopt(paths:Paths,task:Task,original:string,head:string,prior:NonNullable<ReturnType<typeof predecessor>>) {
  let idle=0
  for (;;) {
    const other=neighbor(prior.other)
    if (other?.pull?.landed) {
      const base=repository(paths,task).fetchMain()
      if (base!==other.pull.landed || git(paths.root,'merge-base',base,head)!==prior.head ||
          git(paths.root,'rev-parse',base+'^2')!==prior.head ||
          git(paths.root,'rev-parse',base+'^{tree}')!==git(paths.root,'rev-parse',prior.head+'^{tree}')) return false
      verifyCommit(paths,original)
      git(paths.worktree,'merge','--ff-only',head)
      task.rulesBase=base
      return true
    }
    if (!other?.approval || existsSync(join(prior.other.state,'command-error')) ||
        !(other.phase==='pending' && other.operation?.checking===prior.head ||
          other.phase==='shipping' && other.ready?.head===prior.head)) return false
    // Between worker processes the issue lock can briefly be free. An abandoned
    // snapshot is no reason to wait indefinitely. Fall back to normal verification.
    idle=held(prior.other) ? 0 : idle+1
    if (idle>=10) return false
    await delay(150)
  }
}
