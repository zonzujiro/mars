import type { Readable } from 'node:stream'
import { writeSync } from 'node:fs'

// Keep a partial match between reads so even a split token never reaches disk.
export async function redact(stream:Readable,fd:number,secret:string) {
  let pending=''
  stream.setEncoding('utf8')
  for await (const chunk of stream) {
    pending+=chunk
    const parts=pending.split(secret)
    pending=parts.pop()!
    for (const part of parts) writeSync(fd,part+'[saved]')
    let keep=Math.min(secret.length-1,pending.length)
    while (keep && !pending.endsWith(secret.slice(0,keep))) keep--
    writeSync(fd,pending.slice(0,pending.length-keep))
    pending=pending.slice(pending.length-keep)
  }
  if (pending) writeSync(fd,pending)
}
