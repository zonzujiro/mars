import { prices } from '../simulation/catalog.js'
import { invoiceSheet } from './commerce.js'
import { draw } from './navigation.js'
import { qr } from './codes.js'
import { sceneCode, finishTrade, purchaseResult, showReceipt } from './scenes.js'
import { esc, money, b, tag } from '../views/controls.js'
import { settle } from './records.js'
import { purchase } from '../simulation/wallet.js'
import { details } from '../views/history.js'
import { eventBy } from '../views/objectives.js'

export function onStock(ctx, { k }) {
  if (
    Object.hasOwn(prices, k) &&
    (ctx.state.role === 2 || (ctx.state.p.team === 'bandit' && ['SECRET', 'OTHER'].includes(k)))
  )
    return invoiceSheet(ctx, k)
  return
}

export function onPending(ctx, { k }) {
  const bill = k ? ctx.state.p.bills.find((x) => x.id === k) : ctx.state.p.bills[0]
  if (
    ctx.ports.flow === 'trade' &&
    ctx.state.p === ctx.state.seller &&
    !ctx.state.paid &&
    bill.key !== 'PAY'
  ) {
    ctx.patch({ invoice: bill })
    draw(ctx)
    return qr(
      ctx,
      sceneCode(ctx, bill),
      esc(bill.reason) + ' · ' + money(bill.sum),
      b('buyerScan', 'До сканера покупця', 'primary')
    )
  }
  return qr(
    ctx,
    bill,
    esc(bill.reason) + ' · ' + money(bill.sum),
    tag('Після оплати відкрийте «Сканер» і зчитайте квитанцію платника.') +
      b('mock:' + bill.id, 'Демо · оплату отримано', 'row')
  )
}

export function onMock(ctx, { k }) {
  settle(ctx, 'Верес', k)
  ctx.patch({ page: 'Гаманець' })
  return draw(ctx)
}

export function onBuy(ctx) {
  const content =
    ctx.ports.flow === 'trade' && ctx.state.relay && ctx.state.invoice?.id === ctx.state.pending?.id
      ? ctx.state.invoice?.secret
      : ctx.state.pending?.secret
  const result = purchase(ctx.state.p, ctx.ports.uid, ctx.state.pending, content)
  if (result.error) return ctx.ports.browser.toast(result.error)
  const { receipt, secretDoc } = result
  ctx.replacePlayer(result.player)
  if (ctx.ports.flow === 'trade' && ctx.state.p === ctx.state.buyer && ctx.state.invoice?.id === receipt.id) {
    ctx.patch({ sceneReceipt: receipt })
    ctx.patch({ paid: true })
    ctx.patch({ transfer: '' })
    if (ctx.state.relay) finishTrade(ctx)
    ctx.patch({ page: 'Гаманець' })
    ctx.patch({ trail: [] })
    draw(ctx)
    return ctx.state.received ? purchaseResult(ctx, secretDoc) : showReceipt(ctx)
  }
  draw(ctx)
  return qr(ctx, receipt, 'Квитанція для продавця', secretDoc ? details(ctx.model(), secretDoc) : '')
}

export function onReceipt(ctx, { k }) {
  return qr(ctx, eventBy(ctx.model(), k).receipt, 'Квитанція')
}
