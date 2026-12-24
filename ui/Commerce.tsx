import { Schedule } from './Schedule'
import { playerId } from '../domain/items'
import { progress } from '../domain/results'
import { factions } from '../domain/roles'
import { teams } from '../domain/field'
import { catalog, repairRequest } from '../domain/trade'
import { post } from '../domain/exchange'
import { useState, useRef, useLayoutEffect } from 'react'
import { Code } from '../transfer'
import { Scanner } from '../scanner'
import type { Game } from '../packages/files'
import type { FieldState } from '../domain/field'
import type { Update } from '../domain/fieldState'
import { verify, type Operation } from '../domain/operations'
import { issue, type Signer } from '../domain/exchange'

import { device } from '../infrastructure/eventSync'
export function Commerce({
  state: s,
  game,
  update,
  page,
  recipient
}: {
  recipient: string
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
  const [target, to] = useState(page === 'wallet' ? recipient : ''),
    [amount, set] = useState(''),
    [confirm, check] = useState(page === 'wallet' && !!recipient)
  const [notice, tell] = useState(''),
    [code, show] = useState(''),
    [reading, read] = useState('')
  const shopRef = useRef(shop)
  shopRef.current = shop
  const [sale, choose] = useState<ReturnType<typeof catalog>[number]>()
  const fields = (
    <>
      {' '}
      {(page === 'wallet' || page === 'merchant') && (
        <label>
          Сума, ₴<input inputMode="numeric" value={amount} onChange={(e) => set(e.target.value)} />
        </label>
      )}
      {page !== 'merchant' && (
        <>
          <label>
            {page === 'wallet'
              ? 'ID отримувача · необов’язково'
              : page === 'organizer'
                ? 'Скануйте повний ID гравця'
                : 'ID кандидата'}
            <input
              readOnly={page === 'organizer'}
              value={target}
              onChange={(e) => {
                to(e.target.value.trim())
                setKey('')
              }}
            />
          </label>
          <button
            onClick={() => {
              to('')
              setKey('')
              tell('')
              read(reading === 'id' ? '' : 'id')
            }}
          >
            Сканувати ID
          </button>
          {reading === 'id' && (
            <Scanner
              read={(v) => {
                const player = playerId(v)
                if (player && player.id !== s.id && (page !== 'organizer' || player.key)) {
                  to(player.id)
                  setKey(player.key)
                  tell('')
                  read('')
                } else {
                  to('')
                  setKey('')
                  tell('Потрібен ID іншого гравця')
                }
              }}
            />
          )}
        </>
      )}
    </>
  )
  function cancelPayment() {
    check(false)
    read('')
    to('')
    setKey('')
    tell('')
  }
  const paid = useRef(false)
  function send(o: Operation) {
    if (o.kind === 'PAY') {
      if (paid.current) return
      paid.current = true
    }
    if ((o.kind === 'SALE' || o.kind === 'QRWD') && o.shop !== shopRef.current) return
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
        if (result && o.kind === 'PAY') {
          to('')
          setKey('')
          set('')
        }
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
                cancelPayment()
                inspect(undefined)
              }}
            >
              {receipt ? (
                <>
                  <h2>{receipt.amount} ₴</h2>
                  <p>
                    {receipt.label} · {receipt.time} с
                  </p>
                  {!receipt.code && receipt.amount < 0 && receipt.label.startsWith('Переказ') && (
                    <p>QR не збережено. Зверніться до організатора з цим чеком.</p>
                  )}
                  {receipt.status && (
                    <p>
                      {[...s.ledger, ...s.pendingPayments].find((r) => r.op === receipt.op)?.status ??
                        receipt.status}
                    </p>
                  )}
                  {receipt.code && (
                    <button
                      onClick={() => {
                        inspect(undefined)
                        show(receipt.code!)
                      }}
                    >
                      Показати QR переказу
                    </button>
                  )}
                </>
              ) : (
                <>
                  {fields}
                  {notice && <p role="alert">{notice}</p>}
                  <p>
                    З рахунку одразу буде списано {amount} ₴ · {target || 'Відкритий QR'}
                  </p>
                  {!target && (
                    <p>
                      Різні телефони можуть зарахувати відкритий QR офлайн. Покажіть його лише одному гравцю.
                    </p>
                  )}
                  <button
                    disabled={
                      reading === 'id' ||
                      !/^\d+$/.test(amount) ||
                      Number(amount) < 1 ||
                      Number(amount) > s.balance ||
                      target === s.id ||
                      (!!target && !/^[a-zA-Z0-9-]{1,96}$/.test(target))
                    }
                    onClick={() => send({ kind: 'PAY', amount: Number(amount), to: target || undefined })}
                  >
                    Списати й показати QR
                  </button>
                  <button onClick={cancelPayment}>Скасувати</button>
                </>
              )}
            </WalletSheet>
          )}
          {page !== 'wallet' && fields}
          {page === 'wallet' && (
            <button
              onClick={() => {
                paid.current = false
                check(true)
              }}
            >
              Переказати
            </button>
          )}
          {sale && (
            <WalletSheet close={() => choose(undefined)}>
              <h2>
                {sale.name} · {sale.amount} ₴
              </h2>
              <p>{shop} · Оплачує покупець після підтвердження на своєму КПК</p>
              <button
                onClick={() => {
                  choose(undefined)
                  send({ kind: 'SALE', shop, item: sale.item, amount: sale.amount })
                }}
              >
                Показати QR продажу
              </button>
            </WalletSheet>
          )}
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
                  {organizer && game.field?.service && !game.field.training && (
                    <Schedule
                      state={s}
                      update={update}
                      connected={false}
                      publication={{
                        event: game.id,
                        release: game.field.release!,
                        service: game.field.service,
                        key: organizer
                      }}
                    />
                  )}
                  {organizer && (
                    <button
                      onClick={() => {
                        admin(undefined)
                        setKey('')
                        to('')
                        tell('')
                      }}
                    >
                      Вийти й видалити ключ
                    </button>
                  )}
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
                        {progress(s).map(({ id, label, goal }) => (
                          <option key={id} value={id}>
                            {label} · {goal}
                          </option>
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
              <select
                aria-label="Торговець"
                value={shop}
                onChange={(e) => {
                  select(e.target.value)
                  prepare(undefined)
                  reward(undefined)
                  repeat(undefined)
                  read('')
                }}
              >
                <option>T1</option>
                <option>T2</option>
              </select>
              <h2>Товари · {shop}</h2>
              {catalog(shop).map((g) => (
                <button key={g.item} onClick={() => choose(g)}>
                  {g.name} · {g.amount} ₴
                </button>
              ))}
              <button
                onClick={() => {
                  prepare(undefined)
                  reward(undefined)
                  read(reading === 'hand' ? '' : 'hand')
                }}
              >
                Здача завдання
              </button>
              {reading === 'hand' && (
                <Scanner
                  read={async (v) => {
                    const b = await verify(v, game.id)
                    if (shopRef.current !== shop) return
                    const m = game.field?.missions?.find((m) => m.id === b?.item && m.shop === shop)
                    reward(undefined)
                    if (!m || b?.kind !== 'HAND') return tell('Інший торговець або неправильний код')
                    reward({ kind: 'QRWD', item: m.id, shop, to: b.from })
                    tell(b.from + ' · ' + m.title + ' · ' + m.reward + ' ₴ · ' + (m.prop || ''))
                  }}
                />
              )}
              {hand && hand.shop === shop && (
                <button onClick={() => send(hand)}>Підтвердити винагороду</button>
              )}
              <h2>Каса</h2>
              <p>Змінює баланс цього КПК торговця.</p>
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
              <button
                onClick={() => {
                  prepare(undefined)
                  reward(undefined)
                  read(reading === 'repair' ? '' : 'repair')
                }}
              >
                Ремонт
              </button>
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
                    {request.item} · {request.dur}% · {request.to} · Знижка {request.discount}%
                  </p>
                  <button onClick={() => send(request)}>Ремонт · {request.amount} ₴</button>
                  <button onClick={() => send({ ...request, amount: 0 })}>
                    Сплачено готівкою · 0 ₴ з рахунку
                  </button>
                </>
              )}
            </>
          )}
          {page === 'wallet' && s.pendingPayments.length > 0 && (
            <details>
              <summary>Попередні перекази · {s.pendingPayments.length}</summary>
              {s.pendingPayments.map((row) => (
                <button key={row.op} onClick={() => inspect(row)}>
                  {row.label} · {row.amount} ₴ · {row.status}
                </button>
              ))}
            </details>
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
  useLayoutEffect(() => {
    arm(0)
  }, [s.faction, s.leader])
  useLayoutEffect(() => {
    if (!until) return
    const timer = setTimeout(() => arm(0), Math.max(0, until - Date.now()))
    return () => clearTimeout(timer)
  }, [until])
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
                if (!d.leader && !d.dead && d.faction === s.faction) d.faction = 3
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
    const prev = el.ownerDocument.activeElement as HTMLElement | null
    const panel = el.closest('#pilotPanel')
    const scroll = panel?.scrollTop
    el.showModal()
    return () => {
      el.close()
      prev?.focus({ preventScroll: true })
      if (panel && scroll !== undefined) panel.scrollTop = scroll
    }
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
