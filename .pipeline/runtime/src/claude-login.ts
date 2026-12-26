import { LoginCancelled, LoginError } from './sign-in.ts'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { text } from 'node:stream/consumers'
import { once } from 'node:events'
import { chmodSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, openSync, closeSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Readable } from 'node:stream'

const prefix='sk-ant-'
const candidate=/^sk-ant-[A-Za-z0-9_-]{24,}$/

// Forward prompts immediately. Hold only a possible prefix and the current
// credential, even if the PTY delivers them one character at a time.
async function display(stream:Readable, matches:string[]) {
  let pending=''
  stream.setEncoding('utf8')
  for await (const chunk of stream) {
    pending+=chunk
    for (;;) {
      const start=pending.indexOf(prefix)
      if (start<0) {
        let keep=prefix.length-1
        while (keep && !pending.endsWith(prefix.slice(0,keep))) keep--
        process.stdout.write(pending.slice(0,pending.length-keep))
        pending=pending.slice(pending.length-keep)
        break
      }
      process.stdout.write(pending.slice(0,start))
      pending=pending.slice(start)
      const end=pending.search(/[^A-Za-z0-9_-]/)
      if (end<0) break
      matches.push(pending.slice(0,end))
      process.stdout.write('[saved]')
      pending=pending.slice(end)
    }
  }
  if (pending.startsWith(prefix)) {
    matches.push(pending)
    process.stdout.write('[saved]')
  } else process.stdout.write(pending)
}

async function paste() {
  const tty=process.stdin.isTTY
  if (tty) process.stdin.setRawMode(true)
  try {
    process.stderr.write("Paste the token (it won't be shown) ")
    let value=''
    for await (const chunk of process.stdin.iterator({destroyOnReturn:false})) {
      for (const byte of chunk) {
        if (byte===10 || byte===13) return value.trim()
        if (byte===3 || byte===4) return ''
        if (byte===127 || byte===8) value=value.slice(0,-1)
        else value+=String.fromCharCode(byte)
      }
    }
    return value.trim()
  } finally {
    process.stdin.pause()
    if (tty) process.stdin.setRawMode(false)
    process.stderr.write('\n')
  }
}

// Wait for the child to exit before removing its working directory.
async function finish(child:ChildProcess, probe=false) {
  let interrupted=false
  const cancel=()=>{
    interrupted=true
    child.kill(probe?'SIGKILL':'SIGTERM')
  }
  process.on('SIGINT',cancel)
  process.on('SIGTERM',cancel)
  try {
    const [code,signal]=await once(child,'close')
    if (interrupted) throw new LoginCancelled()
    if (probe && signal==='SIGKILL') throw new LoginError('no reply within 60 seconds')
    return code as number|null
  } finally {
    process.off('SIGINT',cancel)
    process.off('SIGTERM',cancel)
  }
}

async function setup(env:NodeJS.ProcessEnv,cwd:string) {
  const matches:string[]=[]
  const child=spawn('script',['-qec','stty cols 1000 && exec claude setup-token','/dev/null'],{
    // Keep script out of the outer terminal's SIGWINCH group during browser confirmation.
    detached:true,
    env:{...env,SHELL:'/bin/sh'},cwd,stdio:['inherit','pipe','pipe'],
  })
  try {
    const [code]=await Promise.all([finish(child),display(child.stdout,matches),display(child.stderr,matches)])
    if (code===127) throw new LoginError('Claude not found')
    if (code!==0) return
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code!=='ENOENT') throw error
    // Without a PTY Claude owns the terminal. Pipeline cannot capture its output.
    if (process.stdin.isTTY) {
      const tty=openSync('/dev/tty','w')
      try {
        const direct=spawn('claude',['setup-token'],{env,cwd,stdio:['inherit',tty,tty]})
        if (await finish(direct)!==0) return
      } finally { closeSync(tty) }
    } else {
      const direct=spawn('claude',['setup-token'],{env,cwd,stdio:['inherit','pipe','pipe']})
      const [code]=await Promise.all([finish(direct),display(direct.stdout,[]),display(direct.stderr,[])])
      if (code!==0) return
    }
    return paste()
  }
  const values=new Set(matches.filter(value=>candidate.test(value)))
  if (values.size===1) return values.values().next().value
  process.stderr.write('Run claude setup-token in another terminal and copy the token it prints.\n')
  return paste()
}

