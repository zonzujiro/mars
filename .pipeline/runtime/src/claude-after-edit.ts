import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEdit, type EditPlan } from './after-edit.ts'

// Only look at structured edit inputs. Tool output and replacement text
// can contain arbitrary project data, including things that look like paths.
const plan:EditPlan = JSON.parse(readFileSync(process.argv[2]!,'utf8'))
const payload = JSON.parse(readFileSync(0,'utf8'))
const input = payload.tool_input
const edits = [input]
if (payload.tool_name==='MultiEdit' && Array.isArray(input?.edits)) edits.push(...input.edits)
const paths:string[] = []
for (const edit of edits) {
  const file = edit?.file_path ?? edit?.notebook_path
  if (typeof file==='string' && file) paths.push(resolve(payload.cwd ?? plan.worktree,file))
}
const reason = await afterEdit(plan,paths)
if (reason) process.stdout.write(JSON.stringify({decision:'block',reason}))
