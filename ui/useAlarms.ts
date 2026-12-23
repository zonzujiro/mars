import { useEffect, useRef } from 'react'
import type { FieldState } from '../domain/field'
import { announced } from '../domain/items'
export function useAlarms(state: FieldState | undefined) {
  const ref = useRef(state)
  ref.current = state
  useEffect(() => {
    let audio: AudioContext | undefined
    function unlock() {
      if (!window.AudioContext) return
      audio ??= new AudioContext()
      if (audio.state === 'suspended') void audio.resume()
    }
    const frame = document.querySelector<HTMLIFrameElement>('iframe[title="КПК"]')
    let inner: Document | null = null
    function bind() {
      inner?.removeEventListener('pointerdown', unlock, true)
      inner = frame?.contentDocument ?? null
      inner?.addEventListener('pointerdown', unlock, true)
    }
    bind()
    frame?.addEventListener('load', bind)
    document.addEventListener('pointerdown', unlock, true)
    let tick = 0
    const timer = setInterval(() => {
      const a = audio,
        s = ref.current
      if (!s || !a || a.state !== 'running') return
      function beep(hz: number, duration: number, delay = 0, type: OscillatorType = 'sine') {
        const o = a!.createOscillator(),
          g = a!.createGain(),
          start = a!.currentTime + delay
        o.type = type
        o.frequency.value = hz
        g.gain.value = 0.035
        o.connect(g).connect(a!.destination)
        o.start(start)
        o.stop(start + duration)
      }
      if (s.dead) {
        if (s.dead === 'Викид' && !s.revival && tick++ % 4 === 0) {
          beep(95, 0.9, 0, 'sawtooth')
          beep(70, 0.7, 0.35, 'sawtooth')
        }
        return
      }
      const count =
        s.zone === 'core'
          ? 60
          : s.zone === 'rad3'
            ? 12
            : s.zone === 'rad2'
              ? 6
              : s.zone === 'rad1'
                ? 3
                : s.storm && s.storm <= s.duration && !s.zone.startsWith('base') && s.zone !== 'shelter'
                  ? 18
                  : 0
      for (let i = 0; i < count; i++) beep(3200, 0.005, Math.random(), 'square')
      if (s.zone === 'core') beep(140, 0.95, 0, 'sawtooth')
      if ((s.zone === 'mid' || s.zone === 'weak') && tick++ % (s.zone === 'mid' ? 1 : 2) === 0)
        beep(1400, 0.08)
      if (announced(s) && s.storm > s.duration && tick % 2 === 0)
        beep(600 + (tick % 6) * 100, 0.25, 0, 'sawtooth')
    }, 1000)
    return () => {
      frame?.removeEventListener('load', bind)
      inner?.removeEventListener('pointerdown', unlock, true)
      clearInterval(timer)
      document.removeEventListener('pointerdown', unlock, true)
      void audio?.close()
    }
  }, [!!state])
}
