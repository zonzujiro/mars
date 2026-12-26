import type { Mission } from '../../../packages/contracts/content'
import { Recording } from './Recording'
import { eventTime } from './eventTime'
import { tracked, stories, journalFeed, markHeard, markRead } from '../../../packages/game-domain/missions'
import { useEffectEvent, useState, useRef, useLayoutEffect } from 'react'
import { device } from '../infrastructure/eventSync'
import { issue } from '../../../packages/game-domain/exchange'
import type { FieldState } from '../../../packages/game-domain/field'
import type { Game } from '../packages/files'
import type { Update } from './Survival'
import { Code } from '../transfer'
export function Journal({
  s,
  game,
  team,
  update,
  call,
  tasks,
  locate,
  selected
}: {
  s: FieldState
  game: Game
  team: number
  update: Update
  call?: string
  tasks?: boolean
  locate?: (pos: number[]) => void
  selected?: string
}) {
  const [filter, set] = useState(''),
    [qr, show] = useState('')
  // Keep the browsing order stable while an entry is being read.
  const [snapshot, freeze] = useState(s.read)
  const feed = journalFeed(s, game, snapshot)
  const entries = feed.filter((n) => !filter || filter === n.type)
  const list = useRef<HTMLDivElement>(null)
  const open = (index: number) => {
    const el = list.current?.querySelectorAll<HTMLDetailsElement>('details[data-record]')[index]
    if (!el) return
    // Toggle events are queued. Retire the old controls before exposing the new ones.
    list.current?.querySelectorAll<HTMLDetailsElement>('details[data-record][open]').forEach((other) => {
      if (other !== el) other.open = false
    })
    el.open = true
    el.querySelector('summary')?.focus({ preventScroll: true })
    el.scrollIntoView({ block: 'nearest' })
  }
  const openSelected = useEffectEvent(() => open(entries.findIndex((n) => n.id === selected)))
  useLayoutEffect(() => {
    if (!selected) return
    // The instrument resets panel scroll on navigation, before the next frame.
    const frame = requestAnimationFrame(openSelected)
    return () => cancelAnimationFrame(frame)
  }, [selected])
  const heard = (id: string) => s.heard.includes(id)
  const faction = stories(game, team)
  const missions = faction.filter((m) => s.steps[m.id] !== undefined)
  return (
    <>
      {tasks && faction.map((m) => <p key={m.id}>Завдання фракції · {m.title}</p>)}
      {tasks && !missions.length && <p>Скануйте QR завдання, щоб почати</p>}
      {tasks && missionRow({ missions, s, game, update, call, show, qr })}
      {!tasks && !feed.length && <p>Поки немає знахідок.</p>}
      {!tasks &&
        feed.length > 0 &&
        renderFeed({
          list,
          filter,
          set,
          show,
          freeze,
          s,
          feed,
          entries,
          update,
          open,
          locate,
          game,
          heard,
          qr
        })}
    </>
  )
}

