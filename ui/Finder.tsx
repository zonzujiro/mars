import { useEffect, useState, useRef } from 'react'
import { signal, type Sample } from '../domain/bearing'
export type Search = (listen?: (packet: string) => void) => void
export function Finder({ search }: { search: Search }) {
  const [on, start] = useState(false),
    [chosen, choose] = useState(''),
    [now, tick] = useState(Date.now)
  const list = useRef(new Map<string, Sample[]>())
  const auto = useRef('')
  const angle = useRef<{ at: number; v: number } | undefined>(undefined)
  useEffect(() => {
    if (!on) return
    list.current.clear()
    choose('')
    const heading = (e: DeviceOrientationEvent) => {
      const v =
        (e as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading ??
        (e.absolute && e.alpha !== null ? 360 - e.alpha : NaN)
      if (Number.isFinite(v))
        angle.current = { v: (v + (screen.orientation?.angle || 0) + 360) % 360, at: Date.now() }
    }
    window.addEventListener('deviceorientationabsolute', heading as EventListener)
    window.addEventListener('deviceorientation', heading)
    search((packet) => {
      const [type, level, id, power] = packet.split('|')
      if (!power || !Number.isFinite(+power)) return
      const key = type + ' · ' + level + ' · №' + id,
        at = Date.now(),
        a = angle.current
      if (at - (list.current.get(auto.current)?.at(-1)?.at ?? 0) > 4000) auto.current = key
      const rows = list.current.get(key) || []
      list.current.set(
        key,
        [
          ...rows.filter((x) => at - x.at <= 45000),
          { at, r: +power, ...(a && at - a.at < 3000 ? { heading: a.v } : {}) }
        ].slice(-600)
      )
    })
    const timer = setInterval(() => tick(Date.now()), 500)
    const stop = () => {
      if (document.hidden) start(false)
    }
    document.addEventListener('visibilitychange', stop)
    return () => {
      clearInterval(timer)
      search()
      window.removeEventListener('deviceorientationabsolute', heading as EventListener)
      window.removeEventListener('deviceorientation', heading)
      document.removeEventListener('visibilitychange', stop)
    }
  }, [on, search])
  const entries = [...list.current].filter(([, v]) => now - v[v.length - 1].at < 45000)
  const rows =
    entries.find(([id]) => id === chosen)?.[1] ??
    (!chosen ? entries.find(([id]) => id === auto.current)?.[1] : undefined)
  const { bearing, trend, coverage } = signal(rows || [], now)
  const a = angle.current
  return (
    <>
      <button
        onClick={() => {
          if (!on && typeof DeviceOrientationEvent !== 'undefined') {
            const orientation = DeviceOrientationEvent as unknown as {
              requestPermission?: () => Promise<string>
            }
            void orientation.requestPermission?.().catch(() => {})
          }
          start(!on)
        }}
      >
        {on ? 'Завершити пошук' : 'Пошук маячків'}
      </button>
      {on && (
        <>
          <p>Вплив маячків призупинено. Повільно оберніться з датчиком на грудях.</p>
          {!rows ? (
            <p>Очікуємо сигнал датчика…</p>
          ) : now - rows[rows.length - 1].at >= 5000 ? (
            <p>Сигнал втрачено</p>
          ) : (
            <p>
              {rows[rows.length - 1].r >= -45
                ? 'Дуже близько'
                : rows[rows.length - 1].r >= -65
                  ? 'Поруч'
                  : 'Далеко'}{' '}
              · {trend} · {coverage}/12 секторів
              {bearing !== undefined && a && now - a.at < 3000 ? (
                <strong>
                  {' '}
                  · Орієнтовно {Math.round(bearing) % 360}°{' '}
                  <span style={{ display: 'inline-block', transform: 'rotate(' + (bearing - a.v) + 'deg)' }}>
                    ↑
                  </span>
                </strong>
              ) : (
                ' · Напрямок невідомий'
              )}
            </p>
          )}
          {entries.map(([id, v]) => (
            <button key={id} aria-pressed={v === rows} onClick={() => choose(id)}>
              {id} · {v[v.length - 1].r} дБм
            </button>
          ))}
        </>
      )}
    </>
  )
}
