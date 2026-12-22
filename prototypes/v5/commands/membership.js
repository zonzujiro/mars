import { report, addMember, change } from './factions.js'
import { qr } from './codes.js'
import { draw } from './navigation.js'
import { ceremony } from './scenes.js'
import { log } from './records.js'
import { goods } from '../simulation/catalog.js'

export function onReport(ctx) {
  return report(ctx)
}

export function onApprove(ctx) {
  const x = ctx.state.packet
  addMember(ctx, x.from, x.name, x.team)
  return qr(ctx, { kind: 'approval', team: ctx.state.p.team, to: x.from, ref: x.ref }, 'Для ' + x.name)
}

export function onAccept(ctx) {
  ctx.updatePlayer({ seen: [...ctx.state.p.seen, ctx.state.packet.id] })
  change(ctx, ctx.state.packet.team, 'Запрошення · ' + ctx.state.packet.name)
  ctx.patch({ page: 'Стан' })
  ctx.patch({ transfer: '' })
  draw(ctx)
  return ceremony(ctx)
}

export function onTake(ctx) {
  if (!ctx.state.packet || ctx.state.p.seen.includes(ctx.state.packet.id))
    return ctx.ports.browser.toast('Цей QR уже використано')
  ctx.updatePlayer({ seen: [...ctx.state.p.seen, ctx.state.packet.id] })
  ctx.updatePlayer({ items: [...ctx.state.p.items, ctx.state.packet.code] })
  log(ctx, 'scan', goods[ctx.state.packet.code], 'Додано до спорядження через QR')
  ctx.patch({ page: 'Спорядження' })
  return draw(ctx)
}
