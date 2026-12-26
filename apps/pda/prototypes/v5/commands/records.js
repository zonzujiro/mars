import { record, credit } from '../simulation/events.js'
import * as quests from '../simulation/quests.js'
import { teamName } from '../views/controls.js'
import { settleInvoice } from '../simulation/wallet.js'

export function log(ctx, k, t, detail, extra, notify) {
  const result = record(ctx.state.p, ctx.ports.uid, k, t, { detail, extra, notify })
  ctx.replacePlayer(result.player)
  return result.event
}

export function pay(ctx, amount, reason, who, notify, extra) {
  ctx.replacePlayer(credit(ctx.state.p, ctx.ports.uid, amount, { reason, who, notify, extra }).player)
}

export function discover(ctx, code, via) {
  const result = quests.discover(
    ctx.state.p,
    ctx.state.role,
    teamName(ctx.model(), ctx.state.p.team),
    ctx.ports.uid,
    code,
    via
  )
  ctx.replacePlayer(result.player)
  return result.event
}

export function advance(ctx) {
  ctx.replacePlayer(
    quests.advance(ctx.state.p, ctx.state.role, teamName(ctx.model(), ctx.state.p.team), ctx.ports.uid)
  )
}

export function save(ctx, player = ctx.state.p, history = ctx.state.archive) {
  if (ctx.ports.flow) return
  const saved = ctx.ports.storage.save(player, history)
  ctx.ports.browser.storageWarning(!saved)
  return saved
}

export function forgetNotice(ctx, id) {
  ctx.updatePlayer({ alerts: ctx.state.p.alerts.filter((k) => k !== id) })
}

export function settle(ctx, name, id) {
  ctx.replacePlayer(settleInvoice(ctx.state.p, ctx.ports.uid, name, id))
}
