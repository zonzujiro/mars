import { useState } from 'react'
import { publishMap, type Feature } from '../domain/mapRevision'
import type { FieldState, Update } from '../domain/fieldState'
import type { Game } from '../packages/files'
import type { Signer } from '../domain/operations'
import { device } from '../infrastructure/eventSync'
import { Code } from '../transfer'
export function MapEditor({
  s,
  game,
  update,
  signer
}: {
  s: FieldState
  game: Game
  update: Update
  signer?: Signer
}) {
  const [sel, select] = useState(-1),
    [err, warn] = useState(''),
    [qr, show] = useState('')
  const [terrain, background] = useState(game.field?.mapImage)
  const [drag, move] = useState<Feature>()
  const list = s.mapDraft ?? s.mapObjects
  const item = drag ?? list[sel]
  function save(next: Feature[], index = sel) {
    if (next.length > 100) {
      warn('Забагато об’єктів')
      return
    }
    show('')
    warn('')
    update(
      (d) => {
        d.mapDraft = next
      },
      () => select(index)
    )
  }
  function edit(changes: Partial<Feature>) {
    show('')
    update((d) => {
      d.mapDraft = (d.mapDraft ?? d.mapObjects).map((v, i) => (i === sel ? { ...v, ...changes } : v))
    })
  }
  function add(building: boolean) {
    save(
      [
        ...list,
        { name: building ? '' : 'Мітка', x: 50, y: 50, w: building ? 14 : 0, h: building ? 8 : 0, angle: 0 }
      ],
      list.length
    )
  }
  const limit = (v: number) => Math.max(0, Math.min(100, Math.round(v * 10) / 10))
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && !terrain)
          e.currentTarget.ownerDocument.defaultView?.frameElement?.dispatchEvent(
            new CustomEvent('map-texture', { detail: background })
          )
      }}
    >
      <summary>
        Редактор мапи · {list.length}
        {s.mapDraft ? ' · Чернетка' : ''}
      </summary>
      <small>
        Додайте об’єкт, потім перетягніть його на мапі. QR замінює спільний шар. Особисті мітки залишаються.
      </small>
      <svg
        aria-label="Чернетка мапи"
        viewBox="0 0 300 400"
        style={{ width: '100%', height: 'auto', touchAction: 'none', background: '#18232a' }}
        onPointerMove={(e) => {
          if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return
          const r = e.currentTarget.getBoundingClientRect()
          move({
            ...drag,
            x: limit(((e.clientX - r.left) * 100) / r.width),
            y: limit(((e.clientY - r.top) * 100) / r.height)
          })
        }}
        onPointerCancel={() => move(undefined)}
        onPointerUp={() => {
          if (drag) {
            edit(drag)
            move(undefined)
          }
        }}
      >
        {terrain && <image href={terrain} width="300" height="400" preserveAspectRatio="none" />}
        {game.field?.markers?.map((m, i) => (
          <text
            key={i}
            stroke="#10212a"
            paintOrder="stroke"
            strokeWidth={3}
            fontSize={13}
            x={3 * m.x}
            y={4 * m.y}
            fill="white"
          >
            {m.name}
          </text>
        ))}
        {list.map((v, i) => {
          const f = i === sel && drag ? drag : v
          return (
            <g
              key={i}
              transform={'translate(' + f.x * 3 + ' ' + f.y * 4 + ')'}
              fill={sel === i ? '#ffb54c' : '#56d9df'}
              onPointerDown={(e) => {
                e.currentTarget.ownerSVGElement!.setPointerCapture(e.pointerId)
                select(i)
                move(v)
              }}
            >
              {f.w ? (
                <rect
                  x={-1.5 * f.w}
                  y={-2 * f.h}
                  width={3 * f.w}
                  height={4 * f.h}
                  transform={'rotate(' + f.angle + ')'}
                  fillOpacity={0.68}
                />
              ) : (
                <circle r={7} />
              )}
              <text y={-9} fontSize={12} textAnchor="middle">
                {f.name}
              </text>
            </g>
          )
        })}
      </svg>
      <button onClick={() => add(true)}>Додати будівлю</button>
      <button onClick={() => add(false)}>Додати спільну мітку</button>
      <select aria-label="Об’єкт" value={sel} onChange={(e) => select(+e.target.value)}>
        <option value="-1">Обрати об’єкт</option>
        {list.map((v, i) => (
          <option value={i} key={i}>
            {i + 1} · {v.name || 'Будівля'}
          </option>
        ))}
      </select>
      {item && (
        <div key={sel}>
          <label>
            Назва
            <input
              maxLength={24}
              defaultValue={item.name}
              onBlur={(e) => edit({ name: e.target.value.trim() || (item.w ? '' : 'Мітка') })}
            />
          </label>
          {item.w > 0 &&
            (['w', 'h', 'angle'] as const).map((k, i) => (
              <label key={k}>
                {['Ширина', 'Висота', 'Поворот'][i]} · {item[k]}
                <input
                  type="range"
                  min={i === 2 ? 0 : 1}
                  max={i === 2 ? 360 : 100}
                  value={item[k]}
                  onChange={(e) => edit({ [k]: +e.target.value })}
                />
              </label>
            ))}
          <button
            onClick={() =>
              save([...list, { ...item, x: limit(item.x + 4), y: limit(item.y + 4) }], list.length)
            }
          >
            Дублювати
          </button>
          <button
            onClick={() =>
              save(
                list.filter((_, i) => i !== sel),
                -1
              )
            }
          >
            Видалити об’єкт
          </button>
        </div>
      )}
      {s.mapDraft && (
        <button
          onClick={() =>
            update(
              (d) => {
                d.mapDraft = null
              },
              () => select(-1)
            )
          }
        >
          Відкинути чернетку
        </button>
      )}
      <button
        onClick={() => {
          let code = '',
            error = ''
          update(
            async (d) => {
              try {
                code = await publishMap(d, game, signer ?? (await device(d)))
              } catch (e) {
                error = (e as Error).message
              }
            },
            () => {
              show(code)
              warn(error)
            }
          )
        }}
      >
        Застосувати й показати QR мапи
      </button>
      {err && <p role="alert">{err}</p>}
      {qr && <Code value={qr} />}
    </details>
  )
}
