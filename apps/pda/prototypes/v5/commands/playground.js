import { goods, prices } from '../simulation/catalog.js'
import { eventId } from '../views/organization.js'
import { applyHealth } from './field.js'
import { draw, go } from './navigation.js'
import { log, pay } from './records.js'
import { receive } from './scanner.js'

// Fixtures affect the standalone playground only. Invoices still require player confirmation.
export function onFixture(ctx, { k }) {
  if (ctx.ports.pilot || ctx.ports.flow || !ctx.ports.browser.demoScanner()) return
  const p = ctx.state.p
  if (['MED', 'RAD', 'SUIT'].includes(k)) {
    ctx.updatePlayer({ items: [...p.items, k] })
    log(ctx, 'kit', goods[k], 'Видано в симуляторі')
    return go(ctx, 'Спорядження')
  }
  if (['billMED', 'billRAD', 'billSUIT'].includes(k)) {
    const key = k.slice(4)
    return receive(
      ctx,
      'M5:' +
        JSON.stringify({
          game: eventId(ctx.model()),
          kind: 'sale',
          key,
          sum: prices[key],
          reason: goods[key],
          name: 'Лис',
          from: 'demo',
          id: ctx.ports.uid()
        })
    )
  }
  if (k === 'empty' || k === 'fund') {
    const delta = k === 'empty' ? -p.cash : 100
    if (delta) pay(ctx, delta, 'Тестовий баланс', 'Симулятор')
    return go(ctx, 'Гаманець')
  }
  if (k === 'dose25' || k === 'dose50') {
    applyHealth(ctx, 'dose', Number(k.slice(4)), 'Радіація')
  } else if (k === 'next') {
    const seconds = Math.min(...[p.storm, p.active, p.wound].filter((n) => n > 0))
    if (!Number.isFinite(seconds)) return ctx.ports.browser.toast('Немає активного відліку')
    applyHealth(ctx, 'tick', seconds)
  } else if (['10', '300', '600'].includes(k)) {
    applyHealth(ctx, 'tick', Number(k))
  } else return
  return draw(ctx)
}
