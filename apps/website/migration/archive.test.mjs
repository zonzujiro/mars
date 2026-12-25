import assert from 'node:assert/strict'
import {constants, createCipheriv, generateKeyPairSync, publicEncrypt, randomBytes} from 'node:crypto'
import {openArchive} from './archive.mjs'

// Synthetic, disposable keys and records only.
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:3072})
const key=randomBytes(32)
const wrapped=publicEncrypt({key:publicKey,oaepHash:'sha256',padding:constants.RSA_PKCS1_OAEP_PADDING},key)
function frame(value,index) {
  const iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',key,iv)
  cipher.setAAD(Buffer.from(String(index)))
  const payload=Buffer.concat([cipher.update(value),cipher.final(),cipher.getAuthTag()])
  const length=Buffer.alloc(4)
  length.writeUInt32BE(payload.length)
  return Buffer.concat([length,iv,payload])
}
const record=Buffer.from('{"schema":2,"rev":1,"live":{},"drafts":{}}')
const item={key:'organizer/state-v2.json',size:record.length,etag:'example'}
const pack=items=>Buffer.concat([wrapped,frame(JSON.stringify(items),0),...items.map((_,i)=>frame(record,i+1))])
const valid=pack([item])
const source=openArchive(valid,privateKey)
assert.equal((await source.list()).objects.length,1)
assert.deepEqual(await (await source.get(item.key)).json(),JSON.parse(record))
const damaged=Buffer.from(valid)
damaged[damaged.length-1]^=1
for (const invalid of [damaged,valid.subarray(0,-1),Buffer.concat([valid,Buffer.alloc(1)]),
  pack([item,item]),pack([{...item,size:0}]),pack([{...item,key:'unrelated/file'}])]) {
  assert.throws(()=>openArchive(invalid,privateKey))
}
console.log('Encrypted archive reader and incomplete snapshot rejection passed')
