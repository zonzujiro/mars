import { decode, maxBytes, signatureBytes, headerOffset, magic } from './packages/contracts/package.ts'
import fs from 'node:fs'
import path from 'node:path'
import { generateKeyPairSync, sign, createPublicKey } from 'node:crypto'
const key = '.local/pilot-pack.pem'
if (process.argv[2] === '--init') {
  if (fs.existsSync('pack-key.json')) throw Error('Pilot already configured')
  fs.mkdirSync('.local', { recursive: true })
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  fs.writeFileSync(key, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600, flag: 'wx' })
  fs.writeFileSync('pack-key.json', JSON.stringify(publicKey.export({ format: 'jwk' })) + '\n')
} else {
  const dir = process.argv[2]
  const info = JSON.parse(fs.readFileSync(path.join(dir, 'game.json'), 'utf8'))
  if (info.edition === 2 && !info.field) throw Error('Edition 2 requires field configuration')
  const map = fs.readFileSync(path.join(dir, 'map.png'))
  const audio = fs.readFileSync(path.join(dir, 'archive.mp3'))
  const header = Buffer.from(JSON.stringify({ ...info, mapBytes: map.length }))
  const size = Buffer.alloc(4)
  size.writeUInt32BE(header.length)
  if (headerOffset + header.length + map.length + audio.length > maxBytes)
    throw Error('Pilot package exceeds 64 MiB')
  const body = Buffer.concat([Buffer.from(magic), size, header, map, audio])
  const envelope = new Uint8Array(signatureBytes + body.length)
  envelope.set(body, signatureBytes)
  decode(envelope.buffer)
  const pem = fs.readFileSync(key)
  if (createPublicKey(pem).export({ format: 'jwk' }).x !== JSON.parse(fs.readFileSync('pack-key.json')).x)
    throw Error('Pilot signing key mismatch')
  const signature = sign('sha256', body, { key: pem, dsaEncoding: 'ieee-p1363' })
  fs.writeFileSync(process.argv[3], Buffer.concat([signature, body]))
}
