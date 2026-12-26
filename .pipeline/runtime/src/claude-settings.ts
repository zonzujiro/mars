import { join, resolve } from 'node:path'
import { writeFileSync } from 'node:fs'
import { hookSeconds, type EditPlan } from './after-edit.ts'
import { shellPath } from './main-files.ts'
import type { MainFiles } from './main-files.ts'
import type { Paths } from './state.ts'

// Project settings belong to the owner's interactive sessions. Construct a
// new object so an unknown key can never turn into a launcher or plugin.
export function mainSettings(worktree:string, files:MainFiles) {
  const path = '.claude/settings.json'
  const dropped = files.paths.filter(file=>file!==path && /^\.claude\/settings[^/]*\.json$/.test(file))
  const permissions:Record<string,string[]> = {}
  if (files.paths.includes(path)) {
    const text = files.read(path).trim()
    let settings
    try { settings = JSON.parse(text || '{}') }
    catch { throw new Error('Invalid JSON in '+path+' on main.') }
    if (!settings || typeof settings!=='object' || Array.isArray(settings))
      throw new Error('Expected an object in '+path)
    dropped.push(...Object.keys(settings).filter(key=>key!=='permissions'))
    const rules = settings.permissions ?? {}
    if (typeof rules!=='object' || Array.isArray(rules)) throw new Error('Expected permissions object in '+path)
    for (const [key,values] of Object.entries(rules)) {
      if (!['allow','ask','deny','additionalDirectories'].includes(key)) {
        dropped.push('permissions.'+key)
        continue
      }
      if (!Array.isArray(values) || values.some(value=>typeof value!=='string'))
        throw new Error('Expected a list of strings for permissions.'+key+' in '+path)
      // Single-slash file rules otherwise resolve against Claude's temporary
      // settings file. Double-slash absolute paths already have the right root.
      permissions[key] = key==='additionalDirectories'
        ? values.map(dir=>dir.startsWith('~/') ? dir : resolve(worktree,dir))
        : values.map(rule=>rule.replace(/^(Read|Edit|Write|Glob|Grep|NotebookEdit)\(\/(?!\/)/,(_:string,tool:string)=>tool+'(/'+worktree+'/'))
    }
  }
  const warning = dropped.length ? 'Dropped Claude settings from main: '+JSON.stringify(dropped)+'\n' : ''
  return {permissions,warning}
}

export function claudeHooks(plan:EditPlan, dir:string, drift?:Paths) {
  const groups = []
  if (plan.hooks.length) {
    const file = join(dir,'after-edit.json')
    writeFileSync(file,JSON.stringify(plan),{flag:'wx',mode:0o600})
    const command = [process.execPath,join(import.meta.dirname,'claude-after-edit.ts'),file].map(shellPath).join(' ')
    groups.push({
      matcher:'^(Edit|Write|MultiEdit|NotebookEdit)$',
      hooks:[{type:'command',command,timeout:hookSeconds*plan.hooks.length+10}],
    })
  }
  if (drift) {
    const command = [process.execPath,join(import.meta.dirname,'claude-drift.ts'),drift.root,drift.issue].map(shellPath).join(' ')
    groups.push({matcher:'.*',hooks:[{type:'command',command,timeout:hookSeconds}]})
  }
  if (groups.length) return {PostToolUse:groups}
}
