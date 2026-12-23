import { useState } from 'react'
import { configure, defaultThresholds } from '../domain/emissions'
import type { FieldState } from '../domain/field'
import type { Update } from './Survival'
const hhmm = (m: number) => [Math.floor(m / 60), m % 60].map((n) => String(n).padStart(2, '0')).join(':')
const labels = [
  'Аномалія · слабка',
  'Аномалія · середня',
  'Аномалія · контакт',
  'Радіація · слабка',
  'Радіація · середня',
  'Радіація · сильна',
  'База й укриття'
]
export function Schedule({
  state,
  update,
  connected
}: {
  state: FieldState
  update: Update
  connected: boolean
}) {
  const [rows, set] = useState(state.schedule ?? [])
  const [levels, change] = useState(state.thresholds)
  const [message, say] = useState('')
  return (
    <details className="practice" onInput={() => say('')}>
      <summary>Майстер гри · локальні налаштування</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          update(
            (s) => {
              configure(s, rows, levels)
            },
            () => say('Збережено на цьому КПК · не опубліковано')
          )
        }}
      >
        <p>Місцевий час · 1× навіть із порожнім розкладом</p>
        {rows.map((row, i) => (
          <fieldset key={i}>
            <label>
              Викид о
              <input
                type="time"
                required
                value={hhmm(row.minute)}
                onChange={(e) => {
                  const [h, m] = e.target.value.split(':').map(Number)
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
                say('')
              }}
            >
              Видалити
            </button>
          </fieldset>
        ))}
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
            say('')
          }}
        >
          Додати викид
        </button>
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
              say('')
            }}
          >
            Стандартні пороги
          </button>
        </details>
        <button type="submit">Зберегти на КПК</button>
        <p role="status">{message}</p>
      </form>
      {state.schedule && !connected && (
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
