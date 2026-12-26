import { appendFileSync, statSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { extname, matchesGlob, relative, resolve } from 'node:path'
import type { ProjectRules } from './rules.ts'

export type EditPlan = {worktree:string, log:string, hooks:ProjectRules['afterEdit']}
export const hookSeconds = 30

async function runHook({worktree:cwd,log}:EditPlan, script:string, paths:string[]) {
  const interpreters:Record<string,string> = {
    '.py':'/usr/bin/python3', '.js':process.execPath, '.mjs':process.execPath, '.cjs':process.execPath,
    '.ts':process.execPath, '.sh':'/bin/sh', '.bash':'/bin/bash',
  }
  const interpreter = statSync(script).mode & 0o111 ? undefined : interpreters[extname(script)]
  const env = {...process.env}
  delete env.CLAUDE_CODE_OAUTH_TOKEN
  delete env.PYTHONPATH
  delete env.NODE_PATH
  delete env.NODE_OPTIONS
  const child = spawn(interpreter ?? script,interpreter ? [script,...paths] : paths,{
    cwd, env, detached:true, stdio:['ignore','pipe','pipe'],
  })
  let diagnostic = ''
  child.stderr.on('data',chunk=>{
    appendFileSync(log,chunk)
    diagnostic = (diagnostic + chunk.toString()).slice(-1000)
  })
  const output:Buffer[] = []
  child.stdout.on('data',chunk=>output.push(chunk))
  let expired = false
  const timer = setTimeout(()=>{
    expired = true
    // A script can have a child holding stdout open. Stop the whole group.
    if (child.pid) {
      try { process.kill(-child.pid,'SIGKILL') } catch { /* already exited */ }
    }
  },hookSeconds*1000)
  try {
    const status = await new Promise<number|null>((done,fail)=>{
      child.once('error',fail)
      child.once('close',done)
    })
    if (expired) throw new Error('timed out after '+hookSeconds+' seconds')
    if (status===0) return ''
    const message = Buffer.concat(output).toString().trim()
    if (status===1 && message) return message
    throw new Error(status===null ? 'terminated by signal' : 'exit '+status)
  } catch (error) {
    throw new Error((error instanceof Error ? error.message : String(error)) + (diagnostic ? '\n'+diagnostic : ''))
  } finally {
    clearTimeout(timer)
  }
}

export async function afterEdit(plan:EditPlan, edited:string[]) {
  const paths = new Set<string>()
  for (const path of edited) {
    const name = relative(plan.worktree,resolve(plan.worktree,path))
    if (name && name!=='..' && !name.startsWith('../')) paths.add(name)
  }
  const feedback:string[] = []
  for (const {run,script,matches} of plan.hooks) {
    const selected = [...paths].filter(path=>matches.some(pattern=>matchesGlob(path,pattern)))
    if (!selected.length) continue
    try {
      const message = await runHook(plan,script,selected)
      if (message) feedback.push('Address feedback from '+run+':\n'+message)
    } catch (error) {
      feedback.push('Hook failed: '+run+': '+(error instanceof Error ? error.message : String(error)))
    }
  }
  return feedback.join('\n\n')
}
