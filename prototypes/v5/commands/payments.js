import { exchange, moneyReview } from './commerce.js'
import { money, tag } from '../views/controls.js'
import { pay } from './records.js'
import { draw } from './navigation.js'

export function onExchange(ctx) {
  return exchange(ctx)
}

export function onQuote(ctx, { amount }) {
  const incoming = ctx.ports.modal.querySelector('input[name=direction]:checked').value === 'in'
  const fee = Math.ceil(amount * 0.1)
  if (
    !Number.isSafeInteger(amount) ||
    amount <= fee ||
    (!incoming && amount > ctx.state.p.cash) ||
    (incoming && !Number.isSafeInteger(ctx.state.p.cash + amount - fee))
  )
    return ctx.ports.browser.toast('Перевірте суму та залишок')
  ctx.patch({ quote: { amount, fee, incoming } })
  return moneyReview(
    ctx,
    'Отримати ' + money(amount - fee) + (incoming ? ' на КПК' : ' готівкою'),
    tag((incoming ? 'Готівка' : 'КПК') + ' −' + money(amount) + ' · комісія ' + money(fee)),
    'convert',
    'Підтвердити обмін'
  )
}

export function onConvert(ctx) {
  if (!ctx.state.quote) return
  const { amount, fee, incoming } = ctx.state.quote
  if (!incoming && amount > ctx.state.p.cash) return ctx.ports.browser.toast('Недостатньо коштів на КПК')
  pay(
    ctx,
    incoming ? amount - fee : -amount,
    'Обмін · ' + (incoming ? 'на КПК' : 'на готівку'),
    'Комісія ' + money(fee)
  )
  ctx.patch({ quote: null })
  return draw(ctx)
}
