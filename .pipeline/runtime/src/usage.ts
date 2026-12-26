import { spawnSync } from 'node:child_process'
import { closeSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

// One account per adapter for this OS user. Readers see a complete snapshot
// while independent project writers serialize and preserve the later reset.
function file(agent:string) {
  const root = process.env.XDG_STATE_HOME || join(homedir(),'.local/state')
  return join(root,'pipeline',encodeURIComponent(agent)+'.json')
}

export function pausedUntil(agent:string):number {
  try { return JSON.parse(readFileSync(file(agent),'utf8')).until }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    return 0
  }
}

export function publishLimit(agent:string, reset:number) {
  const path = file(agent)
  mkdirSync(dirname(path),{recursive:true,mode:0o700})
  const fd = openSync(path+'.lock','a',0o600)
  try {
    if (spawnSync('flock',['3'],{stdio:['ignore','ignore','inherit',fd]}).status !== 0) {
      throw new Error('Cannot lock usage state.')
    }
    const until = Math.max(reset,pausedUntil(agent))
    writeFileSync(path+'.tmp',JSON.stringify({until}),{mode:0o600,flush:true})
    renameSync(path+'.tmp',path)
    return until
  } finally { closeSync(fd) }
}
