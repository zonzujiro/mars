import { beginCharacter } from './transition.js'
import { tag, teamName } from '../views/controls.js'
import { log } from './records.js'
import { draw } from './navigation.js'
import * as characters from '../simulation/characters.js'

export function onBegin(ctx) {
  if (ctx.state.p.started)
    return ctx.ports.browser.confirmSheet(
      'Завершити гру?',
      tag('Історія та персонаж збережуться.'),
      'complete',
      'Завершити гру',
      true
    )
  ctx.updatePlayer({ started: true })
  log(ctx, 'team', 'Початок гри', teamName(ctx.model(), ctx.state.p.team), {}, true)
  return draw(ctx)
}

export function onComplete(ctx) {
  ctx.updatePlayer({ closed: true })
  ctx.patch({ running: false })
  log(ctx, 'team', 'Гру завершено', teamName(ctx.model(), ctx.state.p.team))
  ctx.patch({ archive: [{ name: ctx.state.p.name, log: ctx.state.p.log.slice() }, ...ctx.state.archive] })
  return draw(ctx)
}

export function onResume(ctx) {
  resumeRound(ctx)
  return draw(ctx)
}

export function resumeRound(ctx) {
  const old = ctx.state.p
  beginCharacter(ctx, {
    ...characters.fresh(ctx.ports.uid, old.name, old.team),
    id: old.id,
    photo: old.photo,
    bio: old.bio,
    widgets: old.widgets,
    bonus: old.bonus,
    sensor: old.sensor,
    started: false,
    round: (old.round || 1) + 1,
    office: {
      members: old.office?.members || [],
      devices: old.office?.devices || [],
      sales: [],
      issued: []
    }
  })
  ctx.patch({ role: 3 })
  ctx.patch({ trail: [] })
  ctx.patch({ page: 'Майстер гри' })
  log(ctx, 'team', 'Нова гра', 'Історія доступна в архіві')
}
