import { asyncAction } from './asyncAction'
import { useState, useRef } from 'react'
import type { Info } from '../../../packages/contracts/package'
import type { Signer } from '../../../packages/game-domain/exchange'
import { cardItems, printCard } from '../../../packages/game-domain/cards'
import { Code } from '../transfer'

export function PrintCards({ game, signer }: { game: Info; signer: Signer }) {
  const [item, select] = useState('MED50'),
    [serial, set] = useState(''),
    [code, show] = useState(''),
    [error, warn] = useState('')
  const [repeat, setRepeat] = useState(false)
  const [ready, loaded] = useState(false)
  const generation = useRef(0)
  function clear() {
    loaded(false)
    generation.current++
    show('')
    warn('')
  }
  return (
    <details>
      <summary>Друковані картки</summary>
      <label>
        <input
          type="checkbox"
          checked={repeat}
          onChange={(e) => {
            clear()
            setRepeat(e.target.checked)
          }}
        />{' '}
        Багаторазова картка торговця
      </label>
      <label>
        Предмет
        <select
          value={item}
          onChange={(e) => {
            clear()
            select(e.target.value)
          }}
        >
          {cardItems.map((c) => (
            <option key={c.item} value={c.item}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Номер картки
        <input
          maxLength={40}
          placeholder="T1-0001"
          value={serial}
          onChange={(e) => {
            clear()
            set(e.target.value.toUpperCase())
          }}
        />
      </label>
      <small>
        Латинські літери, цифри й дефіс. Для перевірки без витрати додайте TEST- на початку. Повторний номер
        того ж предмета дає ту саму картку.
      </small>
      <button
        disabled={!serial.trim()}
        onClick={asyncAction(async () => {
          clear()
          const id = generation.current
          try {
            const value = await printCard(game, signer, item, serial, repeat)
            if (id === generation.current) show(value)
          } catch (e) {
            if (id === generation.current) warn((e as Error).message)
          }
        })}
      >
        Створити підписану картку
      </button>
      {error && <p role="alert">{error}</p>}
      {code && (
        <div className="printedCard" onLoad={() => loaded(true)}>
          <p>
            {/(^|-)TEST/.test(serial.trim()) ? 'Пробна картка · ' : ''}
            {repeat ? 'Багаторазова · ' : ''}
            {cardItems.find((c) => c.item === item)?.name} · {serial}
          </p>
          <Code value={code} />
          <button
            disabled={!ready}
            onClick={(e) => {
              const image = e.currentTarget.parentElement?.querySelector('img')
              if (!image) return
              const a = document.createElement('a')
              a.href = image.src
              a.download =
                'MARS-' + item.replace(':', '-') + '-' + serial.trim() + (repeat ? '-REUSE' : '') + '.png'
              a.click()
            }}
          >
            Зберегти QR · PNG
          </button>
        </div>
      )}
    </details>
  )
}
