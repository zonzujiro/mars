import { useCallback, useEffect, useRef, useState } from 'react'
import { BleClient } from '@capacitor-community/bluetooth-le'
import { Wearable } from '../infrastructure/wearable'
import { zoneLabels, type FieldState } from '../domain/field'
import type { Update } from './Survival'
export function useDetector(s: FieldState | undefined, update: Update, allowDevice = true) {
  const listener = useRef<((packet: string) => void) | undefined>(undefined)
  const ref = useRef(s)
  ref.current = s
  const [status, set] = useState({ message: 'Не підключено', connected: false })
  const [device] = useState(
    () =>
      new Wearable(
        BleClient,
        () => ref.current!,
        (message, connected) => set({ message, connected }),
        (zone) => {
          if (listener.current) {
            listener.current(device.detector.packet)
            return
          }
          update((d) => {
            d.zone = zone
            d.speed = 1
          })
        },
        localStorage
      )
  )
  const enabled = !!s && allowDevice
  useEffect(() => {
    if (!enabled) return
    void device.connect(true)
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
      if (zone !== ref.current?.zone)
        update((d) => {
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
    if (status.connected)
      update((d) => {
        d.speed = 1
      })
  }, [status.connected])
  useEffect(() => {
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
    const timer = setTimeout(() => device.sync(), 600)
    return () => clearTimeout(timer)
  }, [s?.offset, s?.schedule, s?.thresholds])
  const latest = useRef(update)
  latest.current = update
  const search = useCallback(
    (fn?: (packet: string) => void) => {
      listener.current = fn
      latest.current((d) => {
        d.zone = fn ? 'clear' : device.detector.expire(Date.now())
      })
    },
    [device]
  )
  const panel = !allowDevice ? (
    <p>Тренування без пакета працює без датчика. Для підключення відкрийте пакет гри.</p>
  ) : (
    s && (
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
          {status.connected &&
            device.detector.packet &&
            ' · ' + device.detector.packet.split('|')[3] + ' дБм'}
        </p>
        {status.connected && (
          <>
            <meter min="-110" max="-25" value={Number(device.detector.packet.split('|')[3]) || -110} />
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
        {status.connected || status.message.startsWith('Пошук') || status.message.startsWith('Немає') ? (
          <button onClick={() => device.close()}>Відключити</button>
        ) : (
          <button onClick={() => device.connect()}>Підключити датчик</button>
        )}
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
      </>
    )
  )
  return { ...status, panel, search }
}
