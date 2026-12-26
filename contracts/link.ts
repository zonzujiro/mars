import { parse, record } from './input.ts'
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'
const prefix = 'MARS:LINK:1:'
export const isLink = (value: string) => value.startsWith(prefix)

type LinkType = 'offer' | 'answer'
export function encodeLink(type: LinkType, sdp: string, nonce: string) {
  return prefix + btoa(String.fromCharCode(...deflateSync(strToU8(JSON.stringify({ type, sdp, nonce })))))
}

export function parseLink(value: string, type: LinkType, expectedNonce?: string) {
  if (!value.startsWith(prefix) || value.length > 3000) throw Error()
  const decoded = inflateSync(
    Uint8Array.from(atob(value.slice(prefix.length)), (c) => c.charCodeAt(0)),
    { out: new Uint8Array(16384) }
  )
  const { type: actual, sdp, nonce } = record(parse(strFromU8(decoded)))
  if (
    actual !== type ||
    typeof nonce !== 'string' ||
    typeof sdp !== 'string' ||
    !sdp.includes('m=application ') ||
    /m=(audio|video) /.test(sdp) ||
    !/^\w{32}$/.test(nonce)
  )
    throw Error()
  if (expectedNonce !== undefined && nonce !== expectedNonce) throw Error('Wrong transfer')
  return { type, sdp, nonce }
}
