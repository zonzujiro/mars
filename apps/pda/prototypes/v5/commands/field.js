import { simulationStatus } from '../views/pages.js'
import { health } from '../simulation/health.js'
import { deathStage, left, signal, alertsView } from '../views/field.js'
import { title, esc, b } from '../views/controls.js'
import { vitals } from '../views/character.js'
import { draw } from './navigation.js'
import { save } from './records.js'
import { refreshCenter } from './notices.js'

export function applyHealth(ctx, operation, ...args) {
  const result = health(ctx.state.p, ctx.ports.teams, ctx.ports.uid, operation, ...args)
  ctx.replacePlayer(result.player)
  if (result.home) ctx.patch({ page: 'Стан' })
  if (result.clearTrail) ctx.patch({ trail: [] })
  if (result.warning) ctx.ports.browser.toast(result.warning)
}

export function updateRevival(ctx) {
  const timer = ctx.ports.screen.querySelector('.revClock')
  if (!timer) return
  const wait = deathStage(ctx.model()) === 'search',
    total = wait ? 60 : 30,
    remaining = wait ? ctx.state.p.search : 30 - ctx.state.p.returnTime
  timer.textContent = left(remaining)
  timer.parentElement.style.setProperty('--progress', (1 - remaining / total) * 100 + '%')
  timer.parentElement.style.setProperty('--beat', wait ? '3s' : 1 + remaining / 22 + 's')
}

export function situation(ctx) {
  ctx.ports.browser.actionSheet(
    title('Поточний стан') +
      vitals(ctx.model()) +
      '<small id="now">' +
      esc(signal(ctx.model()) || 'Без загроз') +
      '</small>' +
      (ctx.state.p.wound ? b('bandage', 'Перев’язку виконано', 'primary') : '') +
      (ctx.state.p.offline ? b('connect', 'Відновити зв’язок · демо', 'primary') : '') +
      (ctx.state.page === 'Мапа' ? '' : b('go:Мапа', 'Мапа укриттів', 'row')) +
      (ctx.state.page === 'Персонаж' ? '' : b('go:Персонаж', 'Журнал стану', 'row'))
  )
}

function refreshSimulator(ctx) {
  const html = simulationStatus(ctx.state.p)
  for (const root of [ctx.ports.$('#sim'), ctx.ports.screen]) {
    const status = root.querySelector('.simReadings')
    if (status) status.innerHTML = html
  }
}

export function advanceClock(ctx, seconds) {
  const wasDead = ctx.state.p.dead,
    stage = wasDead && deathStage(ctx.model()),
    before = ctx.state.p.log.length,
    prior = signal(ctx.model())
  applyHealth(ctx, 'tick', Math.min(seconds, 86400))
  if (wasDead !== ctx.state.p.dead) {
    ctx.ports.browser.close()
    ctx.ports.screen.scrollTop = 0
    draw(ctx)
    return
  }
  if (ctx.state.p.dead && stage === deathStage(ctx.model())) {
    updateRevival(ctx)
    save(ctx)
    refreshSimulator(ctx)
    return
  }
  if (ctx.state.p.dead || before !== ctx.state.p.log.length || prior !== signal(ctx.model())) {
    if (
      !ctx.ports.modal.open &&
      ctx.state.page !== 'Торгівля' &&
      (ctx.state.p.dead || before !== ctx.state.p.log.length)
    )
      draw(ctx)
    else {
      const live = ctx.ports.$('.live')
      if (live) live.outerHTML = alertsView(ctx.model())
      if (
        ctx.ports.modal.open &&
        ctx.ports.modal.classList.contains('notificationOverlay') &&
        before !== ctx.state.p.log.length
      )
        refreshCenter(ctx)
      if (ctx.ports.modal.open && ctx.ports.$('#now'))
        ctx.ports.$('#now').textContent = signal(ctx.model()) || 'Без загроз'
      save(ctx)
    }
  } else if (ctx.state.p.clock % 10 === 0) save(ctx)
  refreshSimulator(ctx)
}
