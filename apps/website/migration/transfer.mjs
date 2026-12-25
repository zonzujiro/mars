import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {buffer} from 'node:stream/consumers'
import {getPlatformProxy} from 'wrangler'
import {copySnapshot} from './copy.mjs'
import {openArchive} from './archive.mjs'

const [mode,target,archive,keyFile,baseFile,...extra] = process.argv.slice(2)
if (!['verify','restore'].includes(mode) || !['CANDIDATE','RECOVERY'].includes(target) ||
    !keyFile || extra.length || (mode==='verify' && baseFile) || (target==='RECOVERY' && baseFile))
  throw Error('Expected verify|restore CANDIDATE|RECOVERY archive keyfile [common-baseline]')

const configPath = fileURLToPath(new URL('./remote.jsonc',import.meta.url))
const config = JSON.parse(readFileSync(configPath,'utf8'))
const expected = target === 'CANDIDATE' ? 'mars-web-crm' : 'mars-web-crm-recovery'
const bindings = config.r2_buckets.filter(entry=>entry.binding===target)
if (bindings.length!==1 || bindings[0].bucket_name!==expected || bindings[0].remote!==true ||
    !config.account_id || (process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_ACCOUNT_ID!==config.account_id))
  throw Error('Cloudflare account or bucket mismatch')
process.env.CLOUDFLARE_ACCOUNT_ID=config.account_id
const key = readFileSync(keyFile)
const source = openArchive(readFileSync(archive),key)
const baseline = baseFile ? openArchive(readFileSync(baseFile),key) : undefined
const session = await getPlatformProxy({configPath,persist:false,remoteBindings:true})
try {
  const bucket = session.env[target]
  const destination = {
    list:opts=>bucket.list(opts),
    get:k=>bucket.get(k),
    async put(k,stream,opts) {
      if (mode!=='restore') throw Error('Missing destination object')
      return bucket.put(k,new Uint8Array(await buffer(stream)),opts)
    }
  }
  const result = await copySnapshot(source,destination,{baseline})
  console.log(target,'verified',result)
} finally {
  await session.dispose()
}
