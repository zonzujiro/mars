import { encodeLink, parseLink } from '../contracts/link.ts'
import { createAssembly } from './assembly.ts'

type Status =
  | 'unsupported'
  | 'failed'
  | 'wrongCode'
  | 'connecting'
  | 'sent'
  | 'verifying'
  | 'sending'
  | 'receiving'
type Options = {
  send?: ArrayBuffer
  offer?: string
  receive: (file: File) => void
  code: (qr: string) => void
  status: (state: Status, percent?: number) => void
}

async function signal(
  pc: RTCPeerConnection,
  type: 'offer' | 'answer',
  nonce: string,
  cancellation: AbortSignal
) {
  await pc.setLocalDescription(type === 'offer' ? await pc.createOffer() : await pc.createAnswer())
  cancellation.throwIfAborted()
  if (pc.iceGatheringState !== 'complete')
    await new Promise<void>((resolve) => {
      function finish() {
        clearTimeout(timeout)
        pc.onicegatheringstatechange = null
        cancellation.removeEventListener('abort', finish)
        resolve()
      }
      const timeout = setTimeout(finish, 3500)
      cancellation.addEventListener('abort', finish)
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') finish()
      }
    })
  cancellation.throwIfAborted()
  const sdp = pc.localDescription?.sdp
  if (!sdp?.includes('a=candidate:')) throw Error()
  return encodeLink(type, sdp, nonce)
}

export function connectTransfer(
  { send, offer, receive, code, status }: Options,
  createPeer = () => new RTCPeerConnection({ iceServers: [] })
) {
  let pc: RTCPeerConnection
  try {
    pc = createPeer()
  } catch {
    status('unsupported')
    return
  }
  const lifetime = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false,
    done = false,
    locked = false,
    nonce = ''
  function stop() {
    if (stopped) return
    stopped = true
    lifetime.abort()
    clearTimeout(timer)
    pc.close()
  }
  function broken() {
    if (stopped || done) return
    stop()
    status('failed')
  }
  function watchdog(ms = 30000) {
    clearTimeout(timer)
    timer = setTimeout(broken, ms)
  }
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed') broken()
  }
  if (send) {
    nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, '0')
    ).join('')
    const dc = pc.createDataChannel('mars')
    let offset = 0
    dc.bufferedAmountLowThreshold = 65536
    const pump = () => {
      if (stopped || dc.readyState !== 'open') return
      try {
        watchdog()
        while (offset < send.byteLength && dc.bufferedAmount < 262144) {
          const end = Math.min(offset + 16384, send.byteLength)
          dc.send(send.slice(offset, end))
          offset = end
        }
        status('sending', Math.floor((offset * 100) / send.byteLength))
      } catch {
        broken()
      }
    }
    dc.onopen = () => {
      if (stopped) return
      try {
        dc.send(String(send.byteLength))
        pump()
      } catch {
        broken()
      }
    }
    dc.onbufferedamountlow = pump
    dc.onmessage = (e) => {
      if (!stopped && e.data === 'received' && offset === send.byteLength) {
        done = true
        stop()
        status('sent')
      }
    }
    dc.onerror = broken
    signal(pc, 'offer', nonce, lifetime.signal)
      .then((value) => {
        if (!stopped && !locked) code(value)
      })
      .catch(broken)
  } else {
    pc.ondatachannel = (e) => {
      if (stopped) return
      pc.ondatachannel = null
      const dc = e.channel
      dc.binaryType = 'arraybuffer'
      const append = createAssembly()
      dc.onmessage = (event) => {
        if (done || stopped) return
        watchdog()
        try {
          const frame = append(event.data)
          if (!frame) return
          status('receiving', frame.percent)
          const chunks = frame.complete
          if (chunks) {
            dc.send('received')
            done = true
            clearTimeout(timer)
            status('verifying')
            timer = setTimeout(() => receive(new File(chunks, 'game.mars')), 250)
          }
        } catch {
          broken()
        }
      }
      dc.onerror = broken
    }
  }
  async function read(value: string) {
    if (stopped || locked) return
    let data
    try {
      data = parseLink(value, send ? 'answer' : 'offer', send ? nonce : undefined)
    } catch {
      status('wrongCode')
      return
    }
    locked = true
    status('connecting')
    watchdog(send ? 30000 : 120000)
    try {
      await pc.setRemoteDescription({ type: data.type, sdp: data.sdp })
      if (!send && !stopped) {
        const answer = await signal(pc, 'answer', data.nonce, lifetime.signal)
        if (!stopped && !done && pc.connectionState !== 'connected') code(answer)
      }
    } catch {
      broken()
    }
  }
  if (offer) void read(offer)
  return { read, stop }
}
