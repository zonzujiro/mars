import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,cpSync,rmSync,chmodSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {impact,prohibited} from './policy.mjs'
for(const [file,jobs] of [
  ['ui/Field.tsx',['pda']],['apps/website/test.mjs',['worker']],['docs/guide.md',[]],
  ['apps/website/public/assets/free-1.webp',['worker']],
  ...['free','ghost','chemist','bandit'].map(team=>['apps/website/public/assets/'+team+'-2.webp',['pda','worker']]),
  ...['contracts/example.ts','unexpected/new','package-lock.json','.github/workflows/verify.yml','server/events.mjs'].map(f=>[f,['pda','worker']])
]) test(file,()=>assert.deepEqual(impact([file]).jobs,['guard',...jobs]))
test('rename includes old application and new one',()=>{
  assert.deepEqual(impact(['ui/old','apps/website/new']).jobs,['guard','pda','worker'])
  assert.deepEqual(impact(['tests/removed.test.mjs']).review,['tests/removed.test.mjs'])
})
test('private material and legitimate public key',()=>{
  for(const f of ['apps/website/.dev.vars','crm-export.json','registrations.tsv','unlock-keys.txt','db.dump','event.mars','x/players.csv','x/data.sqlite','file.jks','.local/export','x/.env.local','unlock-keys.json'])
    assert.ok(prohibited(f,''),f)
  assert.ok(prohibited('note.txt','-----BEGIN '+'PRIVATE KEY-----'))
  assert.ok(prohibited('x',JSON.stringify({kty:'EC',d:'sample'})))
  assert.equal(prohibited('pack-key.json',readFileSync('pack-key.json','utf8')),false)
})
test('real clone, index, hook installation, history and disposable remote',t=>{
  const root=mkdtempSync(join(tmpdir(),'mars-hooks-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const cwd=join(root,'work')
  const env={...process.env}
  for(const k of Object.keys(env))if(k.startsWith('GIT_'))delete env[k]
  const exec=(...args)=>execFileSync('git',args,{cwd,env,stdio:'pipe'})
  execFileSync('git',['init','-q','-b','master',cwd],{env})
  execFileSync('git',['init','-q','--bare',join(root,'remote')],{env})
  exec('config','user.name','Fixture')
  exec('config','user.email','test@example.invalid')
  exec('config','commit.gpgsign','false')
  exec('remote','add','origin',join(root,'remote'))
  for(const f of ['.githooks','.gitignore','tools/contribution','package.json'])cpSync(f,join(cwd,f),{recursive:true})
  for(const h of ['pre-commit','pre-push'])chmodSync(join(cwd,'.githooks',h),0o755)
  exec('add','.')
  exec('commit','-qm','base')
  exec('push','origin','master')
  exec('config','core.hooksPath','.githooks')
  assert.throws(()=>exec('commit','--allow-empty','-m','mistake'),/feature branch/)
  exec('switch','-c','change')
  const attachment='.codex-attachments/example.png'
  cpSync('package.json',join(cwd,attachment))
  assert.equal(exec('ls-files','--others','--exclude-standard').length,0)
  exec('add','-f',attachment)
  assert.throws(()=>exec('commit','-m','private attachment'),/blocked/)
  exec('restore','--staged',attachment)
  const file=join(cwd,'example')
  writeFileSync(file,'-----BEGIN '+'PRIVATE KEY-----')
  exec('add','example')
  writeFileSync(file,'safe')
  assert.throws(()=>exec('commit','-m','index'),/blocked/)
  exec('add','example')
  exec('commit','-qm','safe')
  assert.throws(()=>exec('push','origin','HEAD:master'),/feature branch/)
  exec('push','origin','change')
  exec('tag','-a','safe-tag','-m','fixture')
  exec('push','origin','refs/tags/safe-tag')
  assert.throws(()=>exec('push','--force','origin','master:change'))
  writeFileSync(file,'-----BEGIN '+'PRIVATE KEY-----')
  exec('commit','--no-verify','-am','mistake')
  writeFileSync(file,'removed')
  exec('commit','-am','cleanup')
  assert.throws(()=>exec('push','origin','change'),/blocked/)
  exec('tag','-a','unsafe-tag','-m','fixture')
  assert.throws(()=>exec('push','origin','refs/tags/unsafe-tag'),/blocked/)
})
test('Pipeline configuration gets shared review and local runtime stays private',()=>{
  for(const path of ['.pipeline/profile.yaml','.pipeline/run','.pipeline/scripts/setup.sh']){
    assert.deepEqual(impact([path]).review,[path])
    assert.deepEqual(impact([path]).jobs,['guard','pda','worker'])
    assert.equal(prohibited(path,''),false)
  }
  for(const dir of ['tasks','worktrees','state','engine'])
    assert.ok(prohibited('.pipeline/'+dir+'/record.md',''))
})
test('one-clone Pipeline launcher and pinned check entry points',()=>{
  const engine='.pipeline/runtime/'
  const pkg=JSON.parse(readFileSync(engine+'package.json','utf8'))
  assert.equal(readFileSync(engine+'.node-version','utf8').trim(),pkg.engines.node)
  assert.match(pkg.packageManager,/^pnpm@\d+\.\d+\.\d+$/)
  for(const file of ['src/cli.ts','src/worker.ts','web/index.html','pnpm-lock.yaml','briefs/agree.md'])
    assert.ok(readFileSync(engine+file).length)
  const profile=readFileSync('.pipeline/profile.yaml','utf8')
  for(const [key,mode] of [['quick_checks','affected'],['full_checks','all']])
    assert.ok(profile.includes(key+': bash .pipeline/scripts/check.sh check:'+mode))
  if(process.platform==='linux'){
    for(const file of ['.pipeline/run','.pipeline/scripts/setup.sh','.pipeline/scripts/check.sh'])
      execFileSync('bash',['-n',file])
    assert.throws(()=>execFileSync('bash',['.pipeline/scripts/check.sh','deploy']))
  }
})
