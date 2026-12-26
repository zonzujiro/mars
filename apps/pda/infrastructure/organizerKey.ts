import { object, record as readRecord, parse } from '../../../packages/contracts/input.ts'
import { decode, encode, seal, verify, type Signer } from '../../../packages/game-domain/operations.ts'

export function organizerSlot(event: string, authority: string) {
  return 'mars.organizer.v1.' + encodeURIComponent(event) + '.' + authority
}

// Both entry paths must prove possession of the installed event's signing key.
export async function checkOrganizer(event: string, authority: string, pair: unknown) {
  if (!object(pair) || !authority || pair['publicKey'] !== authority || typeof pair['secret'] !== 'string')
    throw Error()
  const op = crypto.randomUUID()
  const proof = await seal({ kind: 'CHECK', event, op, from: 'organizer', issuer: authority }, pair['secret'])
  if ((await verify(proof, event))?.op !== op) throw Error()
  return { publicKey: authority, secret: pair['secret'] }
}

const utf8 = new TextEncoder()
async function derive(password: string, salt: Uint8Array<ArrayBuffer>) {
  if (!password || salt.length !== 16) throw Error()
  const source = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    source,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

export async function protectOrganizer(event: string, signer: Signer, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const additionalData = utf8.encode(organizerSlot(event, signer.publicKey))
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData },
    await derive(password, salt),
    decode(signer.secret)
  )
  return JSON.stringify({ salt: encode(salt.buffer), iv: encode(iv.buffer), data: encode(encrypted) })
}

export async function unlockOrganizer(event: string, authority: string, saved: string, password: string) {
  const { iv: nonce, salt, data } = readRecord(parse(saved))
  if (typeof nonce !== 'string' || typeof salt !== 'string' || typeof data !== 'string') throw Error()
  const additionalData = utf8.encode(organizerSlot(event, authority))
  const iv = decode(nonce)
  if (iv.length !== 12) throw Error()
  const secret = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData },
    await derive(password, decode(salt)),
    decode(data)
  )
  return checkOrganizer(event, authority, { publicKey: authority, secret: encode(secret) })
}
