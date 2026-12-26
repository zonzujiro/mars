import { record } from './events.js'

export const base = ({ p, teams }) => teams.includes(p.base)
export const eligible = (ctx) => base(ctx) && (ctx.p.team === 'free' || ctx.p.base === ctx.p.team)
export const protectedZone = (ctx) =>
  ctx.p.fieldZone
    ? ctx.p.safe || ctx.p.fieldZone.startsWith('base') || ctx.p.fieldZone === 'shelter'
    : base(ctx) || !!(ctx.p.sensorRules && ctx.p.zone === 'Укриття')
export const deathStage = (ctx) =>
  ctx.p.search > 0 || ctx.p.searching ? 'search' : eligible(ctx) ? 'revive' : 'travel'

// Calculate one field event or an elapsed interval without a timer or a DOM.
export function health(player, teams, uid, operation, ...args) {
  let p = { ...player }
  let home = false,
    clearTrail = false,
    warning
  const log = (k, t, detail, extra, notify) => {
    p = record(p, uid, k, t, { detail, extra, notify }).player
  }
  const eventBy = (id) => p.log.find((e) => e.id === id)
  const toast = (text) => {
    warning = text
  }
  function damage(n) {
    const effective = Math.round(n * (1 - p.suit / 100)),
      lost = Math.min(p.hp, effective)
    p.hp -= lost
    log(
      'hp',
      'Аномалія · −' + lost + ' HP',
      (n > effective ? 'Костюм поглинув ' + (n - effective) + ' HP · залишок ' : 'Залишок ') + p.hp + '%',
      { before: p.hp + lost, after: p.hp, hazard: 'Аномалія' },
      p.hp > 0
    )
    if (!p.hp) die()
  }
  function place(zone = '', team = null) {
    if (p.zone !== zone || p.base !== team) {
      p.healing = 0
      p.returnTime = 0
      p.hazardTime = 0
    }
    p.zone = zone
    p.base = team
    log('hp', zone || 'Чисто', 'Зміна зони', {}, false)
  }
  function die() {
    if (p.dead) return
    p.dead = true
    p.hp = 0
    p.search = 60
    p.searching = false
    p.wound = 0
    p.returnTime = 0
    home = true
    clearTrail = true
    log('hp', 'Загибель', 'Залишайтеся на місці для обшуку. Прогрес збережено.')
  }
  function revive() {
    p.hp = 100
    p.rad = 0
    p.dead = false
    p.returnTime = 0
    p.healing = 0
    p.drain = 0
    log('hp', 'Відродження', p.zone + ' · здоров’я 100%')
    home = true
  }
  function dose(n, label) {
    const was = p.rad
    p.rad = Math.min(100, p.rad + n)
    log('hp', label + ' · +' + (p.rad - was) + '%', 'Доза ' + p.rad + '%', { hazard: label })
    if (p.rad === 100) die()
  }
  function endEmission() {
    log(
      'hp',
      'Викид минув',
      protectedZone({ p, teams }) ? 'Можна залишити укриття' : 'Загроза минула',
      { emission: true },
      !p.dead
    )
  }
  function startStorm() {
    if (p.active || p.storm) return toast('Викид уже запущено')
    p.alerts = p.alerts.filter((id) => eventBy(id)?.t !== 'Викид минув')
    p.storm = p.sensorRules ? 300 : 120
    log('hp', 'Тривога', 'До викиду ' + p.storm / 60 + ' хв', {}, false)
  }
  function beginEmission() {
    if (p.sensorRules) {
      p.active = 600
      p.exposure = 0
      p.emissionDose = 0
      log('hp', 'Викид', 'Тривалість 10 хв')
    } else if (!protectedZone({ p, teams }) && !p.dead) die()
    else endEmission()
  }
  function tickEnvironment() {
    if (base({ p, teams }) && ++p.healing >= 180) {
      p.healing = 0
      if (p.hp < 100) {
        const h = Math.min(5, 100 - p.hp)
        p.hp += h
        log('hp', 'База · +' + h + ' HP', 'Доза без змін')
      }
    }
    if (p.zone === 'Радіація' && ++p.hazardTime >= 180) {
      p.hazardTime = 0
      radiate()
    }
    if (p.zone === 'Аномалія' && ++p.hazardTime >= 60) {
      p.hazardTime = 0
      damage(p.force || 10)
    }
    if (p.rad < 50) p.drain = 0
    else if (!p.dead && (p.drain = (p.drain || 0) + 1) >= 60) {
      p.drain = 0
      p.hp = Math.max(0, p.hp - 5)
      log('hp', 'Опромінення · −5 HP', 'Доза ' + p.rad + '%')
      if (!p.hp) die()
    }
  }
  function tick(n) {
    while (n-- && !p.ended && !p.closed) {
      p.clock++
      if (p.storm && !--p.storm) {
        beginEmission()
        continue
      } else if (p.active) {
        p.active--
        if (!protectedZone({ p, teams }) && !p.dead && ++p.exposure >= 60) {
          p.exposure = 0
          p.emissionDose = (p.emissionDose || 0) + Math.min(50, 100 - p.rad)
          dose(50, 'Викид')
        }
        if (!p.active) endEmission()
      }
      if (p.dead) {
        if (p.search > 0) {
          p.search--
          continue
        }
        if (!p.searching && eligible({ p, teams }) && ++p.returnTime >= 30) revive()
        continue
      }
      if (p.wound && !--p.wound) {
        die()
        continue
      }
      tickEnvironment()
    }
  }
  function radiate() {
    dose(5, 'Радіація')
  }
  const actions = { damage, place, die, dose, startStorm, tick, radiate }
  if (!Object.hasOwn(actions, operation)) throw Error('Unknown field operation: ' + operation)
  actions[operation](...args)
  return { player: p, home, clearTrail, warning }
}
