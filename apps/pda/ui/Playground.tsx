import type { Update } from '../../../packages/game-domain/fieldState'
import { useLaunch } from './startup'
import { clearLeadership } from '../../../packages/game-domain/roles'
import { useState, useEffect, useRef } from 'react'
import { LiveSector, type Preview, type Screen } from './Sector'
import { LabControls } from './Lab'
import { initialField, teams } from '../../../packages/game-domain/field'
import { empty } from '../../../packages/game-domain/pilot'
import { checkpoint } from '../../../packages/game-domain/missions'
import { practiceGame } from '../packages/practice'
import { openProgress, simulationKey } from '../infrastructure/progress'
import './playground.css'

const id = 'V5-SIM'
function session() {
  const game = practiceGame(id)
  const storage = openProgress(id, () => sessionStorage)
  if (!storage.initial.field) {
    const field = initialField(
      id + '-' + crypto.randomUUID(),
      { avatar: '', photo: '', spec: '', origin: '', names: [] },
      Date.now()
    )
    Object.assign(field, { faction: 3, balance: 3000, time: 44430 })
    checkpoint(field, game, 'MARS:' + id + ':QST:Q1')
    checkpoint(field, game, 'MARS:' + id + ':NOTE:N2')
    const initial = { ...empty, session: crypto.randomUUID(), team: 3, call: 'Сокіл', field }
    if (!storage.persist(initial)) return null
    return { game, storage, initial }
  }
  // A saved character has no live radio until the user selects a signal.
  if (storage.initial.field.zone !== 'clear') {
    storage.initial.field.zone = 'clear'
    if (!storage.persist(storage.initial)) return null
  }
  return { game, storage, initial: storage.initial }
}
export function Playground() {
  const [data] = useState(session)
  const [connected, signal] = useState(false)
  const [panel, show] = useState(() => (new URLSearchParams(location.search).get('flow') ? 'sim' : ''))
  useEffect(() => {
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register('/sw.js').catch(() => console.warn('Офлайн-кеш недоступний'))
    }
  }, [])
  useLaunch(data ? undefined : document)
  if (
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone
  ) {
    location.replace('/play/')
    return null
  }
  function reset() {
    if (data) {
      sessionStorage.removeItem('mars.sign.' + data.initial.field?.id)
      sessionStorage.removeItem(simulationKey(id, data.initial.session, false))
      sessionStorage.removeItem('mars.v5.tactical')
      sessionStorage.removeItem('mars.v5.layouts.1')
    }
    sessionStorage.removeItem('mars.pilot.v5-sim')
    location.reload()
  }
  if (!data)
    return (
      <div className="bench">
        Не вдалося відкрити симулятор. <button onClick={reset}>Скинути симулятор</button>
        <a href="/play/">Вхід у гру</a>
      </div>
    )
  const { initial, storage, game } = data
  const preview: Preview = {
    storage,
    initial,
    connected,
    controls: () => show('sim'),
    frame: (screen) => <StageFrame {...screen} panel={panel} show={show} reset={reset} signal={signal} />
  }
  return (
    <LiveSector
      game={game}
      library={() => location.assign('/play/')}
      offline="Симулятор"
      preview={preview}
      complete={async () => reset()}
      enterLab={preview.controls}
    />
  )
}

