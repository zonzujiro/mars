import type { Receipt } from '../../../packages/game-domain/operations'
import { record } from '../../../packages/contracts/input.ts'
import { asyncAction } from './asyncAction'
import { OrganizerAccess } from './OrganizerAccess'
import { MapEditor } from './MapEditor'
import { Finder, type Search } from './Finder'
import { Roster } from './Command'
import { controls, enroll } from '../../../packages/game-domain/command'
import { Schedule } from './Schedule'
import { PrintCards } from './PrintCards'
import { playerId } from '../../../packages/game-domain/items'
import { progress } from '../../../packages/game-domain/results'
import { factions, syncTradeAccess } from '../../../packages/game-domain/roles'
import { teams } from '../../../packages/game-domain/field'
import { Shop, type Cart } from './Shop'
import { repairRequest } from '../../../packages/game-domain/trade'
import { post, receive, readBill } from '../../../packages/game-domain/exchange'
import { useState, useRef, useLayoutEffect } from 'react'
import { Code } from '../transfer'
import { Scanner } from '../scanner'
import type { Game } from '../packages/files'
import type { FieldState } from '../../../packages/game-domain/field'
import type { Update } from '../../../packages/game-domain/fieldState'
import {
  party,
  displayCall,
  validPlayer,
  verify,
  seal,
  type Operation
} from '../../../packages/game-domain/operations'
import { issue, type Signer } from '../../../packages/game-domain/exchange'

