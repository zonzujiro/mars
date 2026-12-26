import { record } from '../../../packages/contracts/input.ts'
import { asyncAction } from './asyncAction'
import { useState } from 'react'
import { publishMap, signMap, type Feature } from '../../../packages/game-domain/mapRevision'
import type { FieldState, Update } from '../../../packages/game-domain/fieldState'
import type { Game } from '../packages/files'
import type { Signer } from '../../../packages/game-domain/operations'
import { device, sendPacket } from '../infrastructure/eventSync'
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
  signer?: Signer | undefined
}) {
  const [sel, select] = useState(-1),
    [err, warn] = useState(''),
    [qr, show] = useState('')
  const [terrain, background] = useState(game.field?.mapImage)
  const [drag, move] = useState<Feature>()
  const [preview, review] = useState('')
  const [sending, busy] = useState(false)
  const [notice, tell] = useState('')
  const list = s.mapDraft ?? s.mapObjects
  const draft = JSON.stringify([s.mapVersion, list])
  const item = drag ?? list[sel]
  function save(next: Feature[], index = sel) {
    review('')
    tell('')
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
    review('')
    tell('')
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
      <fieldset
        disabled={sending}
        style={{ display: 'block', minWidth: 0, padding: 0, margin: 0, border: 0 }}
      >
        {mapCanvas({ drag, move, limit, edit, terrain, game, list, sel, select })}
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
        {item && featureFields({ sel, item, edit, save, list, limit })}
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
            review('')
            tell('')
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
        {game.field?.service &&
          !game.field.training &&
          signer &&
          (preview !== draft ? (
            <button
              onClick={() => {
                review(draft)
                warn('')
                tell('')
                show('')
              }}
            >
              Опублікувати мапу
            </button>
          ) : (
            publishMapControls({ list, busy, tell, warn, s, game, signer, review, update })
          ))}
      </fieldset>
      {notice && <p role="status">{notice}</p>}
      {err && <p role="alert">{err}</p>}
      {qr && <Code value={qr} />}
    </details>
  )
}

function mapCanvas({
  drag,
  move,
  limit,
  edit,
  terrain,
  game,
  list,
  sel,
  select
}: {
  drag: Feature | undefined
  move: React.Dispatch<React.SetStateAction<Feature | undefined>>
  limit: (v: number) => number
  edit: (changes: Partial<Feature>) => void
  terrain: string | undefined
  game: Game
  list: Feature[]
  sel: number
  select: React.Dispatch<React.SetStateAction<number>>
}) {
  return (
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
  )
}
function featureFields({
  sel,
  item,
  edit,
  save,
  list,
  limit
}: {
  sel: number
  item: Feature
  edit: (changes: Partial<Feature>) => void
  save: (next: Feature[], index?: number) => void
  list: Feature[]
  limit: (v: number) => number
}) {
  return (
    <div key={sel}>
      <label>
        Назва
        <input
          maxLength={24}
          defaultValue={item.name}
          onBlur={(e) => edit({ name: e.target.value.trim() || (item.w ? '' : 'Мітка') })}
        />
      </label>
      {!item.w && (
        <label>
          Опис мітки
          <textarea
            defaultValue={item.description ?? ''}
            onBlur={(e) => edit({ description: e.target.value.trim() })}
          />
        </label>
      )}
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
        onClick={() => save([...list, { ...item, x: limit(item.x + 4), y: limit(item.y + 4) }], list.length)}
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
  )
}
function publishMapControls({
  list,
  busy,
  tell,
  warn,
  s,
  game,
  signer,
  review,
  update
}: {
  list: Feature[]
  busy: React.Dispatch<React.SetStateAction<boolean>>
  tell: React.Dispatch<React.SetStateAction<string>>
  warn: React.Dispatch<React.SetStateAction<string>>
  s: import('../../../packages/game-domain/field').FieldState
  game: Game
  signer: Signer
  review: React.Dispatch<React.SetStateAction<string>>
  update: Update
}) {
  return (
    <>
      <p>Замінити спільний шар для всіх гравців? Об’єктів · {list.length}. Особисті мітки залишаться.</p>
      <button
        onClick={asyncAction(async () => {
          busy(true)
          tell('Очікуємо підтвердження…')
          warn('')
          try {
            const { code, stamp, op } = await signMap(s, game, signer, true)
            const reply = await sendPacket({
              url: game.field!.service + '/' + game.id + '/publish',
              raw: code
            })
            if (record(reply)['stamp'] !== stamp || record(reply)['op'] !== op) throw Error()
            tell('Сервер підтвердив мапу. КПК отримають її під час синхронізації.')
            review('')
            update((d) => {
              if (d.mapVersion > stamp) return
              if (JSON.stringify(d.mapDraft) === JSON.stringify(list)) d.mapDraft = null
              d.mapObjects = list
              d.mapVersion = stamp
            })
          } catch {
            tell('')
            warn('Немає підтвердження мапи. Перевірте зв’язок і редакцію, потім повторіть.')
          } finally {
            busy(false)
          }
        })}
      >
        Підтвердити публікацію мапи
      </button>
      <button
        onClick={() => {
          review('')
          warn('')
        }}
      >
        Скасувати
      </button>
    </>
  )
}
