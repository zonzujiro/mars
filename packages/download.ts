import { maxBytes, invalid } from '../contracts/package'

export async function download(input: string) {
  const url = new URL(input.trim())
  if (url.protocol !== 'https:' || url.username || url.password) throw Error(invalid)
  const res = await fetch(url, {
    credentials: 'omit',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(60000)
  })
  if (!res.ok || !res.body || Number(res.headers.get('content-length')) > maxBytes) throw Error(invalid)
  const reader = res.body.getReader()
  const chunks: BlobPart[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      throw Error(invalid)
    }
    chunks.push(value)
  }
  return new File(chunks, 'game.mars')
}
