import type { ProjectRules } from './rules.ts'
import { claude } from './claude.ts'
import type { Attempt, Commands, Paths } from './state.ts'
import type { Step } from './steps.ts'

export type Inspection = { reset?: number, result?: {data:unknown} }

export interface Adapter {
  login(): Promise<string>
  loginVersion(requirePrivate?:boolean): string
  checkLogin(): void
  activity(paths: Paths, attempt: Attempt): { text:string, seconds:number } | undefined
  commands(paths: Paths, attempt: Attempt): Commands
  run(paths: Paths, attempt: Attempt, prompt: string, rules: ProjectRules, schema: object): Promise<void>
  inspect(paths: Paths, attempt: Attempt): Promise<Inspection>
}

const adapters: Record<string, Adapter> = { claude }

export function adapter(name: string, step: Step) {
  if (!Object.hasOwn(adapters, name)) throw new Error(`Unsupported ${step} agent: ${name}`)
  return adapters[name]!
}
