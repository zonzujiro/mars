import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, normalize } from 'node:path'
import { git } from './project.ts'

// Read the committed bytes, including the executable bit, without checkout
// filters, local replace refs, or following any link through the filesystem.
export function commitTree(root:string, commit:string) {
  const modes = new Map<string,string>()
  for (const entry of git(root,'--no-replace-objects','ls-tree','-rz',commit).split('\0')) {
    if (entry) modes.set(entry.slice(entry.indexOf('\t')+1),entry.slice(0,6))
  }
  function blob(path:string) {
    return execFileSync('git',['--no-replace-objects','show',commit+':'+path],
      {cwd:root,maxBuffer:64*1024*1024,stdio:['ignore','pipe','pipe']})
  }
  function linkTarget(path:string) {
    const link = blob(path).toString()
    const file = join(dirname(path),link)
    if (!isAbsolute(link) && file!=='..' && !file.startsWith('../')) return file
  }
  function target(path:string) {
    const file = modes.get(path)==='120000' ? linkTarget(path) : path
    if (!file) throw new Error(path+' links outside the repository.')
    if (modes.get(file)==='120000') throw new Error(path+' points to another symbolic link: '+file)
    if (!modes.get(file)?.startsWith('100')) throw new Error('Missing regular file on main: '+path+' ('+file+')')
    return file
  }
  return {modes,blob,target,linkTarget}
}

export function mainFiles(root:string, commit:string, run:string) {
  const {modes,blob,target,linkTarget} = commitTree(root,commit)
  mkdirSync(run,{recursive:true})
  const dir = mkdtempSync(join(run,'main-'))
  const copied = new Set<string>()
  function copy(name:string, folder=dir) {
    const path = normalize(name)
    const file = target(path)
    const destination = join(folder,path)
    if (!copied.has(destination)) {
      mkdirSync(dirname(destination),{recursive:true})
      writeFileSync(destination,blob(file),{flag:'wx',mode:modes.get(file)==='100755'?0o700:0o600})
      copied.add(destination)
    }
    return destination
  }
  function copyHook(script:string) {
    if (!modes.has(script)) throw new Error('hooks.after_edit.run must be a tracked file on main: '+script)
    const folder = mkdtempSync(join(run,'hook-'))
    return copyWithSiblings(script,folder)
  }
  function copyWithSiblings(name:string,folder=dir) {
    const script=normalize(name)
    const entry = copy(script,folder)
    for (const [path,mode] of modes) {
      if (!hookSibling(script,path)) continue
      const linked = mode==='120000' ? linkTarget(path) : undefined
      if (mode.startsWith('100') || (linked && modes.get(linked)?.startsWith('100'))) copy(path,folder)
    }
    return entry
  }
  return {dir, copyHook, copyWithSiblings, paths:[...modes.keys()], read:(path:string)=>blob(target(path)).toString(), copy}
}

// Include packages beside the hook. A root script gets root siblings only.
export function hookSibling(script:string, path:string) {
  const parent = dirname(script)
  return parent==='.' ? dirname(path)==='.' : path.startsWith(parent+'/')
}

export type MainFiles = ReturnType<typeof mainFiles>

export function shellPath(path:string) {
  return "'"+path.replaceAll("'","'\\''")+"'"
}

export function checkScript(key:string, command:string) {
  const words = command.trim().split(/[ \t]+/)
  const interpreter = ['sh','bash','node','python3'].includes(words[0]!) ? words.shift() : undefined
  const script = words.shift()
  if (!script || !/^[\w.][\w./+-]*$/.test(script) || script.split('/').includes('..') ||
      words.some(arg=>!/^[\w./+=:@%,-]+$/.test(arg))) {
    throw new Error(key+' expects one tracked script, optionally after sh, bash, node or python3, with plain arguments.')
  }
  return {interpreter,path:normalize(script),args:words}
}

export function checkCommands(files:MainFiles, commands:Record<string,string>) {
  const result = {...commands}
  for (const key of ['quick_checks','full_checks']) {
    const command = commands[key]
    if (!command) continue
    const {interpreter,path,args} = checkScript(key,command)
    if (!files.paths.includes(path)) throw new Error(key+' requires a tracked script on main: '+path)
    if (path.startsWith('.pipeline/')) {
      for (const sibling of files.paths) if (sibling.startsWith('.pipeline/scripts/')) files.copy(sibling)
    }
    result[key] = [interpreter,shellPath(files.copyWithSiblings(path)),...args].filter(Boolean).join(' ')
  }
  return result
}
