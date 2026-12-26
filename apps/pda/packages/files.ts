import {
  decode,
  invalid,
  minBytes,
  maxBytes,
  signatureBytes,
  type Info
} from '../../../packages/contracts/package'
import publicKey from '../../../pack-key.json'
export type Package = ReturnType<typeof decode> & { bytes: ArrayBuffer; installation?: string }
export type Game = Info & { map: string; audio: string; installation?: string }
export function media({ bytes, info, mapStart, audioStart, installation }: Package): Game {
  const file = new Blob([bytes])
  const metadata = { ...info }
  Reflect.deleteProperty(metadata, 'installation')
  return {
    ...metadata,
    ...(installation !== undefined ? { installation } : {}),
    map: URL.createObjectURL(file.slice(mapStart, audioStart, 'image/png')),
    audio: URL.createObjectURL(file.slice(audioStart, undefined, 'audio/mpeg'))
  }
}
export function releaseMedia(game: Game) {
  URL.revokeObjectURL(game.map)
  URL.revokeObjectURL(game.audio)
}
export async function verify(bytes: ArrayBuffer): Promise<Package> {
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
export function library<T>(fn: (store: IDBObjectStore) => IDBRequest<T>, write = false) {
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
  const bytes: unknown = await library((s) => s.get(id))
  if (!(bytes instanceof ArrayBuffer)) throw Error(invalid)
  const p = await verify(bytes)
  if (p.info.id !== id) throw Error(invalid)
  const local: unknown = await library((s) => s.get(['installation']))
  if (local !== undefined) {
    if (typeof local !== 'string') throw Error(invalid)
    p.installation = local
  }
  return p
}

export const conflict = 'Інша версія гри вже встановлена.'
function same(a: ArrayBuffer, b: ArrayBuffer, offset = 0) {
  const target = new Uint8Array(b)
  return a.byteLength === b.byteLength && new Uint8Array(a, offset).every((v, i) => v === target[i + offset])
}

export async function install(file: File, beforeWrite?: (id: string) => void, source?: string) {
  if (file.size > maxBytes) throw Error(invalid)
  const pack = await verify(await file.arrayBuffer())
  const { id } = pack.info
  const prior: unknown = await library((s) => s.get(id))
  if (prior !== undefined && !(prior instanceof ArrayBuffer)) throw Error(invalid)
  if (prior && (await verify(prior).catch(() => null)) && !same(prior, pack.bytes, signatureBytes))
    throw Error(conflict)
  beforeWrite?.(id)
  pack.installation = crypto.randomUUID()
  await library((store) => {
    store.put(pack.installation, ['installation'])
    if (source && pack.info.contentRevision !== undefined)
      store.put(
        {
          source,
          id,
          installation: pack.installation,
          revision: pack.info.contentRevision,
          signature: pack.bytes.slice(0, signatureBytes)
        },
        ['updates']
      )
    else store.delete(['updates'])
    store.put(pack.bytes, id)
    return store.put(id, ['active'])
  }, true)
  return pack
}
