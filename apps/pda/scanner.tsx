import { asyncAction } from './ui/asyncAction'
import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
export function Scanner({
  read,
  manual = true,
  result,
  onAgain
}: {
  read: (s: string) => void
  manual?: boolean
  result?: string
  onAgain?: () => void
}) {
  // Only the player scanner pauses for a result. Pairing and batch readers keep their protocol.
  const single = result !== undefined
  const [paused, pause] = useState(false)
  const v = useRef<HTMLVideoElement>(null)
  const [light, torch] = useState<boolean | null>(null)
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  const current = useRef(read)
  current.current = read
  useEffect(() => {
    if (paused) return
    let frame = 0
    let closed = false,
      stream: MediaStream | undefined,
      timer: number
    const video = v.current!
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    function stop() {
      closed = true
      torch(null)
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
      video.srcObject = null
    }
    function detect() {
      if (closed) return
      if (video.readyState >= 2 && video.videoWidth) {
        const width0 = video.videoWidth,
          height0 = video.videoHeight
        const ratio = [0.85, 0, 0.55][frame++ % 3] ?? 0,
          side = Math.min(width0, height0) * ratio
        const w = side || width0,
          h = side || height0,
          scale = Math.min(1, 960 / Math.max(w, h))
        canvas.width = Math.round(w * scale)
        canvas.height = Math.round(h * scale)
        ctx.drawImage(video, (width0 - w) / 2, (height0 - h) / 2, w, h, 0, 0, canvas.width, canvas.height)
        const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const hit = jsQR(data, width, height, { inversionAttempts: 'dontInvert' })
        if (hit) {
          try {
            navigator.vibrate?.(60)
          } catch {
            /* Haptics are optional. */
          }
          if (single) {
            stop()
            pause(true)
          } else timer = window.setTimeout(detect, 1200)
          current.current(hit.data)
          return
        }
      }
      timer = window.setTimeout(detect, 180)
    }
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        })
        if (closed) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        const track = stream.getVideoTracks?.()[0]
        if ((track?.getCapabilities?.() as { torch?: boolean })?.torch) torch(false)
        video.srcObject = stream
        await video.play()
        detect()
      } catch {
        if (closed) return
        stop()
        setError('Камера недоступна. Дозвольте доступ до камери.')
      }
    }
    function hide() {
      if (document.hidden) {
        stop()
        setError('Камеру вимкнено. Відкрийте сканер знову.')
      }
    }
    document.addEventListener('visibilitychange', hide)
    void start()
    return () => {
      stop()
      document.removeEventListener('visibilitychange', hide)
    }
  }, [attempt, paused, single])
  return (
    <>
      {cameraPanel({ paused, result, onAgain, setError, pause, error, retry, v })}
      {!paused && result && <p role="alert">{result}</p>}
      {light !== null && (
        <button
          type="button"
          aria-pressed={light}
          onClick={asyncAction(async () => {
            const track = (v.current?.srcObject as MediaStream | null)?.getVideoTracks()[0]
            if (!track) return
            try {
              await track.applyConstraints({ advanced: [{ torch: !light } as MediaTrackConstraintSet] })
              if (track.readyState === 'live') torch(!light)
            } catch {
              torch(null)
            }
          })}
        >
          {light ? 'Вимкнути ліхтарик' : 'Ліхтарик'}
        </button>
      )}
      {manual && (
        <form
          className="manualCode"
          onSubmit={(e) => {
            e.preventDefault()
            if (single) pause(true)
            read(String(new FormData(e.currentTarget).get('code')))
          }}
        >
          <input name="code" aria-label="Код" placeholder="Код під QR" required autoComplete="off" />
          <button>Ввести</button>
        </form>
      )}
    </>
  )
}

function cameraPanel({
  paused,
  result,
  onAgain,
  setError,
  pause,
  error,
  retry,
  v
}: {
  paused: boolean
  result: string | undefined
  onAgain: (() => void) | undefined
  setError: React.Dispatch<React.SetStateAction<string>>
  pause: React.Dispatch<React.SetStateAction<boolean>>
  error: string
  retry: React.Dispatch<React.SetStateAction<number>>
  v: React.RefObject<HTMLVideoElement | null>
}) {
  return (
    <div className="cameraFeed">
      {paused ? (
        <>
          <p role="alert">{result || 'Код зчитано'}</p>
          <button
            type="button"
            onClick={() => {
              onAgain?.()
              setError('')
              pause(false)
            }}
          >
            Сканувати ще
          </button>
        </>
      ) : error ? (
        <>
          <p>{error}</p>
          <button
            type="button"
            onClick={() => {
              setError('')
              retry((n) => n + 1)
            }}
          >
            Повторити доступ
          </button>
        </>
      ) : (
        <video muted playsInline ref={v} />
      )}
    </div>
  )
}
