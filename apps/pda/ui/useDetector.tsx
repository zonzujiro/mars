import { useEffectEvent, useCallback, useEffect, useRef, useState } from 'react'
import { BleClient } from '@capacitor-community/bluetooth-le'
import { Wearable } from '../infrastructure/wearable'
import { sensorReading, zoneLabels, type FieldState } from '../../../packages/game-domain/field'
import type { Update } from './Survival'
export function useDetector(
  s: FieldState | undefined,
  update: Update,
  allowDevice = true,
  setup?: FieldState
) {
  const listener = useRef<((packet: string) => void) | undefined>(undefined)
  const ref = useRef(s ?? setup)
  ref.current = s ?? setup
  const latest = useRef(update)
  latest.current = update
  const [status, set] = useState({ message: 'Не підключено', connected: false })
  const [device] = useState(
    () =>
      new Wearable(
        BleClient,
        () => ref.current!,
        (message, connected) => set({ message, connected }),
        (zone, fresh) => {
          if (listener.current) {
            if (fresh) listener.current(device.detector.packet)
            return
          }
          latest.current(
            (d) => {
              if (fresh) sensorReading(d, zone)
              else d.zone = zone
              d.speed = 1
            },
            undefined,
            fresh ? zone : undefined
          )
        },
        localStorage
      )
  )
  const enabled = !!(s || setup) && allowDevice
  const registered = !!s
  const isRegistered = useEffectEvent(() => !!s)
  const autoConnect = useEffectEvent(() => {
    if (registered && enabled && !device.active && !device.id && !status.message.startsWith('Пошук'))
      void device.connect(true)
  })
  useEffect(() => autoConnect(), [registered, enabled, device])
  useEffect(() => {
    if (!enabled) return
    const refresh = () => {
      if (device.active) void device.sync()
    }
    const resume = () => {
      if (!document.hidden) refresh()
    }
    const minute = setInterval(refresh, 60000)
    document.addEventListener('visibilitychange', resume)
    const timer = setInterval(() => {
      if (!device.active || listener.current) return
      const zone = device.detector.expire(Date.now())
      if (isRegistered() && zone !== ref.current?.zone)
        latest.current((d) => {
          d.zone = zone
        })
    }, 500)
    return () => {
      clearInterval(minute)
      document.removeEventListener('visibilitychange', resume)
      clearInterval(timer)
      void device.close(false)
    }
  }, [enabled, device])
  useEffect(() => {
    if (status.connected && registered)
      latest.current((d) => {
        d.speed = 1
        d.zone = device.detector.expire(Date.now())
      })
  }, [status.connected, registered, device])
  const refreshSignal = useEffectEvent(() => {
    if (!device.active) return
    const detector = device.detector
    if (!listener.current && s && detector.packet && detector.last !== null) {
      const last = detector.last
      detector.near = detector.zone === 'contact'
      const zone = detector.receive(detector.packet, last, s)
      if (zone !== s.zone)
        update((d) => {
          d.zone = zone
        })
    }
  })
  useEffect(() => {
    if (!device.active) return
    refreshSignal()
    const timer = setTimeout(() => {
      void device.sync()
    }, 600)
    return () => clearTimeout(timer)
  }, [device, s?.offset, s?.schedule, s?.thresholds])
  const search = useCallback(
    (fn?: (packet: string) => void) => {
      listener.current = fn
      latest.current((d) => {
        d.zone = fn ? 'clear' : device.detector.expire(Date.now())
      })
    },
    [device]
  )
  const packet = device.detector.packet.split('|')
  const signal = status.connected && packet.length === 4
  const danger = !!s && ['weak', 'mid', 'contact', 'rad1', 'rad2', 'rad3', 'core'].includes(s.zone)
  const action =
    status.connected || status.message.startsWith('Пошук') || status.message.startsWith('Немає') ? (
      <button type="button" onClick={() => void device.close()}>
        Відключити
      </button>
    ) : (
      <button type="button" onClick={() => void device.connect()}>
        Підключити датчик
      </button>
    )
  const panel = !allowDevice ? (
    <p>Тренування без пакета працює без датчика. Для підключення відкрийте пакет гри.</p>
  ) : (
    s && detectorPanel({ status, s, device, signal, packet, danger, action, update })
  )
  return { ...status, panel, search, action }
}

function detectorPanel({
  status,
  s,
  device,
  signal,
  packet,
  danger,
  action,
  update
}: {
  status: { message: string; connected: boolean }
  s: import('../../../packages/game-domain/field').FieldState
  device: Wearable
  signal: boolean
  packet: string[]
  danger: boolean
  action: React.JSX.Element
  update: Update
}) {
  return (
    <>
      <h2>Датчик</h2>
      <p role="status">{status.message}</p>
      {!status.connected && !status.message.startsWith('Пошук') && (
        <small>
          Можна продовжити без датчика. Для підключення увімкніть Bluetooth, дозвольте доступ до пристроїв
          поруч і відкрийте КПК в Android APK або браузері з підтримкою Web Bluetooth.
        </small>
      )}
      <p>
        {zoneLabels[s.zone]}
        {status.connected && device.detector.packet && ' · ' + device.detector.packet.split('|')[3] + ' дБм'}
      </p>
      {status.connected && (
        <>
          <meter aria-label="Сила сигналу" min="-110" max="-17" value={signal ? Number(packet[3]) : -110} />
          <small style={{ display: 'block', overflowWrap: 'anywhere' }}>
            {signal ? 'Маяк · ' + packet[2] : 'Немає сигналу маяка'}
          </small>
          <p>
            {s.zone.startsWith('rad')
              ? 'Доза зростає. Вийдіть із плями.'
              : ['weak', 'mid', 'contact'].includes(s.zone)
                ? 'Відійдіть від аномалії.'
                : s.zone === 'shelter'
                  ? 'Залишайтесь тут до завершення викиду.'
                  : s.zone.startsWith('base')
                    ? 'Перевірте доступність відродження на мапі.'
                    : 'Загроз не виявлено.'}
          </p>
        </>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.7em', marginBlock: '0.6em' }}>
        {(
          [
            ['Зв’язок', status.connected],
            ['Сигнал', signal],
            ['Загроза', danger]
          ] as const
        ).map(([title, on]) => (
          <small key={title} aria-label={title + (on ? ' · так' : ' · ні')}>
            <span
              aria-hidden
              style={{ color: on ? (title === 'Загроза' ? '#ff806b' : '#94e9bb') : 'inherit' }}
            >
              {on ? '●' : '○'}
            </span>{' '}
            {title}
          </small>
        ))}
      </div>
      {action}
      <label>
        Чутливість · {s.offset} дБ
        <input
          type="range"
          min="-35"
          max="-17"
          value={s.offset}
          onChange={(e) => {
            const n = e.target.valueAsNumber
            update((d) => {
              d.offset = n
            })
          }}
        />
      </label>
      <details>
        <summary>Прошивка датчика й маяків</summary>
        <p>ESP32-C3 SuperMini · відкрийте посилання у Chrome або Edge на комп’ютері з інтернетом.</p>
        <a
          href="https://vitojacksonold.github.io/kpk/flash/"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: 'inherit', textDecoration: 'underline', display: 'inline-block', paddingBlock: 12 }}
        >
          Прошивальник М.А.Р.С.
        </a>
      </details>
    </>
  )
}
