import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { Paths } from './state.ts'

export function commandEnv() {
  const env = { ...process.env }
  delete env.PIPELINE_LANE
  // Retain subscription auth, ordinary shell tools and the project's Git login.
  for (const key of Object.keys(env)) {
    if (key === 'CLAUDECODE' || key.startsWith('CLAUDE_') || key.startsWith('ANTHROPIC_')) delete env[key]
  }
  return env
}

export class SupervisorLost extends Error {}

export async function runChild(
  paths: Paths, command: string, args: string[],
  options: { cwd: string, env?: NodeJS.ProcessEnv, input?: string, output?: number, error?: number,
    maskVariable?: string, endFile?: string, setup?: boolean, allowFailure?: boolean },
) {
  if (paths.lock === undefined) throw new Error('Missing issue lock')
  const child = spawn(process.execPath, [
    '--disable-warning=ExperimentalWarning', join(import.meta.dirname, 'supervise.ts'),
    String(process.pid), join(paths.state,'services'), options.setup ? 'setup' : options.endFile ? 'agent' : 'git',
    options.endFile ?? '', command, ...args,
  ], {
    detached: true, cwd: options.cwd, env: {...(options.env ?? process.env), PIPELINE_TASK_KEY: paths.serviceKey, PIPELINE_MASK_VARIABLE: options.maskVariable},
    stdio: [options.input ? 'pipe' : 'ignore', options.output ?? 'inherit', options.error ?? 'inherit', paths.lock],
  })
  const done = once(child, 'close')
  child.stdin?.on('error', error => {
    if ((error as NodeJS.ErrnoException).code !== 'EPIPE') console.error(error.message)
  })
  child.stdin?.end(options.input)
  const [code, signal] = await done
  // The command's copy of the lock also allows this runner to continue.
  // Force it to exit and reacquire the lock before consuming any result.
  if (options.endFile && !existsSync(options.endFile)) {
    throw new SupervisorLost(`Supervisor exited without a report (${signal ?? code}). Retry start ${paths.issue} after the agent exits.`)
  }
  if (code !== 0 && !options.allowFailure) throw new Error(`${command} exited with ${signal ?? code}.`)
  return code as number
}
