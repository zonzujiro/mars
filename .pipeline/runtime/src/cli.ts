#!/usr/bin/env node
import { clearLeftovers } from "./cleanup.ts"
import { setTimeout as delay } from "node:timers/promises"
import { join } from "node:path"
import { readOptional, stateDir } from "./jobs.ts"
import { wait } from './wait.ts'
import { parse, issueNumber } from './command.ts'
import { ALREADY, enqueue, ensureWorker, report } from './jobs.ts'
import { projectRoot } from './project.ts'
import { taskPaths } from './state.ts'
import { causes, pastRuns } from './drift.ts'

async function currentSite(root:string) {
  const dir=stateDir(root)
  for (let i=0; ; i++) {
    const site=JSON.parse(readOptional(join(dir,'website.json')) || '{}')
    if (site.pid===Number(readOptional(join(dir,'worker.pid')))) return site
    if (i>=200) throw new Error('Website did not start. Check worker.log.')
    await delay(25)
  }
}

async function status(root:string,issue?:string) {
  const site=await currentSite(root)
  if (site.error) console.log(site.error)
  console.log(report(root,issue))
}

try {
  const args = process.argv.slice(2)
  if (args.length===1 && args[0]==='login') {
    const {login}=await import('./login.ts')
    await login()
  } else await projectCommand(args)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}

async function projectCommand(args:string[]) {
  if (args.length===1 && args[0]==='website') {
    const root = projectRoot()
    ensureWorker(root)
    const site=await currentSite(root)
    if (site.error) throw new Error(site.error)
    console.log(site.url)
  } else if (args[0]==='detours' && args.length<=2 && [undefined,'log'].includes(args[1])) {
    const entries=pastRuns(projectRoot())
    console.log(args[1] ? entries.map(entry=>JSON.stringify(entry)).join('\n') : causes(entries))
  } else if (args[0] === 'wait') console.log(await wait(args.slice(1)))
  else if (args.length === 1 && args[0] === 'restart') {
    ensureWorker(projectRoot(),true)
    console.log('Worker restarted.')
  } else if (args[0]==='clear-leftovers' && args.length===2) {
    const issue=issueNumber(args[1])
    const root=projectRoot()
    ensureWorker(root)
    await clearLeftovers(taskPaths(root,issue),true)
    console.log('#'+issue+' cleanup acknowledged.')
  } else if (args.length === 1 && args[0] === 'status') {
    const root=projectRoot()
    ensureWorker(root)
    await status(root)
  } else {
    const [issue,action] = parse(args)
    const root=projectRoot()
    ensureWorker(root)
    if (action.command === 'status') await status(root,issue)
    else {
      const notes=await enqueue(taskPaths(root,issue),action)
      if (notes===ALREADY) console.log('#'+issue+' is already queued or running. Nothing new was queued.')
      else {
        for (const note of notes ?? []) console.log(note)
        console.log('#'+issue+' queued.')
      }
    }
  }
}
