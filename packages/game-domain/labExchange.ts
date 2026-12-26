import { initialField, type FieldState } from './field.ts'
import { issue, receive, post } from './exchange.ts'
import { keys, verify, type Operation } from './operations.ts'
import { repair } from './equipment.ts'
import { repairRequest, catalog } from './trade.ts'
import { scan } from './items.ts'
import { checkpoint } from './missions.ts'
import type { Info } from '../contracts/package.ts'

export function stock(s: FieldState, g: Info, item: string) {
  if (!g.field?.training || g.field.service) throw Error('Лише тренування')
  const code = item + '-' + crypto.randomUUID().toUpperCase()
  return scan(s, 'MARS:' + g.id + ':' + code, { ...g, field: { ...g.field, stock: [code] } })
}

export class Peers {
  signer = keys()
  authority = keys()
  last = ''
  lastKind = ''
  invoice?: { peer: FieldState; bill: string }
  hand = ''

  async act(s: FieldState, g: Info, action: string, present?: (raw: string) => void) {
    if (!g.field?.training || g.field.service) throw Error('Лише тренування')
    const signer = await this.signer
    s.publicKey = signer.publicKey
    const [kind, item, shop] = action.split(':')
    if (!kind) throw Error('Невідома дія')
    const peer = initialField(crypto.randomUUID(), s.profile, Date.now()),
      key = await keys()
    peer.publicKey = key.publicKey
    const root = initialField('operator', s.profile, Date.now())
    const command = async (target: FieldState, kind: string, item?: string, team?: number) =>
      issue(
        root,
        g,
        {
          kind,
          ...(item !== undefined ? { item } : {}),
          ...(team !== undefined ? { team } : {}),
          to: target.id,
          key: target.publicKey
        },
        await this.authority
      )
    const accept = async (raw: string) => {
      this.lastKind = kind
      this.last = raw
      if (present && ['SALE', 'REPR', 'JOIN'].includes(kind)) {
        present(raw)
        return 'Перевірте пропозицію на КПК'
      }
      return receive(s, g, raw)
    }
    const send = async (op: Operation) => accept(await issue(peer, g, op, key))
    if (kind === 'repeat') {
      if (present) {
        present(this.last)
        return 'Код передано повторно'
      }
      return receive(s, g, this.last)
    }
    if (kind === 'ID') {
      const code = 'MARS:ID:1:' + peer.id + ':' + key.publicKey
      if (!present) return scan(s, code, g)
      present(code)
      return 'ID передано на КПК'
    }
    if (['ROLE', 'HEAL', 'REV', 'ACH'].includes(kind))
      return accept(await command(s, kind, item, shop ? +shop : undefined))
    if (kind === 'JOIN' && item) {
      await receive(peer, g, await command(peer, 'ROLE', 'lead', +item))
      return send({ kind, team: +item, to: shop ? 'other' : s.id })
    }
    if (kind === 'PAY') {
      post(peer, 300, 'Тест')
      return send({ kind, amount: 300, to: item ? 'other' : s.id })
    }
    if (['QST', 'QSTEP', 'NOTE'].includes(kind)) return checkpoint(s, g, 'MARS:' + g.id + ':' + action)
    if (kind === 'HAND' && item) {
      this.hand = await issue(s, g, { kind, item }, signer)
      return 'Передано торговцю · ' + item
    }
    if (kind === 'wrongRole') return send({ kind: 'SALE', shop: 'T1', amount: 300, item: 'MED50', to: s.id })
    const trade = async () => {
      await receive(peer, g, await command(peer, 'ROLE', 'trader'))
      const reward = async () => {
        const b = await verify(this.hand, g.id)
        const mission = g.field?.missions?.find(
          (m) => m.id === b?.item && (m.shop === item || (!g.field?.splitShops && item === 'T'))
        )
        if (!item || !mission || b?.kind !== 'HAND' || b.from === peer.id)
          return 'Перевірте магазин і передачу'
        return send({ kind, item: mission.id, shop: item, to: b.from })
      }
      if (kind === 'QRWD') return reward()
      if (kind === 'SALE' && item && shop) {
        const offer = catalog(shop).find((x) => x.item === item)
        if (offer) return send({ kind, item, shop, to: s.id, amount: offer.amount })
      }
      if (kind === 'myBill') {
        const bill = await issue(s, g, { kind: 'BILL', amount: 600, item: 'Аптечка ×2', shop: 'T1' }, signer)
        post(peer, 600, 'Тест')
        return send({ kind: 'PAY', to: s.id, amount: 600, bill })
      }
      if (kind === 'BILL') {
        const bill = await issue(peer, g, { kind, amount: 600, item: 'Аптечка ×2', shop: 'T1' }, key)
        this.invoice = { peer, bill }
        return 'Аптечка ×2 · 600 ₴ · підтвердіть оплату'
      }
      if (kind === 'settle' && this.invoice) {
        const { peer, bill } = this.invoice
        const payment = await issue(s, g, { kind: 'PAY', bill, to: peer.id, amount: 600 }, signer)
        await receive(peer, g, payment)
        return 'Каса торговця · ' + peer.till.total + ' ₴'
      }
      if (kind === 'REPR') {
        const q = repair(s)
        if (!q) return 'Потрібен пошкоджений костюм'
        const request = repairRequest(['MARS', g.id, kind, s.id, q.kind, q.dur, q.discount].join(':'), g.id)
        if (request) return send({ ...request, amount: item === 'cash' ? 0 : request.amount })
      }
      throw Error('Невідома дія')
    }
    return trade()
  }
}