function StageFrame({
  phone,
  state,
  game,
  route,
  read,
  update,
  reset,
  signal,
  panel,
  show,
  call
}: Screen & {
  panel: string
  show: (p: string) => void
  reset: () => void
  signal: (on: boolean) => void
}) {
  const [width, size] = useState(0)
  const [landscape, rotate] = useState(false)
  const [pinned, pin] = useState(false)
  const viewport = useRef<HTMLDivElement>(null)
  const [room, measure] = useState<[number, number]>([390, 844])
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => e && measure([e.contentRect.width, e.contentRect.height]))
    observer.observe(viewport.current!)
    return () => observer.disconnect()
  }, [])
  const w = width || 390
  const h = ({ 320: 568, 375: 667, 390: 844, 430: 932 } as Record<number, number>)[w] ?? 844
  const [x, y] = landscape ? [h, w] : [w, h]
  const scale = Math.min(1, room[0] / x, room[1] / y)
  const style = width
    ? { width: x, height: y, transform: 'scale(' + scale + ')' }
    : {
        width: Math.min(room[0], Math.max(landscape ? 560 : 320, Math.round(x * scale))),
        height: Math.min(room[1], Math.max(landscape ? 320 : 540, Math.round(y * scale)))
      }
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') show('')
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [show])
  const open = (target: string) => {
    show('')
    route(target)
  }
  const toggle = (to: string) => show(panel === to ? '' : to)
  return (
    <main className="bench" data-panel={panel}>
      <header>
        <button onClick={() => toggle('lab')}>КПК v5</button>
        <a href="/play/">Вхід у гру</a>
        <button onClick={() => toggle('sim')}>Симулятор</button>
      </header>
      <div className="workbench">
        {labSidebar({ width, size, show, landscape, rotate, viewport, state, update, open, call })}
        <div ref={viewport} id="preview">
          <div id="phone" style={style} data-wide={landscape}>
            {phone}
          </div>
        </div>
        <aside id="sim" className="labControls" data-view="lab">
          <button className="pin" aria-pressed={pinned} onClick={() => pin(!pinned)}>
            Залишати відкритим · {pinned ? 'Так' : 'Ні'}
          </button>
          <h2>Симулятор</h2>
          <LabControls
            source={state}
            game={game}
            exit={reset}
            shared={{
              update,
              signal,
              scan: () => open('scan'),
              read: (code) => {
                show('')
                read(code)
              },
              reveal: () => {
                if (!pinned) show('')
              }
            }}
          />
        </aside>
      </div>
    </main>
  )
}

function labSidebar({
  width,
  size,
  show,
  landscape,
  rotate,
  viewport,
  state,
  update,
  open,
  call
}: {
  width: number
  size: React.Dispatch<React.SetStateAction<number>>
  show: (p: string) => void
  landscape: boolean
  rotate: React.Dispatch<React.SetStateAction<boolean>>
  viewport: React.RefObject<HTMLDivElement | null>
  state: import('../../../packages/game-domain/field').FieldState
  update: Update
  open: (target: string) => void
  call: string
}) {
  return (
    <aside id="lab">
      <small>М.А.Р.С.　 /　V5</small>
      <h2>Майстерня КПК</h2>
      <div className="sizes">
        {[0, 320, 375, 390, 430].map((n) => (
          <button
            key={n}
            aria-pressed={n === width}
            onClick={() => {
              size(n)
              show('')
            }}
          >
            {n || 'Авто'}
          </button>
        ))}
      </div>
      <button
        className="rotate"
        aria-pressed={landscape}
        onClick={() => {
          rotate(!landscape)
          show('')
        }}
      >
        Альбомний режим
      </button>
      <button
        onClick={() => {
          viewport.current?.querySelector('iframe')?.dispatchEvent(new Event('preview-tactical'))
          show('')
        }}
      >
        Тактичний режим
      </button>
      <h2>Фракція</h2>
      <div className="labGrid">
        {teams.slice(1).map((name, i) => (
          <button
            key={name}
            disabled={!!state.dead}
            aria-pressed={state.faction === i + 1}
            onClick={() => {
              update((d) => {
                d.faction = i + 1
                clearLeadership(d)
              })
              open('home')
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <h2>Доступ</h2>
      <div className="labGrid">
        <button onClick={() => open('organizer')} disabled={!!state.dead}>
          Майстер гри
        </button>
        <button onClick={() => open('ranking')} disabled={!!state.dead}>
          Рейтинг
        </button>
        {(state.leader || state.deputy) && (
          <button disabled={!!state.dead} onClick={() => open('leader')}>
            Керування фракцією
          </button>
        )}
        {state.trader && (
          <button disabled={!!state.dead} onClick={() => open('merchant')}>
            Торгівля
          </button>
        )}
      </div>
      <h2>Перевірити</h2>
      <div className="labGrid">
        {Object.entries({
          quest: 'Завдання',
          journal: 'Журнал',
          wallet: 'Гаманець',
          equipment: 'Спорядження',
          awards: 'Досягнення',
          timeline: 'Хронологія',
          profile: 'Профіль',
          scan: 'Сканер'
        }).map(([key, label]) => (
          <button disabled={!!state.dead} key={key} onClick={() => open(key)}>
            {label}
          </button>
        ))}
      </div>
      <a href="/guide/">Покроковий огляд ›</a>
      <p>Тестовий персонаж · {call}. Зміни діють лише в цій вкладці.</p>
    </aside>
  )
}