function missionRow({
  missions,
  s,
  game,
  update,
  call,
  show,
  qr
}: {
  missions: Mission[]
  s: import('../../../packages/game-domain/field').FieldState
  game: Game
  update: Update
  call: string | undefined
  show: React.Dispatch<React.SetStateAction<string>>
  qr: string
}) {
  return missions.map((m) => {
    const step = s.steps[m.id]
    if (step === undefined) return null
    const accepted = s.accepted[m.id]
    return (
      <details key={m.id} open={tracked(s, game)?.id === m.id}>
        <summary>
          {m.title} · Етап {Math.min(step + 1, m.steps.length)}
        </summary>
        {m.issuer && <p>{m.issuer}</p>}
        {m.narrative && <p>{m.narrative}</p>}
        {accepted !== undefined && <small>Отримано · {eventTime(accepted)}</small>}
        {step === m.steps.length ? (
          <p>
            Виконано · {m.reward} ₴ · {m.prop}
          </p>
        ) : (
          <>
            <p>
              {m.steps[step]} · {game.field?.splitShops ? m.shop : 'Торговець'} · {m.reward} ₴
              {step === m.steps.length - 1 && m.prop && <small> · Заберіть у торговця · {m.prop}</small>}
            </p>
            <button
              onClick={() =>
                update((d) => {
                  d.tracked = m.id
                })
              }
            >
              {tracked(s, game)?.id === m.id ? 'Відстежується' : 'Відстежувати'}
            </button>
            {step === m.steps.length - 1 && (
              <button
                onClick={() => {
                  let value = ''
                  update(
                    async (d) => {
                      value = await issue(
                        d,
                        game,
                        { kind: 'HAND', ...(call !== undefined ? { call } : {}), item: m.id },
                        await device(d)
                      )
                    },
                    () => show(m.id + '|' + value)
                  )
                }}
              >
                Здати завдання
              </button>
            )}
          </>
        )}
        {step > 0 && (
          <ol>
            {m.steps.slice(0, step).map((name, i) => (
              <li key={i}>Виконано · {name}</li>
            ))}
          </ol>
        )}
        {qr && qr.startsWith(m.id + '|') && (
          <>
            <Code value={qr.slice(m.id.length + 1)} />
            <button onClick={() => show('')}>Закрити QR</button>
          </>
        )}
      </details>
    )
  })
}
function renderFeed({
  list,
  filter,
  set,
  show,
  freeze,
  s,
  feed,
  entries,
  update,
  open,
  locate,
  game,
  heard,
  qr
}: {
  list: React.RefObject<HTMLDivElement | null>
  filter: string
  set: React.Dispatch<React.SetStateAction<string>>
  show: React.Dispatch<React.SetStateAction<string>>
  freeze: React.Dispatch<React.SetStateAction<string[]>>
  s: import('../../../packages/game-domain/field').FieldState
  feed: ReturnType<typeof journalFeed>
  entries: ReturnType<typeof journalFeed>
  update: Update
  open: (index: number) => void
  locate: ((pos: number[]) => void) | undefined
  game: Game
  heard: (id: string) => boolean
  qr: string
}) {
  return (
    <div ref={list}>
      {feedFilter({ filter, set, show, freeze, s, feed })}
      {entries.map((n, i) => (
        <details
          data-record=""
          key={n.id}
          onToggle={(e) => {
            if (!e.currentTarget.open) {
              e.currentTarget.querySelector('audio')?.pause()
              if (!list.current?.querySelector('details[open]')) freeze(s.read)
              show((current) => (current.startsWith(n.id + '|') ? '' : current))
            }
            if (e.currentTarget.open)
              e.currentTarget.parentElement
                ?.querySelectorAll<HTMLDetailsElement>('details[data-record][open]')
                .forEach((el) => {
                  if (el !== e.currentTarget) el.open = false
                })
            if (e.currentTarget.open && !s.read.includes(n.id)) update((d) => markRead(d, n.id))
          }}
        >
          <summary>
            {!s.read.includes(n.id) && <strong>Нове · </strong>}
            {n.title}
            <span className="excerpt">{n.type === 'audio' ? 'Аудіозапис' : n.text}</span>
          </summary>
          <small>
            {n.type === 'order' ? 'Фракція' : s.copies.includes(n.id) ? 'Від гравця' : 'Знахідка'} ·{' '}
            {n.at > 1e10 ? new Date(n.at).toLocaleString('uk-UA') : eventTime(n.at / 1000)}
          </small>
          {entries.length > 1 && (
            <div className="jumps" style={{ alignItems: 'center' }}>
              <button aria-label="Попередній запис" disabled={!i} onClick={() => open(i - 1)}>
                ‹
              </button>
              <small style={{ whiteSpace: 'nowrap' }}>
                {i + 1} / {entries.length}
              </small>
              <button
                aria-label="Наступний запис"
                disabled={i === entries.length - 1}
                onClick={() => open(i + 1)}
              >
                ›
              </button>
            </div>
          )}
          {n.type === 'message' ? (
            n.text
              .split(/\n+/)
              .filter(Boolean)
              .map((line, j) => (
                <p
                  key={j}
                  style={{
                    background: '#ffffff10',
                    borderInlineStart: '2px solid var(--accent)',
                    padding: 10,
                    borderRadius: 6
                  }}
                >
                  {line}
                </p>
              ))
          ) : (
            <p style={{ whiteSpace: 'pre-line' }}>{n.text}</p>
          )}
          {n.pos && <button onClick={() => locate?.(n.pos!)}>Місце наказу на мапі</button>}
          {n.id === '@map' && <img style={{ maxWidth: '100%' }} src={game.map} alt={n.title} />}
          {n.type !== 'order' && n.image && (
            <img
              style={{ maxWidth: '100%', maxHeight: '28dvh', objectFit: 'contain' }}
              src={n.image}
              alt={n.title}
            />
          )}
          {n.type === 'audio' && (
            <>
              <Recording
                src={n.audio || game.audio}
                onPlaying={() =>
                  !s.copies.includes(n.id) && !heard(n.id) && update((d) => markHeard(d, game, n.id))
                }
              />
              {heard(n.id) && <small>Прослухано</small>}
            </>
          )}
          {n.type !== 'order' &&
            (qr.startsWith(n.id + '|') ? (
              <>
                <Code value={qr.slice(n.id.length + 1)} />
                <button onClick={() => show('')}>Закрити QR</button>
              </>
            ) : (
              <button
                disabled={!!s.dead}
                onClick={() => {
                  let value = ''
                  update(
                    async (d) => {
                      value = await issue(d, game, { kind: 'COPY', item: n.id }, await device(d))
                    },
                    () => show(n.id + '|' + value)
                  )
                }}
              >
                Передати через QR
              </button>
            ))}
        </details>
      ))}
    </div>
  )
}

function feedFilter({
  filter,
  set,
  show,
  freeze,
  s,
  feed
}: {
  filter: string
  set: React.Dispatch<React.SetStateAction<string>>
  show: React.Dispatch<React.SetStateAction<string>>
  freeze: React.Dispatch<React.SetStateAction<string[]>>
  s: import('../../../packages/game-domain/field').FieldState
  feed: ReturnType<typeof journalFeed>
}) {
  return (
    <select
      aria-label="Тип запису"
      value={filter}
      onChange={(e) => {
        set(e.target.value)
        show('')
        freeze(s.read)
      }}
    >
      <option value="">Усі · {feed.length}</option>
      {Object.entries({
        order: 'Накази',
        message: 'Повідомлення',
        document: 'Документи',
        audio: 'Аудіо'
      }).map(([type, label]) => {
        const count = feed.filter((n) => n.type === type).length
        return count ? (
          <option key={type} value={type}>
            {label} · {count}
          </option>
        ) : null
      })}
    </select>
  )
}
