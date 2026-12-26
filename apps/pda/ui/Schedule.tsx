import type { EventTime } from '../../../packages/game-domain/fieldState'
import { asyncAction } from './asyncAction'
import { seal } from '../../../packages/game-domain/operations'
import type { Signer } from '../../../packages/game-domain/exchange'
import { sendPacket } from '../infrastructure/eventSync'
import { useState, useRef } from 'react'
import {
  nextEmission,
  applySchedule,
  defaultThresholds,
  validThresholds,
  validSchedule
} from '../../../packages/game-domain/emissions'
import type { FieldState } from '../../../packages/game-domain/field'
import type { Update } from '../../../packages/game-domain/fieldState'
const hhmm = (m: number) => [Math.floor(m / 60), m % 60].map((n) => String(n).padStart(2, '0')).join(':')
const labels = [
  'Аномалія · слабка',
  'Аномалія · середня',
  'Аномалія · контакт',
  'Радіація · слабка',
  'Радіація · середня',
  'Радіація · центр',
  'База й укриття'
]
export function Schedule({
  state,
  update,
  training = false,
  publication
}: {
  state: FieldState
  update: Update
  publication?: { event: string; release: number; service: string; key: Signer }
  training?: boolean
}) {
  const next = nextEmission(state)
  const [rows, set] = useState(state.schedule ?? [])
  const [levels, change] = useState(state.thresholds)
  const [pending, busy] = useState(false)
  const [draft, preview] = useState('')
  const [baseline, base] = useState(state.configVersion)
  const stale = state.configVersion > baseline
  const makeCandidate = () => {
    const candidate =
      publication && !stale
        ? JSON.stringify({
            version: state.configVersion + 1,
            release: publication.release,
            schedule: rows,
            thresholds: levels,
            clock: 'local'
          })
        : ''
    return candidate
  }
  const candidate = makeCandidate()
  const [message, say] = useState('')
  const revision = useRef(0)
  function edit() {
    revision.current++
    say('')
    preview('')
  }
  return (
    <details className="practice" onInput={edit}>
      <summary>{publication ? 'Розклад · публікація' : 'Майстер гри · локальні налаштування'}</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!validSchedule(rows) || !validThresholds(levels)) {
            say('Перевірте час, тривалість і пороги сигналу.')
            return
          }
          if (publication && stale) return
          if (publication && (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'publish') {
            preview(candidate)
            return
          }
          preview('')
          const saving = ++revision.current
          const sorted = [...rows].sort((a, b) => a.minute - b.minute)
          let saved = false
          update(
            (s) => {
              if (s.configVersion === state.configVersion) saved = applySchedule(s, sorted, levels)
            },
            () => {
              if (saving !== revision.current) return
              if (!saved) return say('Редакція змінилася. Перевірте розклад.')
              set(sorted)
              say('Збережено на цьому КПК · не опубліковано')
            }
          )
        }}
      >
        <fieldset disabled={pending} style={{ display: 'block', padding: 0, border: 0, minWidth: 0 }}>
          {scheduleStatus({ state, next })}
          <p>Місцевий час · 1× навіть із порожнім розкладом</p>
          {scheduleRow({ rows, set, edit })}
          {addEmission({ set, rows, edit })}
          {scheduleThresholds({ levels, change, edit })}
          {stale && publication && (
            <button
              type="button"
              onClick={() => {
                set(state.schedule ?? [])
                change(state.thresholds)
                base(state.configVersion)
                preview('')
                edit()
              }}
            >
              Є нова редакція · замінити чернетку даними КПК
            </button>
          )}
          <button disabled={pending || (!!publication && stale)} type="submit">
            Зберегти на КПК
          </button>
          {publication && (
            <>
              <button disabled={pending || stale} type="submit" value="publish">
                Переглянути зміни
              </button>
              <p>
                Версія гри {publication.release} ·{' '}
                {state.localSchedule
                  ? 'Лише на цьому КПК'
                  : state.configVersion
                    ? 'Опубліковано'
                    : 'Публікацію не підтверджено'}
                {state.configVersion > 0 && ' · Остання підтверджена редакція ' + state.configVersion}
              </p>
            </>
          )}
          {draft &&
            draft === candidate &&
            publication &&
            confirmSchedule({
              state,
              rows,
              levels,
              pending,
              publication,
              busy,
              say,
              draft,
              update,
              base,
              preview
            })}
        </fieldset>
        <p role="status">{message}</p>
      </form>
      {!publication && state.schedule && training && (
        <button
          onClick={() =>
            update((s) => {
              s.schedule = null
              s.speed = 10
              s.day = 0
              s.done = []
            })
          }
        >
          Повернути симуляцію · 10×
        </button>
      )}
    </details>
  )
}

