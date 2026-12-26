import type { Paths } from './state.ts'
import type { Step } from './steps.ts'
import { realpathSync, writeFileSync } from 'node:fs'
import { mainFiles, shellPath, checkCommands } from './main-files.ts'
import { dirname, join, matchesGlob, normalize } from 'node:path'
import type { Profile } from './project.ts'

// The reviewer's run of all tests leaves its commit and exit code for the program.
// A run with other arguments is partial, and one that was cut off never finished: neither counts.
function recordFull(command:string) {
  return `whole() { printf '%s\\n' "$@"; }
if [ "$name" = full_checks ] && [ "$(whole "$@")" = "$(whole ${command})" ]; then
  head=$(git rev-parse HEAD) || exit 126
  "$@" &
  child=$!
  trap 'kill -TERM "$child" 2>/dev/null; wait "$child"; exit 143' TERM INT HUP
  wait "$child"
  code=$?
  [ $code -gt 128 ] || echo "$head $code" >> "$PIPELINE_CHECK_RESULTS/../runs"
  exit $code
fi
`
}

export function projectRules({root,worktree,startCopy}:Paths, commit:string, profile:Profile, run:string, step:Step) {
  const files = mainFiles(root,commit,run)
  const paths = files.paths.filter(path => {
    const folders = path.split('/')
    if (folders.pop() !== 'AGENTS.md') return false
    return !folders.some((folder,i) => folder === '.pipeline' ||
      profile.skipFolders.some(pattern => matchesGlob(folders.slice(0,i+1).join('/'),pattern)))
  })
  paths.sort((a,b) => a.split('/').length-b.split('/').length)
  let bytes = 0
  const instructions = paths.map(path => {
    const content = files.read(path)
    bytes += Buffer.byteLength(content)
    return '# '+path+'\n'+content
  }).join('\n\n')
  const warning = bytes > profile.warningBytes
    ? 'Warning: AGENTS.md files total '+bytes+' bytes, exceeding '+profile.warningBytes+' bytes.\n' : ''
  const afterEdit = new Map<string,{run:string, script:string, matches:string[]}>()
  for (const {match,run} of profile.afterEdit) {
    if (!afterEdit.has(run)) afterEdit.set(run,{run,script:files.copyHook(run),matches:[]})
    afterEdit.get(run)!.matches.push(match)
  }
  const commands = checkCommands(files,profile.commands)
  // Scope the environment to each command. The agent only receives the launcher path.
  const launcher=join(files.dir,'run-lane')
  const reservation=join(dirname(run),'lane')
  const copies=worktree+(step==='Check' ? ' or '+startCopy : '')
  writeFileSync(launcher,`#!/bin/sh
if ! top=$(git rev-parse --show-toplevel 2>/dev/null) || [ "$(realpath "$top")" = ${shellPath(realpathSync(root))} ]; then
  printf '%s\n' ${shellPath('Run this command from '+copies+'.')} >&2
  exit 126
fi
read -r PIPELINE_LANE < ${shellPath(reservation)} || exit 126
export PIPELINE_LANE
export PIPELINE_CHECK_RESULTS=${shellPath(join(dirname(run),'full_checks/results'))}
mkdir -p "$PIPELINE_CHECK_RESULTS" || exit 126
# The first argument names the command in the event log.
name=$1
shift
${step==='Check' && commands.full_checks ? recordFull(commands.full_checks) : ''}exec "$@"
`,{mode:0o700,flag:'wx'})
  for (const key of ['quick_checks','full_checks','start_app']) {
    const command=commands[key]
    if (command) commands[key]=shellPath(launcher)+' '+key+' '+(key==='start_app' ? 'sh -c '+shellPath(command) : command)
  }
  function retrySetup(script:string) {
    const state=dirname(run)
    const executable=files.copyWithSiblings(script)
    return 'PIPELINE_APP_PORT_FILE='+shellPath(join(state,'app-port'))+' '+shellPath(launcher)+' setup_worktree '+
      shellPath(executable)+' >> '+shellPath(join(state,'setup.log'))+' 2>&1'
  }
  const sources = Object.fromEntries(Object.entries(profile.sources).map(([key,path])=>{
    if (typeof path!=='string') throw new Error('Expected a source file at sources.'+key)
    return [key,files.paths.includes(normalize(path)) ? files.copy(path) : path]
  }))
  // Linux limits each argument to 128 KiB on machines with 4 KiB pages.
  const instructionFile=Buffer.byteLength(instructions)>=128*1024 ? join(run,'instructions.md') : undefined
  return { files, instructionFile, retrySetup, afterEdit:[...afterEdit.values()], instructions, warning, profile:{...profile,commands,sources} }
}

export type ProjectRules = ReturnType<typeof projectRules>
