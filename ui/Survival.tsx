import { useState } from 'react'
import { Code } from '../transfer'
import { Scanner } from '../scanner'
import { advance, eligible, log, remaining, teams, zones, zoneLabels, type FieldState } from '../domain/field'
export type Update = (change: (s: FieldState) => void, after?: () => void) => void
export const clock = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
export function Training({ state, team, update }: { state: FieldState; team: number; update: Update }) {
  return (
    <details className="practice">
      <summary>Тренування · {zoneLabels[state.zone]}</summary>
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
      <div className="jumps">
        {[1, 60, 90, 900].map((n) => (
          <button key={n} onClick={() => update((s) => advance(s, team, n))}>
            +{clock(n)}
          </button>
        ))}
      </div>
      {!state.dead && (
        <button
          disabled={state.storm > 0}
          onClick={() =>
            update((s) => {
              s.storm = 930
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
  team,
  read,
  notice
}: {
  state: FieldState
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
      <details>
        <summary>Мій ID · {s.id}</summary>
        <Code value={'MARS:ID:1:' + s.id} />
      </details>
    </section>
  )
}
