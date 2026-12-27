import { asyncAction } from './asyncAction'
import { Capacitor } from '@capacitor/core'
import { useImperativeHandle, useRef, useState, type Ref } from 'react'
import type { Game } from '../packages/files'

async function probe(fn: () => Promise<string>) {
  try {
    return await fn()
  } catch (e) {
    return e instanceof DOMException && ['NotAllowedError', 'SecurityError'].includes(e.name)
      ? 'Доступ заборонено'
      : 'Не вдалося перевірити'
  }
}
async function media(game: Game) {
  if (
    !(game.map.startsWith('blob:') && game.audio.startsWith('blob:')) &&
    !(game.map === '/post.png' && game.audio === '/field/radio0.mp3')
  )
    return 'Немає локальних матеріалів'
  const image = new Image()
  image.src = game.map
  await image.decode()
  const context = new OfflineAudioContext(1, 1, 44100)
  const audio = await context.decodeAudioData(await (await fetch(game.audio)).arrayBuffer())
  return audio.duration ? 'Мапу та аудіо прочитано' : 'Аудіо порожнє'
}
export function LabCapabilities({ game, ref }: { game: Game; ref: Ref<() => void> }) {
  const [report, set] = useState<string[]>([])
  const [camera, show] = useState('Не перевірено')
  const token = useRef(0)
  useImperativeHandle(ref, () => run)
  async function run() {
    const id = ++token.current
    set([])
    const native = Capacitor.isNativePlatform()
    const radio = native
      ? import('@capacitor-community/bluetooth-le').then(async ({ BleClient }) => {
          await BleClient.initialize()
          return BleClient
        })
      : undefined
    const bt = (
      navigator as Navigator & {
        bluetooth?: { getAvailability?: () => Promise<boolean>; getDevices?: () => Promise<{ id: string }[]> }
      }
    ).bluetooth
    const network = navigator.onLine ? 'Є мережа' : 'Без мережі'
    const results = await Promise.all([
      probe(async () =>
        radio
          ? (await (await radio).isEnabled())
            ? 'Увімкнено · без з’єднання'
            : 'Вимкнено'
          : !bt
            ? 'Не підтримується'
            : !bt.getAvailability
              ? 'Є API · стан невідомий'
              : (await bt.getAvailability())
                ? 'Доступний · без з’єднання'
                : 'Недоступний'
      ),
      probe(async () => {
        const remembered = localStorage.getItem('mars-wearable-v1')
        if (!radio && !bt?.getDevices) return 'Не підтримується'
        if (!remembered) return 'Є API · немає збереженого пристрою'
        const found = radio
          ? (await (await radio).getDevices([remembered])).some((d) => d.deviceId === remembered)
          : (await bt!.getDevices!()).some((d) => d.id === remembered)
        return found ? 'Знайдено · без з’єднання' : 'Не знайдено'
      }),
      probe(async () =>
        !navigator.mediaDevices?.getUserMedia
          ? 'Не підтримується'
          : { granted: 'Дозвіл є', prompt: 'Потрібен дозвіл', denied: 'Доступ заборонено' }[
              (await navigator.permissions.query({ name: 'camera' as PermissionName })).state
            ]
      ),
      probe(() => media(game)),
      probe(
        async () =>
          network +
          ' · ' +
          (native
            ? 'Встановлено APK'
            : navigator.serviceWorker?.controller && (await caches.match(location.pathname))
              ? 'Є кеш оболонки'
              : 'Кеш не підтверджено') +
          ' · запуск без мережі не перевірено'
      ),
      probe(async () => {
        const key = 'mars.lab.probe.' + crypto.randomUUID()
        try {
          localStorage.setItem(key, '1')
          return localStorage.getItem(key) === '1' ? 'Запис і читання доступні' : 'Запис не підтверджено'
        } finally {
          localStorage.removeItem(key)
        }
      })
    ])
    if (id === token.current) set(results)
  }
  async function exercise() {
    show('Запит доступу…')
    show(
      await probe(async () => {
        if (!navigator.mediaDevices?.getUserMedia) return 'Не підтримується'
        const stream = await navigator.mediaDevices.getUserMedia({ video: true })
        try {
          return stream.getVideoTracks().some((t) => t.readyState === 'live')
            ? 'Відеопотік відкрито'
            : 'Немає потоку'
        } finally {
          stream.getTracks().forEach((t) => t.stop())
        }
      })
    )
  }
  return (
    <details>
      <summary>Можливості КПК · {report.length}/6</summary>
      <button onClick={asyncAction(run)}>Перевірити КПК</button>
      {Capacitor.isNativePlatform() && (
        <small>Android може запитати дозвіл Bluetooth. Без з’єднання з детектором.</small>
      )}
      {['Bluetooth', 'Повторне з’єднання', 'Дозвіл камери', 'Матеріали', 'Автономність', 'Сховище'].map(
        (name, i) => (
          <p key={name}>
            {name} · {report[i] ?? '—'}
          </p>
        )
      )}
      <button onClick={asyncAction(exercise)}>Відкрити й закрити камеру</button>
      <p>{camera}</p>
    </details>
  )
}
