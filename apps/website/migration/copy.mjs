// Offline maintenance only. Never import into the public Worker.
// Source and target implement the Workers R2 bucket API. Use a fresh destination.
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

async function inventory(bucket) {
  const rows = new Map()
  let cursor
  do {
    const result = await bucket.list({cursor, limit: 500})
    for (const {key,etag,size} of result.objects) {
      if (rows.has(key)) throw Error('Inventory changed during pagination')
      rows.set(key,{etag,size})
    }
    cursor = result.truncated ? result.cursor : undefined
  } while (cursor)
  return rows
}

async function read(bucket,key) {
  const object = await bucket.get(key)
  if (!object) throw Error('Missing object')
  const hash = createHash('sha256')
  let size = 0
  for await (const chunk of object.body) { hash.update(chunk); size += chunk.length }
  return {etag:object.etag, data:{size, hash:hash.digest('hex'), httpMetadata:object.httpMetadata,
    customMetadata:object.customMetadata}}
}

export async function copySnapshot(source, destination) {
  const initial = await inventory(source)
  const stateKey = 'organizer/state-v2.json'
  const state = await (await source.get(stateKey))?.json()
  if (state?.schema !== 2 || !Number.isSafeInteger(state.rev) || !state.live || !state.drafts)
    throw Error('Missing or invalid CRM state')
  for (const collection of [state.live,state.drafts]) {
    for (const row of Object.values(collection)) {
      for (const path of [row.photo,...(row.audio || []).map(a=>a.src)].filter(Boolean)) {
        const key = path.startsWith('/media/audio/') ? path.slice(7) : 'photos/'+path.slice(7)
        if (!initial.has(key)) throw Error('Broken media reference in CRM')
      }
    }
  }
  const existing = await inventory(destination)
  for (const key of existing.keys()) if (!initial.has(key)) throw Error('Unexpected destination data')
  let bytes = 0
  const verified = new Map()
  // State becomes available only after referenced objects are present.
  for (const key of [...initial.keys()].filter(k=>k!==stateKey).concat(stateKey)) {
    const {data:expected} = await read(source,key)
    if (!existing.has(key)) {
      const src = await source.get(key)
      if (src?.etag !== initial.get(key).etag) throw Error('Source changed')
      const result = await destination.put(key,src.body,{
        onlyIf:{etagDoesNotMatch:'*'}, httpMetadata:src.httpMetadata, customMetadata:src.customMetadata
      })
      if (!result) throw Error('Concurrent destination write')
    }
    const actual = await read(destination,key)
    assert.deepEqual(actual.data,expected,'Destination verification failed')
    verified.set(key,{etag:actual.etag,size:actual.data.size})
    bytes += expected.size
  }
  assert.deepEqual(await inventory(source),initial,'Source changed during copy')
  assert.deepEqual(await inventory(destination),verified,'Destination inventory changed')
  return {revision:state.rev,objects:initial.size,bytes}
}
