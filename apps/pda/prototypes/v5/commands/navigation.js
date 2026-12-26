import { renderFrame } from '../render.js'
import { emptyOffice } from '../simulation/events.js'
import { save } from './records.js'

export function draw(ctx) {
  if (
    (ctx.state.page === 'Керування фракцією' && ctx.state.role !== 1) ||
    (ctx.state.page === 'Майстер гри' && ctx.state.role !== 3) ||
    (ctx.state.page === 'Торгівля' && ctx.state.role !== 2 && ctx.state.p.team !== 'bandit')
  )
    ctx.patch({ page: 'Модулі' })
  if (!ctx.state.p.started) {
    ctx.patch({ role: 3 })
    ctx.patch({ page: 'Майстер гри' })
  }
  const model = ctx.state
  renderFrame(
    {
      ...ctx.model(),
      ...model,
      ledger: () => model.p.office ?? emptyOffice(),
      roles: ctx.ports.roles,
      running: ctx.state.running
    },
    ctx.ports
  )
  save(ctx)
}

export function go(ctx, t) {
  if (ctx.ports.pilot && !ctx.ports.pilot.simulating && ctx.ports.pilot.route(t)) return
  if (ctx.ports.pilot?.opened()) ctx.ports.pilot.open('home')
  if (ctx.state.role === 2 && t === 'Завдання фракції') return
  if (t === 'Журнал') {
    const latest = ctx.state.p.log.find((e) => e.k === 'doc')
    if (latest?.unread) {
      ctx.updatePlayer({
        log: ctx.state.p.log.map((item) => (item === latest ? { ...item, unread: false } : item))
      })
      save(ctx)
    }
  }
  if (t !== ctx.state.page)
    ctx.patch({
      trail: [
        ...ctx.state.trail,
        { page: ctx.state.page, top: ctx.ports.screen.scrollTop, focus: document.activeElement?.dataset.do }
      ]
    })
  ctx.patch({ page: t })
  draw(ctx)
  ctx.ports.screen.scrollTop = 0
}

export function goBack(ctx) {
  const prev = ctx.state.trail.at(-1)
  ctx.patch({ trail: ctx.state.trail.slice(0, -1) })
  ctx.patch({ page: prev?.page || 'Стан' })
  draw(ctx)
  ctx.ports.screen.scrollTop = prev?.top || 0
  ctx.ports.browser.refocus(prev?.focus)
}
