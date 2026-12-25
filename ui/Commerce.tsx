import { MapEditor } from './MapEditor'
import { Finder, type Search } from './Finder'
import { Roster } from './Command'
import { controls, enroll } from '../domain/command'
import { Schedule } from './Schedule'
import { PrintCards } from './PrintCards'
import { playerId } from '../domain/items'
import { progress } from '../domain/results'
import { factions } from '../domain/roles'
import { teams } from '../domain/field'
import { Shop, type Cart } from './Shop'
import { repairRequest } from '../domain/trade'
import { post, receive, readBill } from '../domain/exchange'
import { useState, useRef, useLayoutEffect } from 'react'
import { Code } from '../transfer'
import { Scanner } from '../scanner'
import type { Game } from '../packages/files'
import type { FieldState } from '../domain/field'
import type { Update } from '../domain/fieldState'
import { party, displayCall, validPlayer, verify, seal, type Operation } from '../domain/operations'
import { issue, type Signer } from '../domain/exchange'

import { device } from '../infrastructure/eventSync'
export function Commerce({
  search,
  pay,
  place,
  draft,
  write,
  share,
  activation,
  state: s,
  game,
  update,
  page,
  recipient,
  recipientCall,
  call,
  enterLab,
  bill
}: {
  search?: Search
  pay: (id: string, call: string) => void
  place: () => void
  share: () => void
  draft: { text: string; pos?: number[] }
  write: (d: { text: string; pos?: number[] }) => void
  activation: string
  bill?: { code: string; item: string; amount: number }
  enterLab: (authorized: () => boolean) => void
  call: string
  recipientCall: string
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
  const [shop, select] = useState(game.field?.splitShops ? 'T1' : 'T'),
    [request, prepare] = useState<ReturnType<typeof repairRequest>>()
  const [label, setLabel] = useState(recipientCall)
  function to(id: string, name = '') {
    setTarget(id)
    setLabel(displayCall(name))
  }
  const [target, setTarget] = useState(page === 'wallet' ? recipient : ''),
    [amount, set] = useState(bill ? String(bill.amount) : ''),
    [confirm, check] = useState(page === 'wallet' && !!recipient)
  const [notice, tell] = useState(''),
    [code, show] = useState(''),
    [reading, read] = useState('')
  const authorized = useRef(false)
  useLayoutEffect(() => {
    authorized.current = page === 'organizer' && !!organizer && organizer.publicKey === game.field?.authority
    return () => {
      authorized.current = false
    }
  }, [organizer, page, game.field?.authority])
  const shopRef = useRef(shop)
  shopRef.current = shop
  const [cart, setCart] = useState<Cart>([])
  const [cartBill, rememberCart] = useState('')
  const [invoice, lock] = useState(bill)
  const [requestAmount, requestMoney] = useState('')
  const outgoing = code && [...s.ledger, ...s.pendingPayments].find((row) => row.code === code)
  const shown = s.bills.find((row) => row.code === code)
  useLayoutEffect(() => {
    if (cartBill && s.bills.some((row) => row.code === cartBill && row.paidBy)) {
      setCart([])
      rememberCart('')
    }
  }, [s.bills, cartBill])
  const scanId = useRef(0)
  useLayoutEffect(() => {
    scanId.current++
    return () => {
      scanId.current++
    }
  }, [reading, shop, s.trader, s.leader])
  async function merchantScan(raw: string) {
    const version = ++scanId.current
    reward(undefined)
    prepare(undefined)
    tell('')
    const id = playerId(raw)
    if (id) {
      if (id.id === s.id) return tell('Це ваш ID')
      read('')
      set('')
      to(id.id, id.call)
      paid.current = false
      check(true)
      return
    }
    const request = repairRequest(raw, game.id)
    if (request) {
      if (request.to === s.id) return tell('Потрібен запит іншого гравця')
      read('')
      prepare(request)
      return
    }
    const b = await verify(raw, game.id)
    if (shopRef.current !== shop || version !== scanId.current) return
    if (b?.kind === 'PAY') return scanPayment(raw)
    const m = game.field?.missions?.find((m) => m.id === b?.item && (shop === 'T' || m.shop === shop))
    if (!m || b?.kind !== 'HAND' || b.from === s.id)
      return tell('Перевірте магазин або зчитайте ID, оплату, запит ремонту чи завдання')
    read('')
    reward({ kind: 'QRWD', item: m.id, shop, to: b.from })
    tell(party(b.from, b.call) + ' · ' + m.title + ' · ' + m.reward + ' ₴ · ' + (m.prop || ''))
  }
  function scanPayment(raw: string) {
    let result = ''
    update(
      async (d) => {
        const b = await verify(raw, game.id)
        result = b?.kind === 'PAY' ? await receive(d, game, raw) : 'Потрібна квитанція про оплату'
      },
      () => {
        tell(result)
        read('')
      }
    )
  }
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
          {label && page !== 'wallet' && <small>{label}</small>}
          {page === 'leader' && target && (!validPlayer(target) || target === s.id) && (
            <p role="alert">Потрібен коректний ID іншого гравця</p>
          )}
          {reading === 'id' && (
            <Scanner
              read={async (v) => {
                const version = ++scanId.current
                const player = playerId(v)
                if (!player && page === 'wallet') {
                  to('')
                  const b = await readBill(s, game.id, v.trim())
                  if (version !== scanId.current) return
                  if (!b) return tell('Потрібен ID або несплачений рахунок')
                  lock({
                    code: v.trim(),
                    item: [b.shop, b.item].filter(Boolean).join(' · '),
                    amount: b.amount!
                  })
                  set(String(b.amount))
                  to(b.from, b.call)
                  read('')
                  tell('')
                  return
                }
                if (player && player.id !== s.id && (page !== 'organizer' || player.key)) {
                  if (page === 'leader' && player.team === s.faction && player.key) {
                    if (s.rosterTeam === s.faction && s.roster.some((m) => m.id === player.id && m.out)) {
                      tell('Виключено · передайте QR виключення учаснику')
                      read('')
                      return
                    }
                    update((d) => {
                      if (controls(d) && d.faction === player.team)
                        enroll(d, { id: player.id, call: player.call, key: player.key })
                    })
                    tell('Учасник вашої фракції · ' + player.id)
                    read('')
                    return
                  }
                  to(player.id, player.call)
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
    scanId.current++
    if (invoice) set('')
    lock(undefined)
    check(false)
    read('')
    to('')
    setKey('')
    tell('')
  }
  const [roleLabel, setRoleLabel] = useState('')
  const paid = useRef(false)
  function send(o: Operation) {
    if (['ORD', 'BILL', 'PAY', 'JOIN', 'RPR'].includes(o.kind)) o = { ...o, call }
    if (o.kind === 'PAY') {
      if (invoice) o = { ...o, bill: invoice.code }
      if (paid.current) return
      paid.current = true
    }
    if (page === 'merchant') {
      reward(undefined)
      prepare(undefined)
      scanId.current++
    }
    if ((o.kind === 'SALE' || o.kind === 'QRWD') && o.shop !== shopRef.current) return
    read('')
    show('')
    tell('')
    check(false)
    let result = '',
      error = ''
    update(
      async (d) => {
        try {
          if (page === 'leader' && (!controls(d) || d.faction !== s.faction))
            throw Error('Перевірте повноваження')
          if (page === 'merchant' && (!d.trader || d.trader !== s.trader || shopRef.current !== shop))
            throw Error('Перевірте торговця та магазин')
          result = await issue(
            d,
            game,
            o,
            ['ROLE', 'REV', 'HEAL', 'ACH'].includes(o.kind) && organizer ? organizer : await device(d),
            label
          )
        } catch (e) {
          error = (e as Error).message
        }
      },
      () => {
        if (o.kind === 'PAY') {
          lock(undefined)
          to('')
          setKey('')
          set('')
        }
        if (result && o.kind === 'BILL' && o.shop) rememberCart(result)
        setRoleLabel(
          o.kind === 'ROLE'
            ? (o.item === 'lead'
                ? 'Лідер · ' + teams[o.team!]
                : o.item === 'trader'
                  ? 'Торговець'
                  : 'Зняти повноваження') +
                ' · ' +
                party(o.to!, label)
            : ''
        )
        if (result && o.kind === 'ORD') write({ text: '' })
        if (result && o.kind === 'JOIN') {
          to('')
          setKey('')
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
            <PlayerID call={call} state={s} update={update} />
          </details>
          <p>
            Отримано {s.earned} ₴ · Передано {s.given} ₴
          </p>
        </>
      )}
      {activation && !code && !reading && !target && <p role="status">{activation}</p>}
      {page === 'leader' && controls(s) && !code && !target && (
        <p>
          Ви {s.leader ? 'лідер' : 'заступник лідера'} фракції «{teams[s.faction]}». Скануйте ID кандидата й
          покажіть йому QR запрошення.
        </p>
      )}
      {notice && !shown?.paidBy && <p role="alert">{notice}</p>}
      {code ? (
        <>
          {outgoing && (
            <>
              <h2>Списано · {Math.abs(outgoing.amount)} ₴</h2>
              <p>{outgoing.label}</p>
              <small>
                {outgoing.date ? new Date(outgoing.date).toLocaleString('uk-UA') : outgoing.time + ' с'} ·{' '}
                {outgoing.status}
              </small>
            </>
          )}
          {roleLabel && <p>{roleLabel}</p>}
          {!shown?.paidBy && <Code value={code} />}
          {roleLabel && (
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(code)
                  tell('Код скопійовано')
                } catch {
                  tell('Не вдалося скопіювати. Покажіть QR гравцю.')
                }
              }}
            >
              Копіювати код
            </button>
          )}
          {shown && (
            <>
              <p>
                {shown.item} · {shown.amount} ₴
              </p>
              {shown.paidBy ? (
                <p role="status">
                  Сплачено · {party(shown.paidBy, shown.payerCall)} · Баланс {s.balance} ₴
                </p>
              ) : (
                <>
                  <button onClick={() => read(reading === 'paid' ? '' : 'paid')}>Сканувати оплату</button>
                  {reading === 'paid' && <Scanner read={scanPayment} />}
                </>
              )}
            </>
          )}
          <button
            onClick={() => {
              show('')
              if (roleLabel) {
                setRoleLabel('')
                tell('')
              }
              read('')
            }}
          >
            {shown?.paidBy ? 'Готово' : 'Закрити QR'}
          </button>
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
                    {receipt.label} ·{' '}
                    {receipt.date ? new Date(receipt.date).toLocaleString('uk-UA') : receipt.time + ' с'}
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
                  {invoice ? (
                    <>
                      <h2>Рахунок · {invoice.amount} ₴</h2>
                      <p>{invoice.item}</p>
                    </>
                  ) : (
                    fields
                  )}
                  {notice && <p role="alert">{notice}</p>}
                  {!invoice && !reading && (
                    <>
                      <div className="jumps transferAmounts">
                        {[100, 300, 500, 1000].map((n) => (
                          <button key={n} onClick={() => set(String((Number(amount) || 0) + n))}>
                            +{n}
                          </button>
                        ))}
                      </div>
                      {s.contacts.length > 0 && (
                        <details>
                          <summary>Нещодавні отримувачі</summary>
                          {s.contacts.map((id) => (
                            <button key={id} onClick={() => to(id, s.contactNames?.[id])}>
                              {party(id, s.contactNames?.[id])}
                            </button>
                          ))}
                        </details>
                      )}
                    </>
                  )}
                  {/^\d+$/.test(amount) && Number.isSafeInteger(Number(amount)) && (
                    <p>
                      {Number(amount) > s.balance ? 'Бракує' : 'Залишиться'} ·{' '}
                      {Math.abs(s.balance - Number(amount))} ₴
                    </p>
                  )}
                  <p>
                    З рахунку одразу буде списано {amount} ₴ ·{' '}
                    {target ? party(target, label) : 'Відкритий QR'}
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
          {page !== 'wallet' && page !== 'merchant' && fields}
          {(page === 'wallet' || (page === 'merchant' && s.trader)) && (
            <details>
              <summary>Рахунки на оплату</summary>
              <label>
                Запитати, ₴
                <input
                  inputMode="numeric"
                  value={requestAmount}
                  onChange={(e) => requestMoney(e.target.value)}
                />
              </label>
              <button
                disabled={!/^\d+$/.test(requestAmount) || Number(requestAmount) <= 0}
                onClick={() => send({ kind: 'BILL', item: 'Оплата', amount: Number(requestAmount) })}
              >
                Показати рахунок
              </button>
              {s.bills
                .filter((row) => !row.paidBy)
                .map((row) => (
                  <button key={row.op} onClick={() => show(row.code)}>
                    {row.item} · {row.amount} ₴
                  </button>
                ))}
            </details>
          )}
          {page === 'wallet' && (
            <button
              onClick={() => {
                paid.current = false
                lock(undefined)
                to('')
                read('')
                check(true)
              }}
            >
              Переказати
            </button>
          )}
          {page === 'leader' && controls(s) && !reading && !target && (
            <Roster {...{ s, send, update, show, pay, place, draft, write, share }} />
          )}
          {page === 'leader' && controls(s) && (
            <button
              disabled={!validPlayer(target) || target === s.id}
              onClick={() => send({ kind: 'JOIN', key: key || undefined, to: target, team: s.faction })}
            >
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
                        const challenge = crypto.randomUUID()
                        const proof = await seal(
                          {
                            kind: 'CHECK',
                            event: game.id,
                            op: challenge,
                            from: s.id,
                            issuer: pair.publicKey
                          },
                          pair.secret
                        )
                        if ((await verify(proof, game.id))?.op !== challenge) throw Error()
                        admin(pair)
                        tell('')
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
                  <MapEditor game={game} s={s} update={update} signer={organizer} />
                  {organizer && !game.field?.training && (
                    <>
                      {search && <Finder search={search} />}
                      <PrintCards game={game} signer={organizer} />
                      <button onClick={() => enterLab(() => authorized.current)}>Відкрити симулятор</button>
                      <small>
                        Окремий тестовий гравець. Вихід або перезапуск поверне до збереженої гри й завершить
                        доступ майстра.
                      </small>
                    </>
                  )}
                  {organizer && !game.field?.service && !game.field?.training && (
                    <Schedule state={s} update={update} />
                  )}
                  {organizer && game.field?.service && !game.field.training && (
                    <Schedule
                      state={s}
                      update={update}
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
              {game.field?.splitShops && (
                <select
                  aria-label="Торговець"
                  value={shop}
                  onChange={(e) => {
                    setCart([])
                    rememberCart('')
                    select(e.target.value)
                    prepare(undefined)
                    reward(undefined)
                    read('')
                  }}
                >
                  <option>T1</option>
                  <option>T2</option>
                </select>
              )}
              <Shop
                cart={cart}
                setCart={(next) => {
                  rememberCart('')
                  setCart(next)
                }}
                key={shop}
                shop={shop}
                state={s}
                update={update}
                send={send}
              />
              <button
                onClick={() => {
                  prepare(undefined)
                  reward(undefined)
                  read(reading === 'payment' ? '' : 'payment')
                }}
              >
                Сканувати QR покупця
              </button>
              {reading === 'payment' && <Scanner read={merchantScan} />}
              <button
                onClick={() => {
                  prepare(undefined)
                  reward(undefined)
                  read(reading === 'hand' ? '' : 'hand')
                }}
              >
                Здача завдання
              </button>
              {reading === 'hand' && <Scanner read={merchantScan} />}
              {hand && hand.shop === shop && (
                <button onClick={() => send(hand)}>Підтвердити винагороду</button>
              )}
              <h2>Каса</h2>
              {!confirm && fields}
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
              {reading === 'repair' && <Scanner read={merchantScan} />}
              {request && (
                <>
                  <p>
                    {request.item} · {request.dur}% · {party(request.to, request.call)} · Знижка{' '}
                    {request.discount}%
                  </p>
                  <button onClick={() => send(request)}>Ремонт · {request.amount} ₴</button>
                  <button onClick={() => send({ ...request, amount: 0 })}>
                    Сплачено готівкою · 0 ₴ з рахунку
                  </button>
                </>
              )}
            </>
          )}
          {page === 'wallet' && [...s.ledger, ...s.pendingPayments].some((row) => row.code) && (
            <details>
              <summary>Останні платежі</summary>
              {[...s.ledger, ...s.pendingPayments]
                .filter((row) => row.code)
                .slice(0, 5)
                .map((row) => (
                  <button key={row.op} onClick={() => inspect(row)}>
                    {row.label} · {row.amount} ₴
                  </button>
                ))}
            </details>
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
export function PlayerID({ state: s, update, call }: { state: FieldState; update: Update; call?: string }) {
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
        <Code
          value={
            'MARS:ID:1:' +
            s.id +
            ':' +
            s.publicKey +
            ':' +
            encodeURIComponent(call || '') +
            (s.faction ? ':' + s.faction : '')
          }
        />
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
                if (!d.leader && !d.dead && d.faction === s.faction) {
                  d.faction = 3
                  d.deputy = ''
                }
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
