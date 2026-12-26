import { readFileSync } from 'node:fs'
import { commands } from './claude-commands.ts'
import { driftNotice } from './drift.ts'
import { load, taskPaths } from './state.ts'

// PostToolUse hook for Build. It only reads task.json, the worker holds the lock.
// Only the agent hears it. Its helpers can neither cut the plan nor ask the owner.
const helper = JSON.parse(readFileSync(0, 'utf8')).agent_id
const paths = taskPaths(process.argv[2]!, process.argv[3]!)
const reason = helper ? '' : driftNotice(paths, load(paths)!, commands)
if (reason) process.stdout.write(JSON.stringify({decision: 'block', reason}))
