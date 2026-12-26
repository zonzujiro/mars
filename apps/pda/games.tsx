import { asyncAction } from './ui/asyncAction'
import { useEffectEvent } from 'react'
import { practiceGame, practiceId } from './packages/practice'
import { Instrument } from './ui/Instrument'
import { Archive } from './ui/Archive'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Transfer } from './transfer'
import { Scanner } from './scanner'
import { Capacitor } from '@capacitor/core'
import { invalid } from '../../packages/contracts/package'
import { load, conflict, media, releaseMedia, type Game } from './packages/files'
import {
  acquire,
  discard,
  restore,
  finish,
  occupied,
  refreshContent,
  type Identity
} from './packages/lifecycle'
import { openProgress } from './infrastructure/progress'
import { download } from './packages/download'
import type { Run } from '../../packages/game-domain/pilot'

type Current = { game: Game | null; identity?: Identity | undefined }
function useLibraryState() {
  const [current, set] = useState<Current>()
  const [view, show] = useState('loading')
  const [error, fail] = useState('')
  const [sending, send] = useState<ArrayBuffer>()
  const input = useRef<HTMLInputElement>(null)
  const busy = useRef(false)
  const justDownloaded = useRef<string | undefined>(undefined)
  const [status, ready] = useState(Capacitor.isNativePlatform() ? 'APK · Офлайн' : 'Лише онлайн')
  useEffect(
    () => () => {
      if (current?.game) releaseMedia(current.game)
    },
    [current]
  )
  function enter(result: Awaited<ReturnType<typeof restore>>) {
    set(result ? { game: result.pack ? media(result.pack) : null, identity: result.identity } : undefined)
    fail('')
    show(result ? 'play' : 'gate')
  }
  useEffect(() => {
    if (import.meta.env.PROD && !Capacitor.isNativePlatform() && navigator.serviceWorker)
      navigator.serviceWorker
        .register('/sw.js')
        .then(() => navigator.serviceWorker.ready)
        .then(() => ready('Готово офлайн'))
        .catch(() => ready('Офлайн недоступний'))
    restore()
      .then(enter)
      .catch(() => {
        fail('Не вдалося відновити гру. Перевірте сховище.')
        show('retry')
      })
  }, [])
  const currentGame = useEffectEvent(() => current?.game)
  useEffect(() => {
    const game = currentGame()
    const installation = game?.installation
    if (!game || !installation || game.contentRevision === undefined) return
    let stopped = false,
      running = false
    let revision = game.contentRevision
    async function check() {
      if (running || stopped || !navigator.onLine || !game || !installation) return
      running = true
      try {
        const pack = await refreshContent(game.id, installation, revision)
        if (!pack || stopped) return
        revision = pack.info.contentRevision!
        const updated = media(pack)
        set((previous) =>
          previous?.game?.installation === installation ? { ...previous, game: updated } : previous
        )
      } catch {
        // Network, verification or storage failure leaves the current copy intact.
      } finally {
        running = false
      }
    }
    if (justDownloaded.current !== installation) void check()
    const timer = setInterval(() => {
      if (!document.hidden) void check()
    }, 300000)
    const online = () => {
      void check()
    }
    window.addEventListener('online', online)
    return () => {
      stopped = true
      clearInterval(timer)
      window.removeEventListener('online', online)
    }
  }, [current?.game?.installation])
  return { current, view, show, error, fail, sending, send, input, busy, justDownloaded, status, enter }
}
export function Library({
  children
}: {
  children: (
    game: Game | null,
    open: () => void,
    identity: Identity | undefined,
    complete: (run: Run) => Promise<void>,
    offline: string
  ) => ReactNode
}) {
  const { current, view, show, error, fail, sending, send, input, busy, justDownloaded, status, enter } =
    useLibraryState()
  async function receive(source: File | string) {
    if (busy.current) return
    busy.current = true
    fail('')
    show('loading')
    try {
      const result =
        typeof source === 'string' ? await acquire(await download(source), source) : await acquire(source)
      justDownloaded.current = result.pack.installation
      enter(result)
    } catch (e) {
      const reason = e instanceof Error ? e.message : ''
      fail(
        [invalid, conflict, occupied].includes(reason)
          ? reason
          : 'Не вдалося завантажити пакет. Перевірте посилання, з’єднання та вільне місце. Скопіюйте повне HTTPS-посилання й вставте його в поле «Код» або імпортуйте файл .mars.'
      )
      show(reason === occupied ? 'retry' : 'gate')
    } finally {
      busy.current = false
    }
  }
  async function complete(run: Run) {
    if (!current || busy.current) return
    busy.current = true
    try {
      await finish(current.game?.id ?? 'P1', run)
      enter(null)
    } finally {
      busy.current = false
    }
  }
  const back = () => {
    send(undefined)
    fail('')
    show(current ? 'library' : 'gate')
  }
  const [practice, setPractice] = useState<Game>()
  if (practice) {
    const leave = () => setPractice(undefined)
    return children(
      practice,
      leave,
      undefined,
      async (run) => {
        await finish(practiceId, run)
        leave()
      },
      status
    )
  }
  const field = current?.game?.edition === 2
  const play =
    current && (field || view === 'play')
      ? children(current.game, () => show('library'), current.identity, complete, status)
      : null
  if (!field && view === 'play') return play
  const personal = (
    <button className="packageLink" onClick={() => show('archive')}>
      Особистий архів
      <span aria-hidden="true" />
    </button>
  )
  const libraryOptions = () =>
    view === 'discard' && current?.game
      ? discardPanel({ current, back, enter, fail })
      : current
        ? libraryActions({ current, show, send, fail, personal })
        : gameEntry({ input, receive, fail, show, setPractice, personal })
  return (
    <>
      {field && <div hidden={view !== 'play'}>{play}</div>}
      {view !== 'play' && (
        <Instrument
          view={view}
          status={
            <span className={status.includes('офлайн') || status.startsWith('APK') ? 'ready' : ''}>
              {status}
            </span>
          }
        >
          {error && <p role="alert">{error}</p>}
          {view === 'loading' ? (
            <p role="status">Завантаження КПК…</p>
          ) : view === 'retry' ? (
            <button onClick={() => location.reload()}>Перезавантажити КПК</button>
          ) : view === 'archive' ? (
            <Archive back={back} />
          ) : view === 'transfer' ? (
            <Transfer send={sending} receive={asyncAction(receive)} close={back} />
          ) : view === 'scan' ? (
            scanPanel({ receive, back })
          ) : (
            libraryOptions()
          )}
        </Instrument>
      )}
    </>
  )
}

