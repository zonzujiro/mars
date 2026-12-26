import { draw } from './navigation.js'
import { applyHealth } from './field.js'
import { tag } from '../views/controls.js'
import { pay, log } from './records.js'

export function onRun(ctx) {
  ctx.patch({ running: !ctx.state.running })
  return draw(ctx)
}

export function onTick(ctx) {
  applyHealth(ctx, 'tick', 60)
  return draw(ctx)
}

export function onAnnounce(ctx) {
  if (ctx.state.p.active || ctx.state.p.storm) return ctx.ports.browser.toast('Викид уже запущено')
  return ctx.ports.browser.confirmSheet(
    'Оголосити викид?',
    tag(
      ctx.state.p.sensorRules
        ? 'Через 5 хв почнеться опромінення. Захист на базі або в укритті.'
        : 'Через 2 хв персонажі поза базою загинуть.'
    ),
    'storm',
    'Оголосити викид',
    true
  )
}

export function onStorm(ctx) {
  applyHealth(ctx, 'startStorm')
  if (ctx.state.page !== 'Симуляція') ctx.patch({ page: 'Стан' })
  return draw(ctx)
}

export function onReward(ctx) {
  pay(ctx, 500, 'Доставка вантажу', 'Торговець Лис', true)
  return draw(ctx)
}

export function onRad(ctx) {
  applyHealth(ctx, 'place', 'Радіація')
  applyHealth(ctx, 'radiate')
  if (ctx.state.page !== 'Симуляція') ctx.patch({ page: 'Стан' })
  return draw(ctx)
}

export function onShelter(ctx, { a }) {
  applyHealth(ctx, 'place', a === 'safe' ? '' : 'Укриття')
  return draw(ctx)
}

export function onHeal(ctx) {
  const was = ctx.state.p.hp
  ctx.updatePlayer({ hp: Math.min(100, ctx.state.p.hp + 25) })
  if (ctx.state.p.hp !== was) log(ctx, 'hp', 'Лікування', 'Здоров’я ' + was + '% → ' + ctx.state.p.hp + '%')
  return draw(ctx)
}
