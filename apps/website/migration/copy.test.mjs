import {getPlatformProxy} from 'wrangler'
import assert from 'node:assert/strict'
import {copySnapshot} from './copy.mjs'
const mf = await getPlatformProxy({configPath:'migration/test.jsonc',persist:false})
try {
  const {SOURCE:source,TARGET:target} = mf.env
  const run=()=>copySnapshot(source,target)
  await assert.rejects(run,/invalid CRM/)
  await source.put('organizer/state-v2.json',JSON.stringify({
    schema:2,rev:42,live:{a:{photo:'/media/test'}},drafts:{b:{audio:[{src:'/media/audio/test'}]}}
  }))
  await assert.rejects(run,/Broken media/)
  await source.put('photos/test',new Uint8Array([1,2,3]),{httpMetadata:{contentType:'image/webp'}})
  await source.put('audio/test',new Uint8Array([9,0,255]),{customMetadata:{test:'true'}})
  await source.put('organizer/backups/before-reading-1.json','{}')
  await source.put('traffic/v1/2026-01-01/0','{}')
  const result = await run()
  assert.equal(result.objects,5)
  assert.deepEqual(await run(),result)
  const changing = {
    list: opts=>target.list(opts),
    async get(key) {
      if (key==='organizer/state-v2.json') await target.put('photos/test','changed')
      return target.get(key)
    }
  }
  await assert.rejects(copySnapshot(source,changing),/Destination inventory changed/)
  await target.delete('photos/test')
  assert.deepEqual(await run(),result)
  await target.put('audio/test','other')
  await assert.rejects(run,/Destination verification failed/)
  assert.equal(await (await target.get('audio/test')).text(),'other')
  console.log('Synthetic bucket transfer, media, history, traffic, resume and conflict checks passed')
} finally {await mf.dispose()}
