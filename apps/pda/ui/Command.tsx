import { useState } from 'react'
import type { FieldState, Update } from '../../../packages/game-domain/fieldState'
import { type Operation, party } from '../../../packages/game-domain/operations'
import { controls, categories, removeMember } from '../../../packages/game-domain/command'
import { Code } from '../transfer'
import { device } from '../infrastructure/eventSync'
import { issue } from '../../../packages/game-domain/exchange'
import type { Game } from '../packages/files'

export function ShareMap({
  state,
  game,
  call,
  update
}: {
  state: FieldState
  game: Game
  call: string
  update: Update
}) {
  const [codes, setCodes] = useState<string[]>([]),
    [index, setIndex] = useState(0),
    [error, warn] = useState('')
  function share(all: boolean) {
    const list: string[] = []
    let error = ''
    update(
      async (d) => {
        const pins = d.pins.filter((p) => !p.order && (all || !p.source) && categories.includes(p.name))
        if (!pins.length) {
          error = 'Немає міток для передачі'
          return
        }
        const key = await device(d)
        async function part(rows: typeof pins): Promise<void> {
          try {
            list.push(
              await issue(
                d,
                game,
                {
                  kind: all ? 'FMP' : 'MRK',
                  team: d.faction,
                  call,
                  marks: rows.map((p) => [p.name, p.x, p.y, p.label || ''])
                },
                key
              )
            )
          } catch (e) {
            if (rows.length < 2 || (e as Error).message !== 'Забагато даних для QR') throw e
            const mid = Math.floor(rows.length / 2)
            await part(rows.slice(0, mid))
            await part(rows.slice(mid))
          }
        }
        try {
          for (let i = 0; i < pins.length; i += 12) await part(pins.slice(i, i + 12))
        } catch (e) {
          error = (e as Error).message
        }
      },
      () => {
        setIndex(0)
        setCodes(error ? [] : list)
        warn(error)
      }
    )
  }
  return (
    <>
      <h2>Обмін мітками</h2>
      {error && <p role="alert">{error}</p>}
      {codes[index] ? (
        <>
          <p>
            QR {index + 1} / {codes.length} · Зчитайте кожен код
          </p>
          <Code key={index} value={codes[index]} />
          {index > 0 && <button onClick={() => setIndex(index - 1)}>Попередній QR</button>}
          {index + 1 < codes.length && <button onClick={() => setIndex(index + 1)}>Наступний QR</button>}
          <button onClick={() => setCodes([])}>Закрити QR</button>
        </>
      ) : state.faction === 3 ? (
        <p>Для обміну вступіть до фракції.</p>
      ) : (
        <>
          <button onClick={() => share(false)}>Мої мітки · QR для лідера</button>
          {controls(state) && <button onClick={() => share(true)}>Мапа фракції · QR для бійців</button>}
        </>
      )}
    </>
  )
}
export function Roster({
  syncStatus,
  online,
  s,
  send,
  update,
  show,
  pay,
  place,
  locate,
  draft,
  write,
  share
}: {
  online: boolean
  syncStatus?: string | undefined
  s: FieldState
  send: (o: Operation) => void
  update: Update
  show: (v: string) => void
  pay: (id: string, call: string) => void
  place: () => void
  locate: (pos: number[]) => void
  draft: { text: string; pos?: number[] }
  write: (d: { text: string; pos?: number[] }) => void
  share: () => void
}) {
  const members = s.rosterTeam === s.faction ? s.roster.filter((m) => !m.removed) : []
  const [confirm, ask] = useState('')
  return (
    <>
      <details>
        <summary>Склад фракції · {members.filter((m) => !m.out).length}</summary>
        {online && (
          <>
            <button
              onClick={() =>
                update((d) => {
                  d.dispatchId = crypto.randomUUID()
                })
              }
            >
              Синхронізувати
            </button>
            <p role="status">
              {syncStatus || 'Очікуємо зв’язку'}
              {!!s.refreshed && ' · ' + new Date(s.refreshed).toLocaleTimeString('uk-UA')}
              {s.roster.some((m) => m.changed) && ' · Є незбережені на сервері зміни'}
            </p>
          </>
        )}
        {members.map((m) => (
          <details key={m.id}>
            <summary>
              {party(m.id, m.call)}
              {m.out ? ' · Виключено' : m.deputy ? ' · Заступник' : ''}
            </summary>
            {m.at && <small>Додано · {new Date(m.at).toLocaleTimeString('uk-UA')}</small>}
            {m.last && <button onClick={() => show(m.last!)}>Повторити QR</button>}
            {!m.out && <button onClick={() => pay(m.id, m.call)}>Переказати учаснику</button>}
            {!!s.leader &&
              !m.out &&
              (m.key ? (
                <>
                  <button
                    onClick={() =>
                      send({
                        kind: 'DEP',
                        to: m.id,
                        key: m.key,
                        team: s.faction,
                        item: m.deputy ? 'off' : 'on'
                      })
                    }
                  >
                    {m.deputy ? 'Зняти заступника' : 'Призначити заступником'}
                  </button>
                  <button
                    className="danger"
                    onClick={() => {
                      if (confirm === m.id) {
                        ask('')
                        send({ kind: 'KICK', to: m.id, key: m.key, team: s.faction })
                      } else ask(m.id)
                    }}
                  >
                    {confirm === m.id ? 'Підтвердити виключення' : 'Виключити з фракції'}
                  </button>
                  {confirm === m.id && <button onClick={() => ask('')}>Скасувати</button>}
                </>
              ) : (
                <p>Зчитайте повний ID учасника для керування роллю.</p>
              ))}
            <button
              onClick={() =>
                update((d) => {
                  removeMember(d, m.id, online)
                })
              }
            >
              Прибрати лише зі списку
            </button>
          </details>
        ))}
      </details>
      <details open={!!draft.pos || !!draft.text}>
        <summary>Накази фракції</summary>
        <textarea
          aria-label="Текст наказу"
          placeholder="Текст наказу"
          maxLength={160}
          value={draft.text}
          onChange={(e) => write({ ...draft, text: e.target.value })}
        />
        <button onClick={place}>Обрати місце на мапі</button>
        {draft.pos && (
          <button onClick={() => write({ text: draft.text })}>
            Прибрати місце · {draft.pos.map((n) => n.toFixed(1)).join(' / ')}
          </button>
        )}
        <button
          disabled={!draft.text.trim()}
          onClick={() =>
            send({
              kind: 'ORD',
              team: s.faction,
              item: draft.text.trim(),
              ...(draft.pos ? { pos: draft.pos } : {})
            })
          }
        >
          Створити QR наказу
        </button>
        {s.sentOrders
          .filter((o) => o.team === s.faction)
          .map((o) => (
            <div key={o.id}>
              {o.code ? (
                <button onClick={() => show(o.code ?? '')}>{o.text} · QR</button>
              ) : (
                <span>{o.text}</span>
              )}
              {o.pos && <button onClick={() => locate(o.pos!)}>Показати на мапі</button>}
            </div>
          ))}
      </details>
      <button onClick={share}>Передати мапу фракції</button>
    </>
  )
}
