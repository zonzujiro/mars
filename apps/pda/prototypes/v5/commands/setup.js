import { beginCharacter } from './transition.js'
import { applyHealth } from './field.js'
import * as characters from '../simulation/characters.js'
import { eventId } from '../views/organization.js'
import { log, discover, pay } from './records.js'
import { enrichExample, migrateHistory } from '../simulation/history.js'
import { teamName } from '../views/controls.js'
import { goal } from '../views/objectives.js'
import { widgetDefaults } from '../simulation/catalog.js'
import { selectLayout } from './layout.js'

export function startScene(ctx) {
  fixture(ctx)
  if (ctx.ports.flow === 'zone') {
    applyHealth(ctx, 'dose', 29, 'Попереднє опромінення')
    ctx.updatePlayer({ alerts: [] })
  }
  if (ctx.ports.flow === 'trade') {
    ctx.patch({ buyer: ctx.state.p, relay: true, trail: [] })
    ctx.patch({
      seller: { ...characters.fresh(ctx.ports.uid, 'Лис', 'bandit'), clock: ctx.state.p.clock, suit: 20 }
    })

    ctx.selectActor(ctx.state.seller)
    ctx.patch({ role: 2 })
    ctx.patch({ page: 'Стан' })
  } else if (ctx.ports.flow === 'find' || ctx.ports.flow === 'join') {
    ctx.patch({ page: 'Сканер' })
    ctx.patch({
      transfer:
        ctx.ports.flow === 'find'
          ? 'POST'
          : 'M5:' +
            JSON.stringify({
              game: eventId(ctx.model()),
              kind: 'pass',
              team: 'ghost',
              name: 'Ворон',
              id: ctx.ports.uid(),
              from: 'leader'
            })
    })
  }
}

export function fixture(ctx) {
  if (ctx.ports.pilot && !ctx.ports.flow) {
    const { name, team, bio, survivor } = ctx.ports.pilot
    ctx.replacePlayer({
      ...characters.fresh(ctx.ports.uid, name, team),
      ...survivor?.player,
      team,
      bio: bio || ''
    })
    if (survivor?.history) ctx.patch({ archive: survivor.history })
    if (!ctx.ports.pilot.simulating) ctx.ports.storage.save(ctx.state.p, ctx.state.archive)
    return
  }
  beginCharacter(ctx, { ...characters.fresh(ctx.ports.uid), cash: 750, suit: 20, rad: 16, hp: 84 })

  log(ctx, 'team', 'Вільні', 'Реєстрація на Маяку')
  ctx.updatePlayer({ clock: ctx.state.p.clock + 520 })
  log(ctx, 'kit', 'Комбінезон', 'Захист 20%')
  ctx.updatePlayer({ clock: ctx.state.p.clock + 170 })
  discover(ctx, 'CAMP')
  ctx.updatePlayer({ clock: ctx.state.p.clock + 320 })
  log(ctx, 'hp', 'Опромінення', 'Доза +16% · околиці мосту')
  ctx.updatePlayer({ clock: ctx.state.p.clock + 90 })
  pay(ctx, 500, 'Доставка зразка', 'Лис · Торговець')
  ctx.updatePlayer({ clock: ctx.state.p.clock + 130 })
  log(ctx, 'hp', 'Аномалія', '−16 здоров’я · костюм поглинув 4', { before: 100, after: 84 })
  ctx.updatePlayer({ alerts: [] })
  ctx.replacePlayer(
    enrichExample(
      ctx.state.p,
      ctx.ports.flow,
      ctx.ports.uid,
      teamName(ctx.model(), ctx.state.p.team),
      (index) => goal(ctx.model(), index)
    )
  )
}

export function initialize(ctx) {
  if (ctx.ports.flow) startScene(ctx)
  else {
    const data = !ctx.ports.pilot?.sector && ctx.ports.storage.load()
    if (data) {
      ctx.replacePlayer(data.p)
      ctx.patch({ archive: data.archive })
    } else fixture(ctx)
  }
  const saved = migrateHistory({ p: ctx.state.p, archive: ctx.state.archive })
  ctx.patch({ archive: saved.archive })
  ctx.replacePlayer(saved.p)
  ctx.replacePlayer(
    enrichExample(
      ctx.state.p,
      ctx.ports.flow,
      ctx.ports.uid,
      teamName(ctx.model(), ctx.state.p.team),
      (index) => goal(ctx.model(), index)
    )
  )
  ctx.patch({ layouts: ctx.ports.storage.layouts() })
  if (
    !ctx.state.layouts[ctx.state.p.team] &&
    ![
      'map,money,goal',
      'map,docs,goal',
      'dose,docs,goal',
      'money,gear,goal',
      widgetDefaults.join(',')
    ].includes(ctx.state.p.widgets.join(','))
  ) {
    ctx.patch({
      layouts: {
        ...ctx.state.layouts,
        [ctx.state.p.team]: { order: ctx.state.p.widgets.slice(), sizes: {}, sides: {} }
      }
    })
    ctx.ports.storage.saveLayouts(ctx.state.layouts)
  }
  ctx.patch({ tactical: ctx.ports.storage.tactical(), appearance: ctx.ports.storage.appearance() })
  selectLayout(ctx)
}
