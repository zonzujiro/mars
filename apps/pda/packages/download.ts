import { maxBytes, invalid } from '../../../packages/contracts/package'

// Only publishers serving public static paths can opt into repeat checks.
// Never persist a signed query, fragment, embedded login, or redirect target.
export function updateSource(input: string) {
  const url = new URL(input.trim())
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.mars$/i.test(url.pathname)
  )
    return
  return url.origin + url.pathname
}

export function download(input: string): Promise<File>
export function download(input: string, previous: ArrayBuffer): Promise<File | undefined>
export async function download(input: string, previous?: ArrayBuffer) {
  const url = new URL(input.trim())
  if (url.protocol !== 'https:' || url.username || url.password) throw Error(invalid)
  const res = await fetch(url, {
    credentials: 'omit',
    redirect: previous ? 'error' : 'follow',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(60000)
  })
  if (!res.ok || !res.body || Number(res.headers.get('content-length')) > maxBytes) throw Error(invalid)
  const reader = res.body.getReader()
  const chunks: BlobPart[] = []
  let size = 0
  let prefix = previous && new Uint8Array(previous)
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (prefix) {
      // An identical signature can only skip a download, never authenticate a new file.
      const part = value.subarray(0, prefix.length - size)
      if (!part.every((b, i) => b === prefix![size + i])) prefix = undefined
      else if (size + value.byteLength >= prefix.length) {
        await reader.cancel()
        return
      }
    }
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      throw Error(invalid)
    }
    chunks.push(value)
  }
  return new File(chunks, 'game.mars')
}