function libraryActions({
  current,
  show,
  send,
  fail,
  personal
}: {
  current: Current
  show: React.Dispatch<React.SetStateAction<string>>
  send: React.Dispatch<React.SetStateAction<ArrayBuffer | undefined>>
  fail: React.Dispatch<React.SetStateAction<string>>
  personal: React.JSX.Element
}) {
  return (
    <>
      <h1>{current.game?.title ?? 'Тиша в ефірі'}</h1>
      {current.game && !openProgress(current.game.id).initial.team ? (
        <button onClick={() => show('discard')}>Видалити пакет</button>
      ) : (
        <p>Щоб отримати інший пакет, завершіть поточну гру в журналі.</p>
      )}
      {current.game && (
        <button
          className="primary"
          onClick={asyncAction(async () => {
            try {
              const selected = await load(current.game!.id)
              if (selected.installation !== current.game!.installation) throw Error('stale')
              send(selected.bytes)
              show('transfer')
            } catch {
              fail(invalid)
            }
          })}
        >
          Передати
        </button>
      )}
      {personal}
      <button
        onClick={() => {
          fail('')
          show('play')
        }}
      >
        Назад
      </button>
    </>
  )
}
function gameEntry({
  input,
  receive,
  fail,
  show,
  setPractice,
  personal
}: {
  input: React.RefObject<HTMLInputElement | null>
  receive: (source: File | string) => Promise<void>
  fail: React.Dispatch<React.SetStateAction<string>>
  show: React.Dispatch<React.SetStateAction<string>>
  setPractice: React.Dispatch<React.SetStateAction<Game | undefined>>
  personal: React.JSX.Element
}) {
  return (
    <div className="entryScreen">
      <div className="sectorPhoto">
        <div className="viewfinder" />
        <span className="sectorTag">M.A.R.S.　/　КПК</span>
        <h1>Вхід у сектор</h1>
      </div>
      <div className="gateActions">
        <p>Оберіть гру або тренування.</p>
        <input
          hidden
          ref={input}
          type="file"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void receive(f)
          }}
        />
        <button
          className="primary"
          onClick={() => {
            fail('')
            show('scan')
          }}
        >
          Сканувати QR організатора
        </button>
        <button
          onClick={() => {
            fail('')
            show('transfer')
          }}
        >
          Отримати від гравця
        </button>
        <button onClick={() => input.current?.click()}>Імпортувати .mars</button>
        <button onClick={() => setPractice(practiceGame())}>Тренування без пакета</button>
      </div>
      {personal}
      {document.documentElement.hasAttribute('data-stage') && (
        <a className="stageReturn" href="/">
          КПК та симулятор
        </a>
      )}
    </div>
  )
}

function scanPanel({
  receive,
  back
}: {
  receive: (source: File | string) => Promise<void>
  back: () => void
}) {
  return (
    <>
      <h1>QR організатора</h1>
      <p>Зчитайте QR або введіть HTTPS-посилання на пакет .mars.</p>
      <Scanner read={asyncAction(receive)} />
      <details>
        <summary>Як відкрити гру офлайн?</summary>
        <p>
          На iPhone відкрийте КПК у Safari, натисніть «Поширити» й додайте на початковий екран. На Android
          відкрийте меню Chrome й установіть застосунок або скористайтеся APK організатора.
        </p>
        <p>
          У браузері відкрийте КПК поза месенджером і приватним режимом. Завантажте пакет на цьому пристрої й
          перевірте запуск у режимі польоту.
        </p>
      </details>
      <button onClick={back}>Назад</button>
    </>
  )
}
function discardPanel({
  current,
  back,
  enter,
  fail
}: {
  current: Current
  back: () => void
  enter: (result: Awaited<ReturnType<typeof restore>>) => void
  fail: React.Dispatch<React.SetStateAction<string>>
}) {
  return (
    <>
      <h1>Видалити пакет?</h1>
      <p>{current.game?.title} · Реєстрацію ще не завершено. Персонаж та архів залишаться на пристрої.</p>
      <button onClick={back}>Назад</button>
      <button
        className="danger"
        onClick={asyncAction(async () => {
          try {
            await discard(current.game!.id, current.game!.installation)
            enter(null)
          } catch {
            fail('Перевірте стан гри та перезавантажте КПК.')
          }
        })}
      >
        Підтвердити видалення
      </button>
    </>
  )
}
