import { decode, invalid, minBytes, maxBytes, signatureBytes, type Info } from '../contracts/package'
import publicKey from '../pack-key.json'
export type Package = ReturnType<typeof decode> & { bytes: ArrayBuffer }
export type Game = Info & { map: string; audio: string }
export function media({ bytes, info, mapStart, audioStart }: Package): Game {
  const file = new Blob([bytes])
  return {
    ...info,
    map: URL.createObjectURL(file.slice(mapStart, audioStart, 'image/png')),
    audio: URL.createObjectURL(file.slice(audioStart, undefined, 'audio/mpeg'))
  }
}
export function releaseMedia(game: Game) {
  URL.revokeObjectURL(game.map)
  URL.revokeObjectURL(game.audio)
}
async function verify(bytes: ArrayBuffer): Promise<Package> {
  const fail = () => {
    throw Error(invalid)
  }
  if (bytes.byteLength < minBytes || bytes.byteLength > maxBytes) fail()
  const key = await crypto.subtle.importKey('jwk', publicKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'verify'
  ])
  if (
    !(await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      new Uint8Array(bytes, 0, signatureBytes),
      new Uint8Array(bytes, signatureBytes)
    ))
  )
    fail()
  return { ...decode(bytes), bytes }
}
// Store one complete signed file per game. A failed write never replaces a good copy.
function library<T>(fn: (store: IDBObjectStore) => IDBRequest<T>, write = false) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open('mars.packages', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('files')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('files', write ? 'readwrite' : 'readonly')
      tx.onabort = () => {
        db.close()
        reject(tx.error)
      }
      const req = fn(tx.objectStore('files'))
      tx.oncomplete = () => {
        db.close()
        resolve(req.result)
      }
    }
  })
}
export const load = async (id: string) => {
  const p = await verify(await library((s) => s.get(id)))
  if (p.info.id !== id) throw Error(invalid)
  return p
}

export async function listGames() {
  const keys = await library((s) => s.getAllKeys())
  const entries: Info[] = []
  for (const id of keys)
    try {
      entries.push((await load(String(id))).info)
    } catch {}
  return entries
}

export const conflict = 'Інша версія гри вже встановлена.'
function same(a: ArrayBuffer, b: ArrayBuffer, offset = 0) {
  const target = new Uint8Array(b)
  return a.byteLength === b.byteLength && new Uint8Array(a, offset).every((v, i) => v === target[i + offset])
}

export async function install(file: File) {
  if (file.size > maxBytes) throw Error(invalid)
  const pack = await verify(await file.arrayBuffer())
  const { id } = pack.info
  const prior: ArrayBuffer | undefined = await library((s) => s.get(id))
  if (prior && (await verify(prior).catch(() => null))) {
    if (!same(prior, pack.bytes, signatureBytes)) throw Error(conflict)
    return pack
  }
  // Signature verification is asynchronous. Recheck the observed version inside
  // the write transaction before repairing a corrupt file or creating a new one.
  let changed = false
  await library((store) => {
    const request = store.get(id)
    request.onsuccess = () => {
      const current = request.result
      if (prior ? current && same(prior, current) : current === undefined) store.put(pack.bytes, id)
      else changed = true
    }
    return request
  }, true)
  if (changed) {
    const winner = await load(id)
    if (!same(winner.bytes, pack.bytes, signatureBytes)) throw Error(conflict)
  }
  return pack
}
