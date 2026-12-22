import { notices } from './notices.js'
import { eventBy } from '../views/objectives.js'
import { draw } from './navigation.js'
import { save, forgetNotice } from './records.js'
import { details } from '../views/history.js'
import { b } from '../views/controls.js'

export function onNotices(ctx) {
  return notices(ctx)
}

export function onRead(ctx) {
  ctx.updatePlayer({
    alerts: ctx.state.p.alerts.filter((id) => ctx.state.p.offline && eventBy(ctx.model(), id)?.k === 'hp')
  })
  return draw(ctx)
}

export function onEvent(ctx, { k }) {
  const ev = eventBy(ctx.model(), k)
  if (ev?.unread) {
    ctx.updatePlayer({
      log: ctx.state.p.log.map((item) => (item === ev ? { ...item, unread: false } : item))
    })
    save(ctx)
  }
  if (!ctx.state.p.closed && ctx.state.p.alerts.includes(k)) {
    forgetNotice(ctx, k)
    draw(ctx)
  }
  return ctx.ports.browser.detailSheet(
    details(ctx.model(), ev, ctx.state.p.closed) +
      (!ctx.state.p.closed && ev.receipt ? b('receipt:' + k, 'QR квитанції', 'row') : ''),
    ev.k === 'doc'
  )
}
