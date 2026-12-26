import { docs } from './catalog.js'
import { record, credit } from './events.js'

export const step = ({ role, p }) => (role === 2 ? null : p.steps[p.team] || 0)
export const goal = (ctx, index = step(ctx)) =>
  [
    {
      free: 'Звірити передачу з рацією на посту',
      ghost: 'Перевірити зв’язок із постом',
      chem: 'Відновити запис зміни',
      bandit: 'Знайти рацію в черговій кімнаті'
    }[ctx.p.team],
    'Знайти протокол у лабораторії',
    'Передати протокол керівнику',
    'Завдання виконано'
  ][index]
export function uniqueDocs(entries) {
  const seen = new Set()
  return entries.filter((e) => {
    const key = e.code || e.id
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
export function discoveries({ p }) {
  return uniqueDocs(p.log.filter((e) => e.k === 'doc' && !e.sample && e.code).reverse())
}
export function discoveryCount(ctx) {
  return discoveries(ctx).length
}
export function advance(player, role, teamName, uid) {
  const n = step({ p: player, role }) + 1
  const p = { ...player, steps: { ...player.steps, [player.team]: n } }
  return record(p, uid, 'goal', goal({ p, role }), { detail: teamName, extra: {}, notify: n === 3 }).player
}

export function discover(player, role, teamName, uid, code, via = 'Полігон') {
  const [name, description, img] = docs[code]
  const original = via === 'Полігон'
  const n = step({ p: player, role })
  const advanced = (code === 'POST' && n === 0) || (code === 'LAB' && n === 1 && original)
  const result = record(player, uid, 'doc', name, {
    detail: description,
    extra: {
      code,
      img,
      via,
      original,
      ...(advanced ? { advanced: true } : {})
    }
  })
  let next = advanced ? advance(result.player, role, teamName, uid) : result.player
  if (discoveryCount({ p: next }) >= 3 && !next.log.some((x) => x.k === 'award')) {
    const bonus = next.bonus
    const suffix = bonus ? ' · +' + bonus.toLocaleString('uk-UA') + ' ₴' : ''
    next = record(next, uid, 'award', 'Дослідник', {
      detail: 'Три різні знахідки' + suffix,
      extra: {},
      notify: true
    }).player
    if (bonus)
      next = credit(next, uid, bonus, { reason: 'Досягнення «Дослідник»', who: 'Майстер гри' }).player
  }
  return { player: next, event: result.event }
}
