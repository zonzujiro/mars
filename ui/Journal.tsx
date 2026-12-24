import { tracked } from '../domain/missions'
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
  tasks
}: {
  s: FieldState
  game: Game
  team: number
  update: Update
  tasks?: boolean
}) {
  const [filter, set] = useState(''),
    [qr, show] = useState('')
  const entries = (game.field?.entries ?? []).filter((n) =>
    s.notes.includes('MARS:' + game.id + ':NOTE:' + n.id)
  )
  const missions = (game.field?.missions ?? []).filter(
    (m) =>
      s.steps[m.id] !== undefined &&
      (tasks ? m.id === tracked(s, game)?.id || !m.team || m.team === team : false)
  )
  return (
    <>
      {qr && (
        <>
          <Code value={qr} />
          <button onClick={() => show('')}>Закрити QR</button>
        </>
      )}
      {tasks && !missions.length && <p>Немає завдань</p>}
      {tasks &&
        missions.map((m) => {
          const step = s.steps[m.id]
          return (
            <details key={m.id} open={tracked(s, game)?.id === m.id}>
              <summary>
                {m.title} · {step}/{m.steps.length}
              </summary>
              {step === m.steps.length ? (
                <p>
                  Виконано · {m.reward} ₴ · {m.prop}
                </p>
              ) : (
                <>
                  <p>
                    {m.steps[step]} · {m.shop} · {m.reward} ₴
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
                            value = await issue(d, game, { kind: 'HAND', item: m.id }, await device(d))
                          },
                          () => show(value)
                        )
                      }}
                    >
                      Здати завдання
                    </button>
                  )}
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
                key={n.id}
                onToggle={(e) => {
                  if (e.currentTarget.open && !s.read.includes(n.id))
                    update((d) => {
                      d.read = [...new Set([...d.read, n.id])]
                    })
                }}
              >
                <summary>
                  {s.read.includes(n.id) ? '' : '● '}
                  {n.title}
                </summary>
                <p>{n.text}</p>
                {n.type === 'audio' && (
                  <>
                    <audio
                      controls
                      style={{ maxWidth: '100%' }}
                      src={n.audio || game.audio}
                      onPlay={() =>
                        update((d) => {
                          d.heard = [...new Set([...d.heard, n.id])]
                        })
                      }
                    />
                    {s.heard.includes(n.id) && 'Прослухано'}
                  </>
                )}
              </details>
            ))}
        </>
      )}
    </>
  )
}
