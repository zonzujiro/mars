import { useLayoutEffect, useRef } from 'react'

// The embedded instrument owns the v5 waveform and playback controls.
export function Recording({ src, onPlaying }: { src: string; onPlaying: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const played = useRef(onPlaying)
  played.current = onPlaying
  useLayoutEffect(() => {
    const el = root.current!
    const parent = el.closest('details')
    let audio: HTMLAudioElement | null = null
    const count = () => played.current()
    const toggle = () => {
      if (!parent?.open) {
        audio?.pause()
        return
      }
      if (audio) return
      el.dispatchEvent(new CustomEvent('pilot-recording', { bubbles: true, detail: src }))
      audio = el.querySelector('audio')
      audio?.addEventListener('playing', count)
    }
    parent?.addEventListener('toggle', toggle)
    toggle()
    return () => {
      parent?.removeEventListener('toggle', toggle)
      audio?.removeEventListener('playing', count)
      audio?.pause()
      el.replaceChildren()
    }
  }, [src])
  return <div ref={root} className="fieldRecording" />
}
