import { Recording } from './Recording'
import { eventTime } from './eventTime'
import { tracked, stories, records, markHeard } from '../domain/missions'
import { useState } from 'react'
import { device } from '../infrastructure/eventSync'
import { issue } from '../domain/exchange'
import type { FieldState } from '../domain/field'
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
  selected
}: {
  s: FieldState
  game: Game
  team: number
  update: Update
  call?: string
  tasks?: boolean
  selected?: string
}) {
  const [filter, set] = useState(''),
    [qr, show] = useState('')
  const entries = records(game).filter((n) => s.copies.includes(n.id) || s.notes.includes(n.code))
  entries.sort((a, b) => (s.acquired[b.id] ?? 0) - (s.acquired[a.id] ?? 0))
  const heard = (id: string) => s.heard.includes(id)
  const faction = stories(game, team)
  const missions = (game.field?.missions ?? []).filter((m) => s.steps[m.id] !== undefined)
  return (
    <>
      {tasks && faction.map((m) => <p key={m.id}>Завдання фракції · {m.title}</p>)}
      {tasks && !missions.length && <p>Скануйте QR завдання, щоб почати</p>}
      {tasks &&
        missions.map((m) => {
          const step = s.steps[m.id]
          return (
            <details key={m.id} open={tracked(s, game)?.id === m.id}>
              <summary>
                {m.title} · {step}/{m.steps.length}
              </summary>
              {m.issuer && <p>{m.issuer}</p>}
              {m.narrative && <p>{m.narrative}</p>}
              {s.accepted[m.id] !== undefined && <small>Отримано · {eventTime(s.accepted[m.id])}</small>}
              {step === m.steps.length ? (
                <p>
                  Виконано · {m.reward} ₴ · {m.prop}
                </p>
              ) : (
                <>
                  <p>
                    {m.steps[step]} · {game.field?.splitShops?m.shop:'Торговець'} · {m.reward} ₴
                    {step === m.steps.length - 1 && m.prop && (
                      <small> · Заберіть у торговця · {m.prop}</small>
                    )}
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
                            value = await issue(d, game, { kind: 'HAND', call, item: m.id }, await device(d))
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
        })}
      {!tasks && entries.length > 0 && (
        <>
          <select aria-label="Тип запису" value={filter} onChange={(e) => set(e.target.value)}>
            <option value="">Усі</option>
            <option value="message">Повідомлення</option>
            <option value="document">Документи</option>
            <option value="audio">Аудіо</option>
          </select>
          {entries
            .filter((n) => !filter || filter === n.type)
            .map((n) => (
              <details
                data-record=""
                open={selected === n.id || undefined}
                key={n.id}
                onToggle={(e) => {
                  if (!e.currentTarget.open) {
                    e.currentTarget.querySelector('audio')?.pause()
                    show((current) => (current.startsWith(n.id + '|') ? '' : current))
                  }
                  if (e.currentTarget.open)
                    e.currentTarget.parentElement
                      ?.querySelectorAll<HTMLDetailsElement>('details[data-record][open]')
                      .forEach((el) => {
                        if (el !== e.currentTarget) el.open = false
                      })
                  if (e.currentTarget.open && !s.read.includes(n.id))
                    update((d) => {
                      d.read = [...new Set([...d.read, n.id])]
                    })
                }}
              >
                <summary>
                  {s.read.includes(n.id) ? '' : '● '}
                  {n.title}
                  <span className="excerpt">{n.type === 'audio' ? 'Аудіозапис' : n.text}</span>
                </summary>
                <small>
                  {s.copies.includes(n.id) ? 'Від гравця' : 'Знахідка'}{' '}
                  {s.acquired[n.id] !== undefined && '· ' + s.acquired[n.id] + ' с'}
                </small>
                <p>{n.text}</p>
                {n.id === '@map' && <img style={{ maxWidth: '100%' }} src={game.map} alt={n.title} />}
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
                {qr.startsWith(n.id + '|') ? (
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
                )}
              </details>
            ))}
        </>
      )}
    </>
  )
}