function scheduleRow({
  rows,
  set,
  edit
}: {
  rows: EventTime[]
  set: React.Dispatch<React.SetStateAction<EventTime[]>>
  edit: () => void
}) {
  return rows.map((row, i) => (
    <fieldset key={i}>
      <label>
        Викид о
        <input
          type="time"
          required
          value={hhmm(row.minute)}
          onChange={(e) => {
            const [h, m] = e.target.value.split(':').map(Number)
            if (h === undefined || m === undefined) return
            set(rows.map((r, j) => (i === j ? { ...r, minute: h * 60 + m } : r)))
          }}
        />
      </label>
      <label>
        Тривалість, хв
        <input
          type="number"
          required
          min="1"
          step="1"
          value={row.seconds / 60 || ''}
          onChange={(e) =>
            set(rows.map((r, j) => (i === j ? { ...r, seconds: e.target.valueAsNumber * 60 } : r)))
          }
        />
      </label>
      <button
        type="button"
        onClick={() => {
          set(rows.filter((_, j) => i !== j))
          edit()
        }}
      >
        Видалити
      </button>
    </fieldset>
  ))
}
function scheduleThresholds({
  levels,
  change,
  edit
}: {
  levels: number[]
  change: React.Dispatch<React.SetStateAction<number[]>>
  edit: () => void
}) {
  return (
    <details>
      <summary>Пороги сигналу · дБм</summary>
      {levels.map((n, i) => (
        <label key={i}>
          {labels[i]}
          <input
            type="number"
            step="1"
            required
            value={Number.isFinite(n) ? n : ''}
            onChange={(e) => change(levels.map((v, j) => (j === i ? e.target.valueAsNumber : v)))}
          />
        </label>
      ))}
      <button
        type="button"
        onClick={() => {
          change(defaultThresholds)
          edit()
        }}
      >
        Стандартні пороги
      </button>
    </details>
  )
}
function confirmSchedule({
  state,
  rows,
  levels,
  pending,
  publication,
  busy,
  say,
  draft,
  update,
  base,
  preview
}: {
  state: import('../../../packages/game-domain/field').FieldState
  rows: EventTime[]
  levels: number[]
  pending: boolean
  publication: { event: string; release: number; service: string; key: Signer }
  busy: React.Dispatch<React.SetStateAction<boolean>>
  say: React.Dispatch<React.SetStateAction<string>>
  draft: string
  update: Update
  base: React.Dispatch<React.SetStateAction<number>>
  preview: React.Dispatch<React.SetStateAction<string>>
}) {
  return (
    <>
      <p>
        Редакція {state.configVersion + 1} ·{' '}
        {rows.map((r) => hhmm(r.minute) + ' · ' + r.seconds / 60 + ' хв').join(', ') || 'Без викидів'} ·
        Пороги {levels.join(', ')}
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={asyncAction(async () => {
          const { event, service, key } = publication
          busy(true)
          say('Очікуємо підтвердження…')
          try {
            const raw = await seal(
              {
                kind: 'CONFIG',
                item: draft,
                op: crypto.randomUUID(),
                event,
                issuer: key.publicKey,
                from: state.id
              },
              key.secret
            )
            const cfg = await sendPacket({ url: service + '/' + event + '/publish', raw })
            if (JSON.stringify(cfg) !== draft) throw Error()
            update((s) => {
              applySchedule(s, rows, levels, state.configVersion + 1)
            })
            base(state.configVersion + 1)
            preview('')
            say('Сервер підтвердив розклад. Отримання КПК та датчиками ще не підтверджено.')
          } catch {
            say('Без підтвердження. Повторіть або оновіть розклад через Налаштування і перевірте редакцію.')
          } finally {
            busy(false)
          }
        })}
      >
        Підтвердити публікацію
      </button>
    </>
  )
}

function scheduleStatus({
  state,
  next
}: {
  state: import('../../../packages/game-domain/field').FieldState
  next: EventTime | undefined
}) {
  return (
    <p>
      {state.storm > state.duration
        ? 'Викид через ' + (state.storm - state.duration) + ' с · ' + state.duration / 60 + ' хв'
        : state.storm > 0
          ? 'Викид триває · залишилося ' + Math.ceil(state.storm / 60) + ' хв'
          : next
            ? 'Наступний викид · ' + hhmm(next.minute) + ' · ' + next.seconds / 60 + ' хв'
            : state.schedule?.length
              ? 'Сьогодні викидів більше немає'
              : 'Викидів не задано'}
    </p>
  )
}
function addEmission({
  set,
  rows,
  edit
}: {
  set: React.Dispatch<React.SetStateAction<EventTime[]>>
  rows: EventTime[]
  edit: () => void
}) {
  return (
    <button
      type="button"
      onClick={() => {
        set([
          ...rows,
          {
            minute: Math.min(1439, rows.length ? Math.max(...rows.map((r) => r.minute)) + 30 : 720),
            seconds: 600
          }
        ])
        edit()
      }}
    >
      Додати викид
    </button>
  )
}
