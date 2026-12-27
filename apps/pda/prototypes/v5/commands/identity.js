import { go, goBack, draw } from './navigation.js'
import { qr } from './codes.js'
import { profile } from './character.js'
import { change } from './factions.js'
import { selectLayout } from './layout.js'
import { tag, teamName } from '../views/controls.js'
import { log } from './records.js'
import { ceremony } from './scenes.js'
import { docs } from '../simulation/catalog.js'
import { invoiceSheet } from './commerce.js'

export function onGo(ctx, { k }) {
  return go(ctx, k)
}

export function onBack(ctx) {
  return goBack(ctx)
}

export function onAuthorize(ctx) {
  if (ctx.state.role === 3 && ctx.state.packet?.kind === 'reentry')
    return qr(
      ctx,
      { kind: 'activation', to: ctx.state.packet.to },
      'Активація · ' + ctx.state.packet.callsign
    )
  return
}

export function onNew(ctx) {
  return profile(ctx, true)
}

export function onProfile(ctx) {
  return profile(ctx, false)
}

export function onTeam(ctx, { k }) {
  if (ctx.state.p.team !== k) change(ctx, k, 'Демо')
  ctx.patch({ page: 'Стан' })
  return draw(ctx)
}

export function onRole(ctx, { k }) {
  ctx.patch({ role: +k })
  selectLayout(ctx)
  ctx.patch({ trail: [] })
  ctx.patch({ page: 'Стан' })
  return go(ctx, ['Стан', 'Керування фракцією', 'Торгівля', 'Майстер гри'][ctx.state.role])
}

export function onLeave(ctx) {
  return ctx.ports.browser.confirmSheet(
    'Залишити фракцію?',
    tag(
      'Ви перейдете до Вільних.' + (ctx.state.role === 1 ? ' Ви втратите доступ до керування фракцією.' : '')
    ),
    'join:free',
    'Стати Вільним',
    true
  )
}

export function onExpelled(ctx) {
  change(ctx, 'free', 'Виключення')
  if (ctx.state.page !== 'Симуляція') ctx.patch({ page: 'Стан' })
  return draw(ctx)
}

export function onJoin(ctx, { k }) {
  change(ctx, k, k === 'free' ? 'Вихід' : 'Запрошення / перехід')
  log(ctx, 'scan', 'Зміна фракції', teamName(ctx.model(), k), {}, false)
  ctx.patch({ page: 'Стан' })
  draw(ctx)
  return ceremony(ctx)
}

export function onId(ctx) {
  return qr(ctx, { kind: 'id', team: ctx.state.p.team }, ctx.state.p.name)
}

export function onShare(ctx, { k }) {
  return qr(ctx, { kind: 'doc', code: k }, docs[k][0])
}

export function onRequest(ctx) {
  return invoiceSheet(ctx, 'PAY')
}
