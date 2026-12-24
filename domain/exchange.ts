import { records } from './missions.ts'
import { log } from './fieldState.ts'
import { command, factions } from './roles.ts'
import { purchase, validTrade } from './trade.ts'
import type { FieldState } from './fieldState.ts'
import { validAmount, verify, seal, type Operation, type Envelope } from './operations.ts'
import type { Info } from '../contracts/package.ts'
export type Signer = { publicKey: string; secret: string }
export function post(s: FieldState, amount: number, label: string) {
  if (!Number.isSafeInteger(amount) || s.balance + amount < 0 || !Number.isSafeInteger(s.balance + amount))
    throw Error('Недостатньо коштів або некоректна сума')
  s.balance += amount
  if (amount > 0) s.earned += amount
  const evicted = s.ledger[19]
  if (evicted?.code && evicted.status !== 'Застосовано') s.pendingPayments = [evicted, ...s.pendingPayments]
  s.ledger = [{ time: s.time, amount, label }, ...s.ledger].slice(0, 20)
}
export async function authorized(g: Info, b: Envelope, role: string) {
  if (!b.proof) return false
  const grant = await verify(b.proof, g.id)
  return (
    !!grant &&
    grant.kind === 'ROLE' &&
    grant.item === role &&
    grant.to === b.from &&
    grant.key === b.issuer &&
    (grant.issuer === g.field?.authority || !!g.field?.training) &&
    (role !== 'lead' || grant.team === b.team)
  )
}
export async function issue(s: FieldState, g: Info, o: Operation, key: Signer) {
  if (s.dead) throw Error('Спочатку відродіться')
  const b: Envelope = { ...o, event: g.id, op: crypto.randomUUID(), from: s.id, issuer: key.publicKey }
  if (['ROLE', 'REV', 'HEAL', 'ACH'].includes(o.kind)) {
    if (!o.to || !o.key || (!g.field?.training && key.publicKey !== g.field?.authority))
      throw Error('Потрібні ключ організатора та ID')
    b.stamp = Date.now()
  } else if (o.kind === 'JOIN') {
    b.proof = s.leader
    if (!o.to || !factions.includes(o.team!) || !(await authorized(g, b, 'lead')))
      throw Error('Лише для лідера')
  } else if (o.kind === 'PAY') {
    if (
      !validAmount(o.amount) ||
      o.to === s.id ||
      o.amount > s.balance ||
      (o.to !== undefined && !/^[a-zA-Z0-9-]{1,96}$/.test(o.to))
    )
      throw Error('Перевірте суму та отримувача')
  } else if (o.kind === 'COPY') {
    const record = records(g).find((r) => r.id === o.item)
    if (!record || !(s.notes.includes(record.code) || s.copies.includes(record.id)))
      throw Error('Спочатку відкрийте матеріал')
  } else if (o.kind === 'HAND') {
    const m = g.field?.missions?.find((m) => m.id === o.item)
    if (!m || s.steps[m.id] !== m.steps.length - 1) throw Error('Етап не завершено')
  } else if (o.kind === 'QRWD' || validTrade(o)) {
    b.proof = s.trader
    if (!(await authorized(g, b, 'trader'))) throw Error('Лише для торговця')
  } else throw Error('Доступ заборонено')
  const code = await seal(b, key.secret)
  if (o.kind === 'PAY') {
    post(s, -o.amount!, 'Переказ · ' + (o.to || 'QR'))
    s.ledger[0].code = code
    s.ledger[0].op = b.op
    s.ledger[0].status = o.to && g.field?.service ? 'У черзі' : 'QR · отримання невідоме'
    s.given += o.amount!
    log(s, 'Переказ · −' + o.amount + ' ₴')
  }
  s.lastCode = code
  if (g.field?.service && !g.field.training && ['PAY', 'ROLE', 'HEAL', 'ACH', 'REV'].includes(o.kind)) {
    s.dispatchId = b.op
    s.outbox = [...s.outbox, code]
  }
  return code
}
export async function receive(s: FieldState, g: Info, raw: string) {
  const b = await verify(raw, g.id)
  if (!b || b.from === s.id || (b.to && b.to !== s.id) || s.used.includes(b.op) || s.rejected.includes(b.op))
    return 'Код недійсний, чужий або вже використаний'
  if (b.kind === 'COPY') {
    const n = records(g).find((n) => n.id === b.item)
    if (!n) return 'Невідомий матеріал'
    if (s.notes.includes(n.code) || s.copies.includes(n.id)) return 'Уже в журналі'
    s.copies = [...s.copies, n.id]
    s.acquired = { ...s.acquired, [n.id]: s.time }
    s.used = [...s.used, b.op]
    log(s, 'Від гравця · ' + n.title)
    return 'Від гравця · ' + n.title
  }
  if (b.kind === 'HAND') return 'Відкрийте Торгівлю · Здача завдання'
  let message = ''
  if (
    ['ROLE', 'HEAL', 'ACH', 'REV'].includes(b.kind) &&
    (g.field?.training || b.issuer === g.field?.authority)
  ) {
    message = command(s, b, raw)
    if (!message) return 'Перевірте роль, стан та отримувача'
  } else if (s.dead) return 'Спочатку відродіться'
  else if (
    b.kind === 'JOIN' &&
    b.to &&
    !s.leader &&
    factions.includes(b.team!) &&
    (await authorized(g, b, 'lead'))
  ) {
    if (s.faction === b.team) return 'Ви вже у цій фракції'
    s.faction = b.team!
    message = 'Вступ підтверджено'
  } else if (b.kind === 'PAY' && validAmount(b.amount)) {
    post(s, b.amount, 'Від ' + b.from)
    message = 'Зараховано ' + b.amount + ' ₴'
  } else if (b.kind === 'QRWD' && b.to && (await authorized(g, b, 'trader'))) {
    const m = g.field?.missions?.find((m) => m.id === b.item && m.shop === b.shop)
    if (!m || s.steps[m.id] !== m.steps.length - 1) return 'Перевірте завдання й торговця'
    post(s, m.reward, m.title)
    s.completed = [...s.completed, m.id]
    s.steps = { ...s.steps, [m.id]: m.steps.length }
    message = m.title + ' · +' + m.reward + ' ₴' + (m.prop ? ' · Заберіть у торговця: ' + m.prop : '')
  } else if (validTrade(b) && (await authorized(g, b, 'trader'))) {
    const name = purchase(s, b)
    if (!name) return 'Перевірте кошти та спорядження'
    if (b.amount) post(s, -b.amount, name)
    message = name + ' · сплачено ' + b.amount + ' ₴'
  } else return 'Код не прийнято'
  log(s, message, b.kind, b.op)
  if (g.field?.service && !g.field.training) s.claims = [...s.claims, raw]
  s.used = [...s.used, b.op]
  return message
}
