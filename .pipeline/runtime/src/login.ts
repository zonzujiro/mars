import { LoginCancelled, LoginError } from './sign-in.ts'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { adapter } from './adapters.ts'
import { githubDestination } from './github.ts'
import { projectRoot, readProfile } from './project.ts'

function checkGitHub() {
  const gh=(...args:string[])=>spawnSync('gh',args,{encoding:'utf8',timeout:30000,env:{...process.env,GH_PROMPT_DISABLED:'1'}})
  const auth=gh('auth','status','--hostname','github.com')
  if ((auth.error as NodeJS.ErrnoException)?.code==='ENOENT') return 'install the GitHub CLI (gh)'
  if (auth.status!==0) return 'run gh auth login'
  let root
  try { root=projectRoot() } catch { return }
  if (!existsSync(join(root,'.pipeline/profile.yaml'))) return
  try {
    const {name}=githubDestination(root,readProfile(root,'Agree'))
    const access=gh('api','repos/'+name,'--hostname','github.com','--jq','.permissions.push')
    if (access.status!==0) return 'cannot check push access to '+name
    if (access.stdout.trim()!=='true') return "your login can't push to "+name
  } catch { return 'check the project profile and remote' }
}

export async function login() {
  try {
    console.log('Claude: '+await adapter('claude','Agree').login())
  } catch (error) {
    const reason=error instanceof LoginError
      ? error.message : 'could not set up or save the token'
    console.error('Claude: '+reason)
    if (error instanceof LoginCancelled) {
      process.exitCode=130
      return
    }
    process.exitCode=1
  }
  const missing=checkGitHub()
  console.log('GitHub: '+(missing ?? 'signed in'))
  if (missing) process.exitCode=1
}