import { device, sendPacket } from '../infrastructure/eventSync'
function useCommerceState({
  syncStatus,
  search,
  pay,
  place,
  locate,
  draft,
  write,
  share,
  activation,
  state: s,
  game,
  update,
  page: route,
  recipient,
  recipientCall,
  call,
  enterLab,
  bill
}: {
  search?: Search | undefined
  syncStatus?: string | undefined
  pay: (id: string, call: string) => void
  place: () => void
  locate: (pos: number[]) => void
  share: () => void
  draft: { text: string; pos?: number[] }
  write: (d: { text: string; pos?: number[] }) => void
  activation: string
  bill?: { code: string; item: string; amount: number } | undefined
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
  const [expandedRole, expandRole] = useState(false)
  const [hand, reward] = useState<Operation>()
  const [organizer, admin] = useState<Signer>(),
    [key, setKey] = useState(''),
    [award, setAward] = useState('first')
  const [shopOpen, openShop] = useState(false)
  const masterShop = route === 'organizer' && shopOpen && !!organizer
  const page = masterShop ? 'merchant' : route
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
    authorized.current = route === 'organizer' && !!organizer && organizer.publicKey === game.field?.authority
    return () => {
      authorized.current = false
    }
  }, [organizer, route, game.field?.authority])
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
    const invalidate = () => {
      scanId.current++
    }
    invalidate()
    return () => {
      invalidate()
    }
  }, [reading, shop, s.trader, s.leader])

  return {
    scanId,
    tell,
    s,
    to,
    setKey,
    organizer,
    game,
    target,
    setLabel,
    authorized,
    page,
    amount,
    set,
    read,
    reading,
    key,
    label,
    update,
    lock,
    invoice,
    check,
    reward,
    prepare,
    shopRef,
    shop,
    call,
    show,
    masterShop,
    rememberCart,
    write,
    activation,
    code,
    notice,
    shown,
    outgoing,
    expandRole,
    expandedRole,
    receipt,
    confirm,
    inspect,
    openShop,
    requestAmount,
    requestMoney,
    syncStatus,
    pay,
    place,
    locate,
    draft,
    share,
    admin,
    setCart,
    search,
    enterLab,
    award,
    setAward,
    select,
    cart,
    hand,
    request
  }
}
function useCommerce(props: Parameters<typeof useCommerceState>[0]) {
  const state = useCommerceState(props)
  const {
    scanId,
    tell,
    s,
    to,
    setKey,
    organizer,
    game,
    target,
    setLabel,
    authorized,
    page,
    set,
    read,
    label,
    update,
    lock,
    invoice,
    check,
    reward,
    prepare,
    shopRef,
    shop,
    call,
    show,
    masterShop,
    rememberCart,
    write
  } = state
  const { addressOrganizer, findRecipient, recipients } = useOrganizerAddress({
    scanId,
    tell,
    s,
    to,
    setKey,
    organizer,
    game,
    target,
    setLabel,
    authorized
  })
  const fields = paymentFields({ ...state, addressOrganizer, findRecipient, recipients })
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
  const { scanPayment, merchantScan } = scanHandlers({
    scanId,
    reward,
    prepare,
    tell,
    s,
    read,
    set,
    to,
    paid,
    check,
    game,
    shopRef,
    shop,
    update
  })
  const { send } = bindOperationSender({
    call,
    invoice,
    paid,
    page,
    reward,
    prepare,
    scanId,
    shopRef,
    read,
    show,
    tell,
    check,
    update,
    game,
    authorized,
    s,
    shop,
    masterShop,
    organizer,
    label,
    lock,
    to,
    setKey,
    set,
    rememberCart,
    setRoleLabel,
    write
  })
  return {
    ...state,
    addressOrganizer,
    findRecipient,
    recipients,
    fields,
    cancelPayment,
    roleLabel,
    setRoleLabel,
    paid,
    scanPayment,
    merchantScan,
    send
  }
}
type CommerceModel = ReturnType<typeof useCommerce>
export function Commerce(props: Parameters<typeof useCommerce>[0]) {
  return commerceView(useCommerce(props))
}
function commerceView(model: CommerceModel) {
  const {
    page,
    s,
    call,
    update,
    activation,
    code,
    reading,
    target,
    notice,
    shown,
    outgoing,
    roleLabel,
    expandRole,
    expandedRole,
    tell,
    read,
    scanPayment,
    show,
    setRoleLabel
  } = model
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
          <div className="couponCard">
            <h2>{s.balance} ₴</h2>
            <small style={{ overflowWrap: 'anywhere' }}>
              {call} · {teams[s.faction]} · ID {s.id}
            </small>
          </div>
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
          покажіть йому QR запрошення. Цей сканер також приймає мітки учасників фракції.
        </p>
      )}
      {notice && !shown?.paidBy && <p role="alert">{notice}</p>}
      {code ? (
        codeReceipt({
          outgoing,
          roleLabel,
          expandRole,
          expandedRole,
          code,
          shown,
          tell,
          s,
          read,
          reading,
          scanPayment,
          show,
          setRoleLabel
        })
      ) : (
        <>
          {paymentActions(model)}

          {walletActions(model)}

          {leaderActions(model)}

          {roleTools(model)}

          {ledgerHistory(model)}
        </>
      )}
    </>
  )
}
export function PlayerID({
  state: s,
  update,
  call,
  codeOnly = false
}: {
  state: FieldState
  update: Update
  call?: string
  codeOnly?: boolean
}) {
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
      {!codeOnly && !s.dead && s.faction !== 3 && !s.leader && (
        <button
          onClick={() => {
            if (Date.now() < until)
              update((d) => {
                if (!d.leader && !d.dead && d.faction === s.faction) {
                  d.faction = 3
                  d.deputy = ''
                  syncTradeAccess(d)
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
function WalletSheet({
  children,
  close,
  full
}: {
  children: React.ReactNode
  close: () => void
  full?: boolean
}) {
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
      aria-label={full ? 'QR-код повноважень' : 'Операція гаманця'}
      onKeyDown={(event) => {
        if (event.key === 'Tab' && !event.defaultPrevented) {
          const controls = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
              'button,input,select,textarea,a[href],[tabindex]'
            )
          ).filter(
            (el) => el.tabIndex >= 0 && !el.matches(':disabled,[inert] *') && el.getClientRects().length
          )
          const first = controls[0],
            last = controls.at(-1)
          if (first && last && event.target === (event.shiftKey ? first : last)) {
            event.preventDefault()
            event.stopPropagation()
            const next = event.shiftKey ? last : first
            next.focus()
          }
        }
        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.stopPropagation()
          event.preventDefault()
          close()
        }
      }}
      className={full ? 'walletSheet fullRole' : 'walletSheet'}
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

function scanHandlers({
  scanId,
  reward,
  prepare,
  tell,
  s,
  read,
  set,
  to,
  paid,
  check,
  game,
  shopRef,
  shop,
  update
}: {
  scanId: React.RefObject<number>
  reward: React.Dispatch<React.SetStateAction<Operation | undefined>>
  prepare: React.Dispatch<
    React.SetStateAction<
      | {
          to: string
          item: string
          amount: number
          dur: number
          discount: number
          call?: string
          kind: string
        }
      | undefined
    >
  >
  tell: React.Dispatch<React.SetStateAction<string>>
  s: import('../../../packages/game-domain/field').FieldState
  read: React.Dispatch<React.SetStateAction<string>>
  set: React.Dispatch<React.SetStateAction<string>>
  to: (id: string, name?: string) => void
  paid: React.RefObject<boolean>
  check: React.Dispatch<React.SetStateAction<boolean>>
  game: Game
  shopRef: React.RefObject<string>
  shop: string
  update: Update
}) {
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
  return { scanPayment, merchantScan }
}
function useOrganizerAddress({
  scanId,
  tell,
  s,
  to,
  setKey,
  organizer,
  game,
  target,
  setLabel,
  authorized
}: {
  scanId: React.RefObject<number>
  tell: React.Dispatch<React.SetStateAction<string>>
  s: import('../../../packages/game-domain/field').FieldState
  to: (id: string, name?: string) => void
  setKey: React.Dispatch<React.SetStateAction<string>>
  organizer: Signer | undefined
  game: Game
  target: string
  setLabel: React.Dispatch<React.SetStateAction<string>>
  authorized: React.RefObject<boolean>
}) {
  const recipients = useRef(new Map<string, { key: string; call: string }>())
  function addressOrganizer(value: string) {
    scanId.current++
    tell('')
    const full = playerId(value)
    const id = full?.id ?? value
    const match =
      full ?? recipients.current.get(id) ?? s.roster.find((m) => m.id === id && !m.out && !m.removed)
    if (match?.key && id !== s.id) {
      recipients.current.set(id, match)
      to(id, match.call)
      setKey(match.key)
    } else {
      to(value)
      setKey('')
    }
  }
  async function findRecipient() {
    if (!organizer || !game.field?.service || !validPlayer(target) || target === s.id) return
    const version = ++scanId.current
    setKey('')
    setLabel('')
    tell('Пошук гравця…')
    try {
      const op = crypto.randomUUID()
      const raw = await seal(
        {
          kind: 'LOOKUP',
          op,
          from: s.id,
          to: target,
          event: game.id,
          ...(game.field.release !== undefined ? { release: game.field.release } : {}),
          issuer: organizer.publicKey,
          stamp: Date.now()
        },
        organizer.secret
      )
      const row = record(await sendPacket({ url: game.field.service + '/' + game.id + '/lookup', raw }))
      if (version !== scanId.current || !authorized.current) return
      if (
        row['op'] !== op ||
        row['id'] !== target ||
        typeof row['key'] !== 'string' ||
        !/^[\w-]{43}$/.test(row['key'])
      )
        throw Error()
      recipients.current.set(target, { key: row['key'], call: displayCall(row['call']) })
      addressOrganizer(target)
      tell('Гравця підтверджено · ' + target)
    } catch {
      if (version === scanId.current && authorized.current)
        tell('Гравця не підтверджено. Перевірте ID та мережу або відскануйте QR гравця.')
    }
  }
  return { addressOrganizer, findRecipient, recipients }
}
function paymentFields({
  page,
  amount,
  set,
  target,
  addressOrganizer,
  to,
  setKey,
  scanId,
  tell,
  read,
  reading,
  organizer,
  game,
  s,
  findRecipient,
  key,
  label,
  update,
  lock,
  recipients
}: ReturnType<typeof useCommerceState> & ReturnType<typeof useOrganizerAddress>) {
  const recipientLabel = () =>
    page === 'wallet'
      ? 'ID отримувача · необов’язково'
      : page === 'organizer'
        ? 'ID гравця або повний код'
        : 'ID кандидата'
  return (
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
            {recipientLabel()}
            <input
              value={target}
              onChange={(e) => {
                if (page === 'organizer') return addressOrganizer(e.target.value.trim())
                to(e.target.value.trim())
                setKey('')
              }}
            />
          </label>
          <button
            onClick={() => {
              scanId.current++
              to('')
              setKey('')
              tell('')
              read(reading === 'id' ? '' : 'id')
            }}
          >
            Сканувати ID
          </button>
          {page === 'organizer' && target && (
            <>
              {organizer && game.field?.service && validPlayer(target) && target !== s.id && (
                <button
                  onClick={asyncAction(findRecipient, () =>
                    tell('Не вдалося виконати дію. Повторіть спробу.')
                  )}
                >
                  {key ? 'Оновити за ID' : 'Знайти за ID'}
                </button>
              )}
              {!key && <small>Без мережі відскануйте ID або вставте повний код із ключем КПК.</small>}
            </>
          )}
          {label && page !== 'wallet' && <small>{label}</small>}
          {page === 'leader' && target && (!validPlayer(target) || target === s.id) && (
            <p role="alert">Потрібен коректний ID іншого гравця</p>
          )}
          {reading === 'id' &&
            recipientScanner({
              scanId,
              page,
              game,
              tell,
              update,
              read,
              to,
              s,
              lock,
              set,
              recipients,
              setKey
            })}
        </>
      )}
    </>
  )
}
function bindOperationSender({
  call,
  invoice,
  paid,
  page,
  reward,
  prepare,
  scanId,
  shopRef,
  read,
  show,
  tell,
  check,
  update,
  game,
  authorized,
  s,
  shop,
  masterShop,
  organizer,
  label,
  lock,
  to,
  setKey,
  set,
  rememberCart,
  setRoleLabel,
  write
}: {
  call: string
  invoice: { code: string; item: string; amount: number } | undefined
  paid: React.RefObject<boolean>
  page: string
  reward: React.Dispatch<React.SetStateAction<Operation | undefined>>
  prepare: React.Dispatch<
    React.SetStateAction<
      | {
          to: string
          item: string
          amount: number
          dur: number
          discount: number
          call?: string
          kind: string
        }
      | undefined
    >
  >
  scanId: React.RefObject<number>
  shopRef: React.RefObject<string>
  read: React.Dispatch<React.SetStateAction<string>>
  show: React.Dispatch<React.SetStateAction<string>>
  tell: React.Dispatch<React.SetStateAction<string>>
  check: React.Dispatch<React.SetStateAction<boolean>>
  update: Update
  game: Game
  authorized: React.RefObject<boolean>
  s: import('../../../packages/game-domain/field').FieldState
  shop: string
  masterShop: boolean
  organizer: Signer | undefined
  label: string
  lock: React.Dispatch<React.SetStateAction<{ code: string; item: string; amount: number } | undefined>>
  to: (id: string, name?: string) => void
  setKey: React.Dispatch<React.SetStateAction<string>>
  set: React.Dispatch<React.SetStateAction<string>>
  rememberCart: React.Dispatch<React.SetStateAction<string>>
  setRoleLabel: React.Dispatch<React.SetStateAction<string>>
  write: (d: { text: string; pos?: number[] }) => void
}) {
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
          if (page === 'organizer' && !game.field?.training && !authorized.current)
            throw Error('Увійдіть у режим майстра')
          if (page === 'leader' && (!controls(d) || d.faction !== s.faction))
            throw Error('Перевірте повноваження')
          if (
            page === 'merchant' &&
            (shopRef.current !== shop ||
              (masterShop ? !authorized.current : !d.trader || d.trader !== s.trader))
          )
            throw Error('Перевірте торговця та магазин')
          result = await issue(
            d,
            game,
            o,
            organizer &&
              (['ROLE', 'REV', 'HEAL', 'ACH'].includes(o.kind) ||
                (masterShop && ['BILL', 'QRWD', 'RPR'].includes(o.kind)))
              ? organizer
              : await device(d),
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
  return { send }
}
function codeReceipt({
  outgoing,
  roleLabel,
  expandRole,
  expandedRole,
  code,
  shown,
  tell,
  s,
  read,
  reading,
  scanPayment,
  show,
  setRoleLabel
}: Pick<
  CommerceModel,
  | 'outgoing'
  | 'roleLabel'
  | 'expandRole'
  | 'expandedRole'
  | 'code'
  | 'shown'
  | 'tell'
  | 's'
  | 'read'
  | 'reading'
  | 'scanPayment'
  | 'show'
  | 'setRoleLabel'
>) {
  return (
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
      {roleLabel && <button onClick={() => expandRole(true)}>Розгорнути QR</button>}
      {roleLabel && expandedRole && (
        <WalletSheet full close={() => expandRole(false)}>
          <Code value={code} />
          <p>{roleLabel}</p>
        </WalletSheet>
      )}
      {!shown?.paidBy && <Code value={code} />}
      {roleLabel && (
        <button
          onClick={asyncAction(
            async () => {
              try {
                await navigator.clipboard.writeText(code)
                tell('Код скопійовано')
              } catch {
                tell('Не вдалося скопіювати. Покажіть QR гравцю.')
              }
            },
            () => tell('Не вдалося виконати дію. Повторіть спробу.')
          )}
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
  )
}
function receiptSummary({
  receipt,
  s,
  inspect,
  show
}: Pick<CommerceModel, 's' | 'inspect' | 'show'> & { receipt: Receipt }) {
  return (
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
          {[...s.ledger, ...s.pendingPayments].find((r) => r.op === receipt.op)?.status ?? receipt.status}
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
  )
}
function paymentSheet({
  cancelPayment,
  inspect,
  receipt,
  s,
  show,
  invoice,
  fields,
  notice,
  reading,
  set,
  amount,
  to,
  target,
  label,
  send
}: Pick<
  CommerceModel,
  | 'cancelPayment'
  | 'inspect'
  | 'receipt'
  | 's'
  | 'show'
  | 'invoice'
  | 'fields'
  | 'notice'
  | 'reading'
  | 'set'
  | 'amount'
  | 'to'
  | 'target'
  | 'label'
  | 'send'
>) {
  return (
    <WalletSheet
      close={() => {
        cancelPayment()
        inspect(undefined)
      }}
    >
      {receipt ? (
        receiptSummary({ receipt, s, inspect, show })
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
              {Number(amount) > s.balance ? 'Бракує' : 'Залишиться'} · {Math.abs(s.balance - Number(amount))}{' '}
              ₴
            </p>
          )}
          <p>
            З рахунку одразу буде списано {amount} ₴ · {target ? party(target, label) : 'Відкритий QR'}
          </p>
          {!target && (
            <p>Різні телефони можуть зарахувати відкритий QR офлайн. Покажіть його лише одному гравцю.</p>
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
            onClick={() => send({ kind: 'PAY', amount: Number(amount), ...(target ? { to: target } : {}) })}
          >
            Списати й показати QR
          </button>
          <button onClick={cancelPayment}>Скасувати</button>
        </>
      )}
    </WalletSheet>
  )
}
function roleCommands({
  s,
  key,
  send,
  target,
  award,
  setAward
}: Pick<CommerceModel, 's' | 'key' | 'send' | 'target' | 'award' | 'setAward'>) {
  return (
    <>
      <button onClick={() => send({ kind: 'ROLE', to: target, key, item: 'trader' })}>Торговець</button>
      <button onClick={() => send({ kind: 'ROLE', to: target, key, item: 'plain' })}>
        Зняти повноваження
      </button>
      {factions.map((team) => (
        <button key={team} onClick={() => send({ kind: 'ROLE', to: target, key, item: 'lead', team })}>
          Лідер · {teams[team]}
        </button>
      ))}
      <button onClick={() => send({ kind: 'HEAL', to: target, key })}>Лікування</button>
      <button onClick={() => send({ kind: 'REV', to: target, key })}>Воскресіння</button>
      <select aria-label="Досягнення" value={award} onChange={(e) => setAward(e.target.value)}>
        {progress(s).map(({ id, label, goal }) => (
          <option key={id} value={id}>
            {label} · {goal}
          </option>
        ))}
      </select>
      <button onClick={() => send({ kind: 'ACH', item: award, to: target, key })}>Надати досягнення</button>
    </>
  )
}
function organizerTools({
  game,
  organizer,
  recipients,
  scanId,
  admin,
  openShop,
  setCart,
  setKey,
  to,
  read,
  tell,
  s,
  update,
  search,
  enterLab,
  authorized,
  key,
  send,
  target,
  award,
  setAward
}: Pick<
  CommerceModel,
  | 'game'
  | 'organizer'
  | 'recipients'
  | 'scanId'
  | 'admin'
  | 'openShop'
  | 'setCart'
  | 'setKey'
  | 'to'
  | 'read'
  | 'tell'
  | 's'
  | 'update'
  | 'search'
  | 'enterLab'
  | 'authorized'
  | 'key'
  | 'send'
  | 'target'
  | 'award'
  | 'setAward'
>) {
  function schedules() {
    return (
      <>
        {' '}
        {organizer && !game.field?.service && !game.field?.training && <Schedule state={s} update={update} />}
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
      </>
    )
  }
  return (
    <>
      {!game.field?.training && (
        <OrganizerAccess
          key={game.id + game.field?.authority}
          event={game.id}
          authority={game.field?.authority ?? ''}
          signer={organizer}
          change={(pair) => {
            recipients.current.clear()
            scanId.current++
            admin(pair)
            openShop(false)
            setCart([])
            setKey('')
            to('')
            read('')
            tell('')
          }}
        />
      )}
      {(game.field?.training || organizer) && (
        <>
          <p>{game.field?.training ? 'Тренувальний доступ' : 'Ключ завантажено'} · Скануйте ID отримувача</p>
          {organizer && (
            <button
              onClick={() => {
                scanId.current++
                read('')
                tell('')
                to('')
                setKey('')
                openShop(true)
              }}
            >
              Режим торговця
            </button>
          )}
          <MapEditor game={game} s={s} update={update} signer={organizer} />
          {organizer && !game.field?.training && (
            <>
              {search && <Finder search={search} />}
              <PrintCards game={game} signer={organizer} />
              <button onClick={() => enterLab(() => authorized.current)}>Відкрити симулятор</button>
              <small>
                Окремий тестовий гравець. Вихід або перезапуск поверне до збереженої гри й завершить доступ
                майстра.
              </small>
            </>
          )}
          {schedules()}
          {key && roleCommands({ s, key, send, target, award, setAward })}
        </>
      )}
    </>
  )
}
function merchantTools({
  game,
  shop,
  setCart,
  rememberCart,
  select,
  prepare,
  reward,
  read,
  masterShop,
  authorized,
  cart,
  s,
  update,
  send,
  reading,
  merchantScan,
  tell,
  hand,
  confirm,
  fields,
  amount,
  request
}: Pick<
  CommerceModel,
  | 'game'
  | 'shop'
  | 'setCart'
  | 'rememberCart'
  | 'select'
  | 'prepare'
  | 'reward'
  | 'read'
  | 'masterShop'
  | 'authorized'
  | 'cart'
  | 's'
  | 'update'
  | 'send'
  | 'reading'
  | 'merchantScan'
  | 'tell'
  | 'hand'
  | 'confirm'
  | 'fields'
  | 'amount'
  | 'request'
>) {
  return (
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
        master={masterShop ? () => authorized.current : undefined}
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
      {reading === 'payment' && (
        <Scanner read={asyncAction(merchantScan, () => tell('Не вдалося виконати дію. Повторіть спробу.'))} />
      )}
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
        <Scanner read={asyncAction(merchantScan, () => tell('Не вдалося виконати дію. Повторіть спробу.'))} />
      )}
      {hand && hand.shop === shop && <button onClick={() => send(hand)}>Підтвердити винагороду</button>}
      <h2>Каса</h2>
      <p>Баланс · {s.balance} ₴</p>
      {!confirm && fields}
      <p>Змінює баланс цього КПК торговця.</p>
      {[1, -1].map((d) => (
        <button
          key={d}
          disabled={!/^\d+$/.test(amount) || !Number(amount) || (d < 0 && Number(amount) > s.balance)}
          onClick={() =>
            update((x) => {
              if ((masterShop ? authorized.current : x.trader) && !x.dead) post(x, d * Number(amount), 'Каса')
            })
          }
        >
          {d > 0 ? 'Нарахувати' : 'Зняти з каси'} · {amount || 0} ₴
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
        <Scanner read={asyncAction(merchantScan, () => tell('Не вдалося виконати дію. Повторіть спробу.'))} />
      )}
      {request && (
        <>
          <p>
            {request.item} · {request.dur}% · {party(request.to, request.call)} · Знижка {request.discount}%
          </p>
          <button onClick={() => send(request)}>Ремонт · {request.amount} ₴</button>
          <button onClick={() => send({ ...request, amount: 0 })}>Сплачено готівкою · 0 ₴ з рахунку</button>
        </>
      )}
    </>
  )
}

function paymentActions({
  receipt,
  confirm,
  cancelPayment,
  inspect,
  s,
  show,
  invoice,
  fields,
  notice,
  reading,
  set,
  amount,
  to,
  target,
  label,
  send,
  page,
  organizer,
  game,
  masterShop,
  scanId,
  read,
  tell,
  prepare,
  reward,
  openShop
}: CommerceModel) {
  return (
    <>
      {' '}
      {(receipt || confirm) &&
        paymentSheet({
          cancelPayment,
          inspect,
          receipt,
          s,
          show,
          invoice,
          fields,
          notice,
          reading,
          set,
          amount,
          to,
          target,
          label,
          send
        })}
      {page !== 'wallet' &&
        page !== 'merchant' &&
        (page !== 'organizer' || organizer || game.field?.training) &&
        fields}
      {masterShop && !confirm && (
        <button
          onClick={() => {
            scanId.current++
            read('')
            tell('')
            to('')
            set('')
            prepare(undefined)
            reward(undefined)
            openShop(false)
          }}
        >
          До майстра гри
        </button>
      )}
    </>
  )
}
function walletActions({
  page,
  s,
  masterShop,
  requestAmount,
  requestMoney,
  send,
  show,
  paid,
  lock,
  to,
  read,
  check
}: CommerceModel) {
  return (
    <>
      {' '}
      {(page === 'wallet' || (page === 'merchant' && (s.trader || masterShop))) && (
        <details>
          <summary>Рахунки на оплату</summary>
          <label>
            Запитати, ₴
            <input inputMode="numeric" value={requestAmount} onChange={(e) => requestMoney(e.target.value)} />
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
    </>
  )
}
function leaderActions({
  page,
  s,
  reading,
  target,
  game,
  syncStatus,
  send,
  update,
  show,
  pay,
  place,
  locate,
  draft,
  write,
  share,
  key
}: CommerceModel) {
  return (
    <>
      {' '}
      {page === 'leader' && controls(s) && !reading && !target && (
        <Roster
          online={!!game.field?.service && !game.field.training}
          {...{ syncStatus, s, send, update, show, pay, place, locate, draft, write, share }}
        />
      )}
      {page === 'leader' && controls(s) && (
        <button
          disabled={!validPlayer(target) || target === s.id}
          onClick={() => send({ kind: 'JOIN', ...(key ? { key } : {}), to: target, team: s.faction })}
        >
          Прийняти до фракції · {teams[s.faction]}
        </button>
      )}
    </>
  )
}
function roleTools({
  page,
  game,
  organizer,
  recipients,
  scanId,
  admin,
  openShop,
  setCart,
  setKey,
  to,
  read,
  tell,
  s,
  update,
  search,
  enterLab,
  authorized,
  key,
  send,
  target,
  award,
  setAward,
  masterShop,
  shop,
  rememberCart,
  select,
  prepare,
  reward,
  cart,
  reading,
  merchantScan,
  hand,
  confirm,
  fields,
  amount,
  request
}: CommerceModel) {
  return (
    <>
      {' '}
      {page === 'organizer' &&
        organizerTools({
          game,
          organizer,
          recipients,
          scanId,
          admin,
          openShop,
          setCart,
          setKey,
          to,
          read,
          tell,
          s,
          update,
          search,
          enterLab,
          authorized,
          key,
          send,
          target,
          award,
          setAward
        })}
      {page === 'merchant' &&
        (s.trader || masterShop) &&
        merchantTools({
          game,
          shop,
          setCart,
          rememberCart,
          select,
          prepare,
          reward,
          read,
          masterShop,
          authorized,
          cart,
          s,
          update,
          send,
          reading,
          merchantScan,
          tell,
          hand,
          confirm,
          fields,
          amount,
          request
        })}
    </>
  )
}
function ledgerHistory({ page, s, inspect }: CommerceModel) {
  return (
    <>
      {' '}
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
  )
}

function recipientScanner({
  scanId,
  page,
  game,
  tell,
  update,
  read,
  to,
  s,
  lock,
  set,
  recipients,
  setKey
}: Pick<
  Parameters<typeof paymentFields>[0],
  | 'scanId'
  | 'page'
  | 'game'
  | 'tell'
  | 'update'
  | 'read'
  | 'to'
  | 's'
  | 'lock'
  | 'set'
  | 'recipients'
  | 'setKey'
>) {
  return (
    <Scanner
      read={asyncAction(
        async (v: string) => {
          const version = ++scanId.current
          const player = playerId(v)
          if (!player && page === 'leader') {
            const raw = v.trim()
            const report = await verify(raw, game.id)
            if (version !== scanId.current) return
            if (report?.kind !== 'MRK') return tell('Потрібен ID гравця або QR з мітками')
            let result = ''
            update(
              async (d) => {
                if (version !== scanId.current) return
                result = await receive(d, game, raw)
              },
              () => {
                if (version !== scanId.current) return
                tell(result)
                read('')
              }
            )
            return
          }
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
            if (page === 'organizer') recipients.current.set(player.id, player)
            to(player.id, player.call)
            setKey(player.key)
            tell('')
            read('')
          } else {
            to('')
            setKey('')
            tell('Потрібен ID іншого гравця')
          }
        },
        () => tell('Не вдалося виконати дію. Повторіть спробу.')
      )}
    />
  )
}