// The isolated login probe has no tools or project commands. Its diagnostic
// text can explain a rejected credential, but never controls task recovery.
function probeRejected(message:string) {
  return /\bAPI Error:\s*401\b|authentication[ _-](?:error|failed)|not logged in|please run \/login/i.test(message)
    || /OAuth session expired|Your account does not have access to Claude\. Please login again/i.test(message)
    || /(?:invalid|expired|revoked|rejected) (?:oauth |access |api )?(?:token|key)|(?:token|credentials?) (?:has |is )?(?:expired|invalid|revoked|rejected)/i.test(message)
}

async function verify(env:NodeJS.ProcessEnv,cwd:string,limited:(message:string)=>boolean) {
  const probe=spawn('claude',['-p','--max-turns','1','--tools','','--strict-mcp-config','--no-session-persistence'],{
    cwd,env,timeout:60000,killSignal:'SIGKILL',
  })
  probe.stdin.on('error',()=>{}) // A failed launch can close stdin before the prompt arrives.
  probe.stdin.end('Reply with exactly OK')
  const [code,reply,diagnostics]=await Promise.all([finish(probe,true),text(probe.stdout),text(probe.stderr)])
  const message=reply+' '+diagnostics
  if (probeRejected(message)) throw new LoginError('token rejected or signed out')
  if (limited(message)) return 'signed in (usage limit reached)'
  if (/network|ECONN|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|connection error|fetch failed/i.test(message)) {
    throw new LoginError('network error during sign-in')
  }
  if (code===null) throw new LoginError('test call interrupted')
  if (code!==0) throw new LoginError('Claude exited with code '+code)
  if (reply.replace(/[\s\p{P}]/gu,'').toLowerCase()!=='ok') throw new LoginError('unexpected reply to the test call')
  return 'signed in'
}

export async function loginClaude(file:string, environment:(dir:string)=>NodeJS.ProcessEnv,
  limited:(message:string)=>boolean) {
  const dir=dirname(file)
  mkdirSync(dir,{recursive:true,mode:0o700})
  const stat=lstatSync(dir)
  if (!stat.isDirectory() || stat.uid!==process.getuid!()) throw new LoginError('Unsafe configuration folder')
  chmodSync(dir,0o700)
  // Serialize staging and recovery across projects without a separate lock file.
  const lock=openSync(dir,'r')
  try {
    const result=spawnSync('flock',['-n','3'],{stdio:['ignore','ignore','ignore',lock]})
    if (result.status===1) throw new LoginError('login already in progress')
    if (result.status!==0) throw new LoginError('cannot lock the configuration folder')
    for (const entry of readdirSync(dir,{withFileTypes:true})) {
      if (entry.isDirectory() && /^\.login-[a-zA-Z0-9]{6}$/.test(entry.name)) {
        rmSync(join(dir,entry.name),{recursive:true,force:true})
      }
    }
    const temp=mkdtempSync(join(dir,'.login-'))
    try {
      const env=environment(join(temp,'settings'))
      const value=await setup(env,temp)
      if (!value) throw new LoginError('setup-token failed or cancelled')
      const staged=join(temp,'token')
      writeFileSync(staged,value+'\n',{flag:'wx',mode:0o600})
      env.CLAUDE_CODE_OAUTH_TOKEN=readFileSync(staged,'utf8').trim()
      const status=await verify(env,temp,limited)
      renameSync(staged,file)
      return status
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code==='ENOENT') throw new LoginError('Claude not found')
      throw error
    } finally { rmSync(temp,{recursive:true,force:true}) }
  } finally { closeSync(lock) }
}
