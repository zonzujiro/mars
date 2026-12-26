import { revivalDelay } from '../../../packages/game-domain/fieldState'
import { rehearse } from '../../../packages/game-domain/rehearsal'
import type { Info } from '../../../packages/contracts/package'
import { device } from '../infrastructure/eventSync'
import { medicine } from '../../../packages/game-domain/items'
import { trigger } from '../../../packages/game-domain/emissions'
import { equip, suits, type Suit } from '../../../packages/game-domain/equipment'
import { useState } from 'react'
import { PlayerID } from './Commerce'
import { Scanner } from '../scanner'
import {
  advance,
  eligible,
  log,
  remaining,
  teams,
  zones,
  zoneLabels,
  type FieldState
} from '../../../packages/game-domain/field'
import type { Update } from '../../../packages/game-domain/fieldState'
export type { Update } from '../../../packages/game-domain/fieldState'
export const clock = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
export function Training({
  state,
  team,
  update,
  game
}: {
  game: Info
  state: FieldState
  team: number
  update: Update
}) {
  const [message, tell] = useState('')
  const [reset, ask] = useState(false)
  if (!game.field?.training || game.field.service) return null
  function run(action: string) {
    let result = ''
    update(
      async (d) => {
        if (!d.publicKey) d.publicKey = (await device(d)).publicKey
        result = await rehearse(d, game, action)
      },
      () => {
        tell(result)
        ask(false)
      }
    )
  }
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
          value={state.zone === 'core' ? 'rad3' : state.zone}
          onChange={(e) => {
            const z = zones.find((zone) => zone === e.target.value)
            if (!z) return
            update((s) => {
              s.zone = z
              log(s, 'Зона · ' + zoneLabels[z])
            })
          }}
        >
          {zones
            .filter((z) => z !== 'core')
            .map((z) => (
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
              update((s) => {
                equip(s, k)
              })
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
      <h2>Навчальні дії</h2>
      {state.dead ? (
        <button onClick={() => run('rescue')}>Спробувати MED75</button>
      ) : (
        trainingActions({ run, game, state })
      )}
      <button onClick={() => run('ranking')}>Навчальний рейтинг</button>
      <p role="status">{message}</p>
      {reset ? (
        <>
          <p>
            Очистити стан, баланс, ролі, знахідки, завдання, спорядження, мітки, досягнення й розклад цього
            тренування? Профіль і фракція залишаться.
          </p>
          <button onClick={() => run('reset')}>Так, скинути тренування</button>
          <button onClick={() => ask(false)}>Скасувати</button>
        </>
      ) : (
        <button onClick={() => ask(true)}>Скинути тренування</button>
      )}
    </details>
  )
}
export function Recovery({
  call,
  state: s,
  update,
  team,
  read,
  resetScan,
  notice
}: {
  state: FieldState
  update: Update
  team: number
  read: (code: string) => void
  resetScan: () => void
  notice: string
  call: string
}) {
  const [scan, setScan] = useState<'kit' | 'command' | null>(null)
  function show(source: typeof scan) {
    resetScan()
    setScan(source)
  }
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
          <p>Напарник може підняти вас армійською або науковою аптечкою (15% здоров’я).</p>
          {!scan && notice && <p role="alert">{notice}</p>}
          {scan === 'kit' ? (
            <>
              <Scanner read={read} result={notice} onAgain={resetScan} />
              <button onClick={() => show(null)}>Скасувати</button>
            </>
          ) : (
            <button className="primary" onClick={() => show('kit')}>
              Сканувати аптечку або команду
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
            . Час відродження — {clock(revivalDelay(s))}.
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
        <details onToggle={(e) => show(e.currentTarget.open ? 'command' : null)}>
          <summary>Сканувати команду організатора</summary>
          {scan === 'command' && <Scanner read={read} result={notice} onAgain={resetScan} />}
        </details>
      )}
      <details>
        <summary>Мій ID · {s.id}</summary>
        <PlayerID call={call} state={s} update={update} />
      </details>
    </section>
  )
}

function trainingActions({
  run,
  game,
  state
}: {
  run: (action: string) => void
  game: Info
  state: import('../../../packages/game-domain/field').FieldState
}) {
  return (
    <>
      {Object.entries({
        fund: '+500 ₴',
        pay: 'Отримати переказ · 300 ₴',
        find: 'Наступна знахідка',
        trader: 'Роль торговця',
        plain: 'Скинути ролі',
        join: 'Запрошення до іншої фракції',
        award: 'Досягнення · Ветеран',
        die: 'Загинути'
      }).map(([action, label]) => (
        <button key={action} onClick={() => run(action)}>
          {label}
        </button>
      ))}
      {game.field?.missions?.map((m) => (
        <button key={m.id} onClick={() => run(m.id)}>
          {m.title} ·{' '}
          {state.steps[m.id] === undefined
            ? 'Отримати'
            : state.steps[m.id] === m.steps.length
              ? 'Виконано'
              : state.steps[m.id] === m.steps.length - 1
                ? 'Підтвердити у торговця'
                : 'Наступний етап'}
        </button>
      ))}
    </>
  )
}
