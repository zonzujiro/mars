import { medicine } from '../domain/items'
import { trigger } from '../domain/emissions'
import { equip, suits, type Suit } from '../domain/equipment'
import { useState } from 'react'
import { PlayerID } from './Commerce'
import { Scanner } from '../scanner'
import { advance, eligible, log, remaining, teams, zones, zoneLabels, type FieldState } from '../domain/field'
import type { Update } from '../domain/fieldState'
export type { Update } from '../domain/fieldState'
export const clock = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
export function Training({ state, team, update }: { state: FieldState; team: number; update: Update }) {
  return (
    <details className="practice">
      <summary>Тренування · {zoneLabels[state.zone]}</summary>
      {state.schedule === null ? (
        <label>
          Швидкість
          <select
            aria-label="Швидкість"
            value={state.speed}
            onChange={(e) => {
              const v = Number(e.target.value)
              update((s) => {
                s.speed = v
              })
            }}
          >
            {[1, 10, 60].map((n) => (
              <option value={n} key={n}>
                {n}×
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p>Місцевий час · 1×</p>
      )}
      <label>
        Зона
        <select
          aria-label="Зона"
          value={state.zone}
          onChange={(e) => {
            const z = zones[e.target.selectedIndex]
            update((s) => {
              s.zone = z
              log(s, 'Зона · ' + zoneLabels[z])
            })
          }}
        >
          {zones.map((z) => (
            <option key={z} value={z}>
              {zoneLabels[z]}
            </option>
          ))}
        </select>
      </label>
      {!state.dead && (
        <label>
          Костюм
          <select
            value=""
            onChange={(e) => {
              const k = e.target.value as Suit
              update((s) => equip(s, k))
            }}
          >
            <option disabled value="">
              Обрати костюм
            </option>
            {Object.entries(suits).map(([id, d]) => (
              <option value={id} key={id}>
                {d.name} · {d.price} ₴
              </option>
            ))}
          </select>
        </label>
      )}
      {!state.dead && (
        <button
          onClick={() =>
            update((d) => {
              medicine(d, 'ANABIO', true)
            })
          }
        >
          Тест покупки · анабіотик ({state.reserve})
        </button>
      )}
      {state.schedule === null && (
        <div className="jumps">
          {[1, 60, 90, 900].map((n) => (
            <button key={n} onClick={() => update((s) => advance(s, team, n))}>
              +{clock(n)}
            </button>
          ))}
        </div>
      )}
      {!state.dead && (
        <button
          disabled={state.storm > 0}
          onClick={() =>
            update((s) => {
              trigger(s)
              s.safe = false
              log(s, 'Оголошено викид')
            })
          }
        >
          Оголосити викид
        </button>
      )}
    </details>
  )
}
export function Recovery({
  state: s,
  update,
  team,
  read,
  notice
}: {
  state: FieldState
  update: Update
  team: number
  read: (code: string) => void
  notice: string
}) {
  const [scan, show] = useState(false)
  const time = remaining(s)
  const zombie = s.dead === 'Викид' && !s.revival
  return (
    <section className="recovery" aria-label="Відродження">
      <small>СИГНАЛ КПК　/　{teams[team]}</small>
      <h1>{s.revival ? 'Відродження' : zombie ? 'Ви зомбовані' : 'Ви загинули'}</h1>
      <p>{s.dead}</p>
      {s.revival ? (
        <>
          <strong>{clock(Math.max(0, s.revival - s.time))}</strong>
          <p>Дочекайтеся відродження на базі.</p>
        </>
      ) : time ? (
        <>
          <strong>{clock(time)}</strong>
          <p>Напарник може підняти вас армійською аптечкою.</p>
          {notice && <p role="alert">{notice}</p>}
          {scan ? (
            <>
              <Scanner read={read} />
              <button onClick={() => show(false)}>Скасувати</button>
            </>
          ) : (
            <button className="primary" onClick={() => show(true)}>
              Сканувати аптечку
            </button>
          )}
        </>
      ) : (
        <>
          <p>
            Ідіть до маяка бази ·{' '}
            {zones
              .filter((z) => eligible(team, z))
              .map((z) => zoneLabels[z])
              .join(' / ')}
            . Час відродження — 15 хв.
          </p>
          {zombie && (
            <ul>
              <li>Шкандибайте, гарчіть і не розмовляйте.</li>
              <li>
                Атакуйте зустрічних ігровою зброєю від стегна. Після влучання лежіть 30 с і забудьте ціль.
              </li>
              <li>
                За 20 м до бази припиніть вогонь. Не торгуйте, не підбирайте речей і не користуйтеся рацією.
              </li>
            </ul>
          )}
        </>
      )}
      {!time && (
        <details onToggle={(e) => show(e.currentTarget.open)}>
          <summary>Сканувати запис або команду</summary>
          {scan && <Scanner read={read} />}
          {notice && <p role="status">{notice}</p>}
        </details>
      )}
      <details>
        <summary>Мій ID · {s.id}</summary>
        <PlayerID state={s} update={update} />
      </details>
    </section>
  )
}
