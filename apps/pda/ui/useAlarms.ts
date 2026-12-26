import { balance, band } from '../../../packages/game-domain/balance.ts'
import { useEffect, useRef } from 'react'
import type { FieldState } from '../../../packages/game-domain/field'
import { announced } from '../../../packages/game-domain/items'
export function useAlarms(state: FieldState | undefined, connected: boolean) {
  const active = !!state
  const ref = useRef(state)
  ref.current = state
  const radio = useRef(connected)
  radio.current = connected
  const refresh = useRef<(() => void) | undefined>(undefined)
  useEffect(() => refresh.current?.(), [connected])
  useEffect(() => {
    if (!ref.current) return
    let audio: AudioContext | undefined
    let silent: AudioBufferSourceNode | undefined
    // A running silent buffer is best effort. The field clock handles OS suspension.
    function updateStream() {
      if (silent && !radio.current) {
        silent.stop()
        silent.disconnect()
        silent = undefined
      }
      if (!audio || !radio.current || silent) return
      silent = audio.createBufferSource()
      silent.buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
      silent.loop = true
      silent.connect(audio.destination)
      silent.start()
    }
    refresh.current = updateStream
    function unlock() {
      if (!window.AudioContext) return
      try {
        audio ??= new AudioContext()
        if (audio.state === 'suspended') void audio.resume().catch(() => {})
        updateStream()
      } catch {
        // The visual readouts remain available on devices without audio output.
      }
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
    let tick = 0,
      dead = !!ref.current.dead
    const timer = setInterval(() => {
      const a = audio,
        s = ref.current
      if (!s || !a || a.state !== 'running') return
      tick++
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
      if (dead !== !!s.dead) {
        dead = !!s.dead
        beep(dead ? 480 : 240, 0.14)
        beep(dead ? 240 : 480, 0.32, 0.17)
      }
      if (s.dead) {
        if (s.dead === 'Викид' && !s.revival && tick % 4 === 0) {
          beep(95, 0.9, 0, 'sawtooth')
          beep(70, 0.7, 0.35, 'sawtooth')
        }
        return
      }
      const signalHazard = () => {
        const radiation = band(s.zone)
        const count = radiation
          ? balance.radiation.ticksPerSecond[radiation]
          : s.storm && s.storm <= s.duration && !s.zone.startsWith('base') && s.zone !== 'shelter'
            ? balance.emission.ticksPerSecond
            : 0
        for (let i = 0; i < count; i++) beep(3200, 0.005, Math.random(), 'square')
        if (radiation === 'rad3') beep(140, 0.95, 0, 'sawtooth')
        if ((s.zone === 'mid' || s.zone === 'weak') && tick % (s.zone === 'mid' ? 1 : 2) === 0)
          beep(1400, 0.08)
        if (announced(s) && s.storm > s.duration && tick % 2 === 0)
          beep(600 + (tick % 6) * 100, 0.25, 0, 'sawtooth')
      }
      signalHazard()
    }, 1000)
    return () => {
      refresh.current = undefined
      silent?.stop()
      silent?.disconnect()
      frame?.removeEventListener('load', bind)
      inner?.removeEventListener('pointerdown', unlock, true)
      clearInterval(timer)
      document.removeEventListener('pointerdown', unlock, true)
      void audio?.close()
    }
  }, [active])
}
