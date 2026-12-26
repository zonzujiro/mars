import { tag, title, list, b, esc } from '../views/controls.js'
import { applyHealth } from './field.js'
import { draw } from './navigation.js'
import { retirement } from './character.js'
import { legacy } from '../views/character.js'
import { details } from '../views/history.js'
import { moneySheet } from './commerce.js'
import { fixture, startScene } from './setup.js'
import { selectLayout } from './layout.js'

export function onDie(ctx) {
  return ctx.ports.browser.confirmSheet(
    'Підтвердити загибель?',
    tag(
      ctx.ports.pilot?.sector
        ? 'На реанімацію є 90 секунд. Прогрес збережеться.'
        : 'Прогрес і речі збережуться.'
    ),
    'dead',
    'Мене вбили',
    true
  )
}

export function onDead(ctx) {
  if (ctx.ports.pilot?.sector) return ctx.ports.pilot.open('death')
  applyHealth(ctx, 'die')
  return draw(ctx)
}

export function onEnd(ctx) {
  return retirement(ctx)
}

export function onArchive(ctx) {
  return ctx.ports.browser.actionSheet(
    title('Архів персонажів') +
      (list(ctx.state.archive, (r, i) =>
        b('old:' + i, '<span>' + esc(r.name) + tag('Записів · ' + r.log.length) + '</span>›', 'row')
      ) || tag('Поки немає записів'))
  )
}

export function onOld(ctx, { k }) {
  if (ctx.state.archive[k].time != null)
    return ctx.ports.browser.detailSheet(legacy(ctx.model(), ctx.state.archive[k]), true)
  return ctx.ports.browser.detailSheet(
    title(ctx.state.archive[k].name) +
      list(
        ctx.state.archive[k].log,
        (e) => '<div class="archiveRecord">' + details(ctx.model(), e, true) + '</div>'
      )
  )
}

export function onBonus(ctx) {
  return moneySheet(ctx, {
    heading: 'Бонус майстра',
    id: 'bonus',
    value: ctx.state.p.bonus,
    fields: tag('За досягнення «Дослідник»'),
    action: 'bonusSave',
    label: 'Зберегти'
  })
}

export function onReset(ctx) {
  return ctx.ports.browser.confirmSheet(
    'Замінити поточний приклад?',
    tag('Поточні зміни в демо буде втрачено.'),
    'restore',
    'Відновити приклад',
    true
  )
}

export function onRestore(ctx) {
  ctx.patch({ page: 'Стан', running: false, role: 0 })
  if (ctx.ports.flow === 'trade') startScene(ctx)
  else fixture(ctx)
  selectLayout(ctx)
  return draw(ctx)
}
