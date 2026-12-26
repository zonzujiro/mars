import { record, credit, emptyOffice } from './events.js'

export function settleInvoice(player, uid, name, id) {
  const bill = player.bills?.find((b) => b.id === id)
  if (!bill) return player
  const { player: next, event } = credit(player, uid, bill.sum, bill.reason, 'Від · ' + name, true, {
    invoiceId: id
  })
  const result = { ...next, bills: player.bills.filter((b) => b.id !== id) }
  if (bill.key !== 'PAY') {
    const office = player.office ?? emptyOffice()
    result.office = { ...office, sales: [event.id, ...office.sales] }
  }
  return result
}

export function purchase(player, uid, bill, content) {
  if (!bill || player.seen.includes(bill.id)) return { error: 'Уже сплачено' }
  if (player.cash < bill.sum) return { error: 'Недостатньо коштів' }
  const { id, sum, key, reason, name, from } = bill
  const receipt = { kind: 'receipt', id, sum, to: from }
  const payment = credit(player, uid, -sum, reason, 'Кому · ' + name, false, { receipt, batch: id })
  const bought = ['MED', 'RAD', 'SUIT'].includes(key)
  const next = {
    ...payment.player,
    seen: [...player.seen, id],
    items: bought ? [...player.items, key] : player.items
  }
  const secret =
    key === 'SECRET' && content
      ? record(next, uid, 'doc', reason, content, { via: 'Придбано · ' + name, batch: id, unread: false })
      : null
  const scan = record(secret?.player ?? next, uid, 'scan', 'Рахунок · ' + reason, name, { batch: id })
  return { player: scan.player, receipt, secretDoc: secret?.event }
}
