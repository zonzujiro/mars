import { situation, applyHealth } from './field.js'
import { log } from './records.js'
import { draw } from './navigation.js'
import { battery } from '../views/field.js'
import { title, choiceRow, sym } from '../views/controls.js'
import { factions } from '../visuals.js'

export function onSituation(ctx) {
  return situation(ctx)
}

export function onConnect(ctx) {
  if (!ctx.state.p.offline) {
    ctx.updatePlayer({
      offline: ctx.state.p.clock,
      offlineLog: ctx.state.p.log.length,
      last: { hp: ctx.state.p.hp, rad: ctx.state.p.rad }
    })

    log(ctx, 'hp', 'Зв’язок втрачено', 'Датчик працює автономно', {}, false)
  } else {
    const missed = ctx.state.p.log.slice(
      0,
      ctx.state.p.offlineLog == null
        ? ctx.state.p.log.findIndex((e) => e.t === 'Зв’язок втрачено')
        : ctx.state.p.log.length - ctx.state.p.offlineLog - 1
    )
    const n = missed.filter((e) => e.k === 'hp' && e.detail !== 'Зміна зони').length
    const { offlineLog, ...connected } = ctx.state.p
    ctx.replacePlayer({ ...connected, offline: 0, last: null })

    log(
      ctx,
      'hp',
      'Зв’язок відновлено',
      n
        ? 'За час без зв’язку · подій ' +
            n +
            ' · здоров’я ' +
            ctx.state.p.hp +
            '% · доза ' +
            ctx.state.p.rad +
            '%'
        : 'Без змін',
      {},
      n > 0
    )
    if (!n) ctx.ports.browser.toast('Зв’язок відновлено')
  }
  return draw(ctx)
}

export function onHit(ctx, { a }) {
  applyHealth(ctx, 'place', 'Аномалія')
  ctx.updatePlayer({ force: a === 'heavy' ? 50 : 10 })
  if (a === 'touch') applyHealth(ctx, 'die')
  else applyHealth(ctx, 'damage', ctx.state.p.force)
  return draw(ctx)
}

export function onWound(ctx) {
  if (!ctx.state.p.wound) {
    ctx.updatePlayer({ wound: 60 })
    log(ctx, 'hp', 'Поранення', 'Хвилина на перев’язку')
  }
  return draw(ctx)
}

export function onBandage(ctx) {
  if (ctx.state.p.wound) {
    ctx.updatePlayer({ wound: 0 })
    log(ctx, 'hp', 'Перев’язка', 'Кровотечу зупинено')
  }
  return draw(ctx)
}

export function onBattery(ctx) {
  ctx.updatePlayer({ battery: battery(ctx.model()) > 10 ? 10 : 92 })
  return draw(ctx)
}

export function onMonster(ctx) {
  applyHealth(ctx, 'place', 'Монстр поруч')
  return draw(ctx)
}

export function onRules(ctx) {
  if (ctx.state.p.active || ctx.state.p.storm) return ctx.ports.browser.toast('Дочекайтеся завершення викиду')
  return ctx.ports.browser.actionSheet(
    title('Правила викиду') +
      choiceRow(
        'mode:field',
        sym('base'),
        'Полігон',
        !ctx.state.p.sensorRules,
        '2 хв до викиду. Поза базою персонаж гине.'
      ) +
      choiceRow(
        'mode:sensor',
        sym('dose'),
        'Датчик',
        !!ctx.state.p.sensorRules,
        '5 хв до викиду. Далі +50% за хвилину протягом 10 хв. Захист на базі й в укритті.'
      )
  )
}

export function onMode(ctx, { k }) {
  ctx.updatePlayer({ sensorRules: k === 'sensor' })
  return draw(ctx)
}

export function onBase(ctx, { k }) {
  applyHealth(ctx, 'place', factions[k][1], k)
  return draw(ctx)
}

export function onFast(ctx) {
  ctx.patch({ running: !ctx.state.running })
  return draw(ctx)
}

export function onSearch(ctx) {
  ctx.updatePlayer({ searching: !ctx.state.p.searching })
  return draw(ctx)
}

export function onJump(ctx) {
  applyHealth(ctx, 'tick', ctx.state.p.search || 30)
  return draw(ctx)
}

export function onHalf(ctx) {
  applyHealth(ctx, 'tick', 30)
  return draw(ctx)
}
