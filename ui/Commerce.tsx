import { awards, factions } from '../domain/roles'
import { teams } from '../domain/field'
import { catalog, repairRequest } from '../domain/trade'
import { post } from '../domain/exchange'
import { useState, useRef, useLayoutEffect } from 'react'
import { Code } from '../transfer'
import { Scanner } from '../scanner'
import type { Game } from '../packages/files'
import type { FieldState } from '../domain/field'
import type { Update } from '../domain/fieldState'
import { keys, verify, type Operation } from '../domain/operations'
import { issue, type Signer } from '../domain/exchange'

export async function device(s: FieldState): Promise<Signer> {
  const id = 'mars.sign.' + s.id
  const raw = localStorage.getItem(id)
  if (raw) return JSON.parse(raw)
  const pair = await keys()
  localStorage.setItem(id, JSON.stringify(pair))
  return pair
}
export function Commerce({
  state: s,
  game,
  update,
  page
}: {
  page: string
  state: FieldState
  game: Game
  update: Update
}) {
  const [receipt, inspect] = useState<FieldState['ledger'][number]>()
  const [hand, reward] = useState<Operation>()
  const [organizer, admin] = useState<Signer>(),
    [key, setKey] = useState(''),
    [award, setAward] = useState('first')
  const [shop, select] = useState('T1'),
    [request, prepare] = useState<ReturnType<typeof repairRequest>>(),
    [last, repeat] = useState<Operation>()
  const [target, to] = useState(''),
    [amount, set] = useState(''),
    [confirm, check] = useState(false)
  const [notice, tell] = useState(''),
    [code, show] = useState(''),
    [reading, read] = useState('')
  function send(o: Operation) {
    read('')
    repeat(o)
    show('')
    tell('')
    check(false)
    let result = '',
      error = ''
    update(
      async (d) => {
        try {
          result = await issue(
            d,
            game,
            o,
            ['ROLE', 'REV', 'HEAL', 'ACH'].includes(o.kind) && organizer ? organizer : await device(d)
          )
        } catch (e) {
          error = (e as Error).message
        }
      },
      () => {
        show(result)
        tell(error)
      }
    )
  }
  return (
    <>
      <h1>
        {
          {
            wallet: 'Гаманець',
            merchant: 'Торгівля',
            leader: 'Керування фракцією',
            organizer: 'Майстер гри'
          }[page]
        }
      </h1>
      {page === 'wallet' && (
        <>
          <h2>{s.balance} ₴</h2>
          <details>
            <summary>Мій ID</summary>
            <PlayerID state={s} update={update} />
          </details>
          <p>
            Отримано {s.earned} ₴ · Передано {s.given} ₴
          </p>
        </>
      )}
      {notice && <p role="alert">{notice}</p>}
      {code ? (
        <>
          <Code value={code} />
          {last?.kind === 'SALE' && <button onClick={() => send(last)}>Новий QR продажу</button>}
          <button onClick={() => show('')}>Закрити QR</button>
        </>
      ) : (
        <>
          {(receipt || confirm) && (
            <WalletSheet
              close={() => {
                check(false)
                inspect(undefined)
              }}
            >
              {receipt ? (
                <>
                  <h2>{receipt.amount} ₴</h2>
                  <p>
                    {receipt.label} · {receipt.time} с
                  </p>
                </>
              ) : (
                <>
                  <p>
                    З рахунку одразу буде списано {amount} ₴ · {target || 'Відкритий QR'}
                  </p>
                  {!target && (
                    <p>
                      Різні телефони можуть зарахувати відкритий QR офлайн. Покажіть його лише одному гравцю.
                    </p>
                  )}
                  <button
                    onClick={() => send({ kind: 'PAY', amount: Number(amount), to: target || undefined })}
                  >
                    Списати й показати QR
                  </button>
                  <button onClick={() => check(false)}>Скасувати</button>
                </>
              )}
            </WalletSheet>
          )}
          {(page === 'wallet' || page === 'merchant') && (
            <label>
              Сума, ₴<input inputMode="numeric" value={amount} onChange={(e) => set(e.target.value)} />
            </label>
          )}
          {page !== 'merchant' && (
            <>
              <label>
                ID отримувача · необов’язково
                <input
                  value={target}
                  onChange={(e) => {
                    to(e.target.value.trim())
                    setKey('')
                  }}
                />
              </label>
              <button onClick={() => read(reading === 'id' ? '' : 'id')}>Сканувати ID</button>
              {reading === 'id' && (
                <Scanner
                  read={(v) => {
                    if (/^MARS:ID:1:[\w-]+(:[\w-]{43})?$/.test(v)) {
                      const [id, pub] = v.slice(10).split(':')
                      to(id)
                      setKey(pub || '')
                      read('')
                    } else tell('Потрібен ID гравця')
                  }}
                />
              )}
            </>
          )}
          {page === 'wallet' && (
            <button
              disabled={
                !/^\d+$/.test(amount) || Number(amount) < 1 || Number(amount) > s.balance || target === s.id
              }
              onClick={() => check(true)}
            >
              Переказати
            </button>
          )}
          {s.lastCode && <button onClick={() => show(s.lastCode)}>Останній QR</button>}
          {page === 'leader' && s.leader && (
            <button disabled={!target} onClick={() => send({ kind: 'JOIN', to: target, team: s.faction })}>
              Прийняти до фракції · {teams[s.faction]}
            </button>
          )}
          {page === 'organizer' && (
            <>
              {!game.field?.training && !organizer ? (
                <label>
                  Особистий ключ організатора
                  <input
                    type="file"
                    onChange={async (e) => {
                      try {
                        const file = e.target.files?.[0]
                        if (!file) return
                        const pair = JSON.parse(await file.text())
                        if (!pair.publicKey || pair.publicKey !== game.field?.authority) throw Error()
                        admin(pair)
                      } catch {
                        tell('Неправильний ключ')
                      }
                    }}
                  />
                </label>
              ) : (
                <>
                  <p>
                    {game.field?.training ? 'Тренувальний доступ' : 'Ключ завантажено'} · Скануйте ID
                    отримувача
                  </p>
                  {key && (
                    <>
                      <button onClick={() => send({ kind: 'ROLE', to: target, key, item: 'trader' })}>
                        Торговець
                      </button>
                      <button onClick={() => send({ kind: 'ROLE', to: target, key, item: 'plain' })}>
                        Зняти повноваження
                      </button>
                      {factions.map((team) => (
                        <button
                          key={team}
                          onClick={() => send({ kind: 'ROLE', to: target, key, item: 'lead', team })}
                        >
                          Лідер · {teams[team]}
                        </button>
                      ))}
                      <button onClick={() => send({ kind: 'HEAL', to: target, key })}>Лікування</button>
                      <button onClick={() => send({ kind: 'REV', to: target, key })}>Воскресіння</button>
                      <select
                        aria-label="Досягнення"
                        value={award}
                        onChange={(e) => setAward(e.target.value)}
                      >
                        {awards.map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                      <button onClick={() => send({ kind: 'ACH', item: award, to: target, key })}>
                        Надати досягнення
                      </button>
                    </>
                  )}
                </>
              )}
            </>
          )}
          {page === 'merchant' && s.trader && (
            <>
              <select aria-label="Торговець" value={shop} onChange={(e) => select(e.target.value)}>
                <option>T1</option>
                <option>T2</option>
              </select>
              {catalog(shop).map((g) => (
                <button
                  key={g.item}
                  onClick={() => send({ kind: 'SALE', shop, item: g.item, amount: g.amount })}
                >
                  {g.name} · {g.amount} ₴
                </button>
              ))}
              <button onClick={() => read(reading === 'hand' ? '' : 'hand')}>Здача завдання</button>
              {reading === 'hand' && (
                <Scanner
                  read={async (v) => {
                    const b = await verify(v, game.id)
                    const m = game.field?.missions?.find((m) => m.id === b?.item && m.shop === shop)
                    reward(undefined)
                    if (!m || b?.kind !== 'HAND') return tell('Інший торговець або неправильний код')
                    reward({ kind: 'QRWD', item: m.id, shop, to: b.from })
                    tell(m.title + ' · ' + m.reward + ' ₴ · ' + (m.prop || ''))
                  }}
                />
              )}
              {hand && hand.shop === shop && (
                <button onClick={() => send(hand)}>Підтвердити винагороду</button>
              )}
              <h2>Каса</h2>
              {[1, -1].map((d) => (
                <button
                  key={d}
                  disabled={!/^\d+$/.test(amount) || !Number(amount) || (d < 0 && Number(amount) > s.balance)}
                  onClick={() =>
                    update((x) => {
                      if (x.trader && !x.dead) post(x, d * Number(amount), 'Каса')
                    })
                  }
                >
                  {d > 0 ? 'Нарахувати' : 'Оплата'} · {amount || 0} ₴
                </button>
              ))}
              <button onClick={() => read(reading === 'repair' ? '' : 'repair')}>Ремонт</button>
              {reading === 'repair' && (
                <Scanner
                  read={(v) => {
                    const q = repairRequest(v, game.id)
                    prepare(q)
                    tell(q ? '' : 'Потрібен запит на ремонт')
                  }}
                />
              )}
              {request && (
                <>
                  <p>
                    {request.item} · {request.dur}% · {request.to}
                  </p>
                  <button onClick={() => send(request)}>Ремонт · {request.amount} ₴</button>
                  <button onClick={() => send({ ...request, amount: 0 })}>Сплачено готівкою</button>
                </>
              )}
            </>
          )}
          <details>
            <summary>Історія · {s.ledger.length}</summary>
            {s.ledger.map((e, i) => (
              <button key={i} onClick={() => inspect(e)}>
                {e.label} · {e.amount} ₴ ›
              </button>
            ))}
          </details>
        </>
      )}
    </>
  )
}
export function PlayerID({ state: s, update }: { state: FieldState; update: Update }) {
  const [until, arm] = useState(0)
  return (
    <>
      {s.publicKey ? (
        <Code value={'MARS:ID:1:' + s.id + ':' + s.publicKey} />
      ) : (
        <button
          onClick={() =>
            update(async (d) => {
              d.publicKey = (await device(d)).publicKey
            })
          }
        >
          Показати ID
        </button>
      )}
      {!s.dead && s.faction !== 3 && !s.leader && (
        <button
          onClick={() => {
            if (Date.now() < until)
              update((d) => {
                if (!d.leader && !d.dead) d.faction = 3
              })
            else arm(Date.now() + 3000)
          }}
        >
          {Date.now() < until ? 'Підтвердити вихід' : 'Покинути фракцію'}
        </button>
      )}
    </>
  )
}
function WalletSheet({ children, close }: { children: React.ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null),
    start = useRef(0)
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      className="walletSheet"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <button
          aria-label="Закрити"
          style={{ touchAction: 'none' }}
          onClick={close}
          onPointerDown={(e) => {
            start.current = e.clientY
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId) && ref.current)
              ref.current.style.transform = 'translateY(' + Math.max(0, e.clientY - start.current) + 'px)'
          }}
          onPointerUp={(e) => {
            if (e.clientY - start.current > 52) close()
            else if (ref.current) ref.current.style.transform = ''
          }}
        >
          Закрити
        </button>
        {children}
      </section>
    </dialog>
  )
}
