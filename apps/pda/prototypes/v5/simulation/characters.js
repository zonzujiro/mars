import { record } from './events.js'
export function fresh(uid, name = 'Сокіл', team = 'free') {
  return {
    noticeVersion: 1,
    started: true,
    round: 1,
    id: uid(),
    team,
    name,
    bio: '',
    photo: '',
    hp: 100,
    rad: 0,
    suit: 0,
    cash: 0,
    steps: {},
    items: [],
    log: [],
    alerts: [],
    seen: [],
    bonus: 250,
    layoutVersion: 3,
    widgets: ['map', 'money', 'goal'],
    clock: 43200,
    zone: '',
    storm: 0
  }
}

export function retire(player, archive, owner, uid) {
  if (player.id !== owner || player.dead || player.ended || player.closed || !player.started) return null
  const { name, id, team, photo, bio, clock: time } = player
  const { player: ended } = record(player, uid, 'hp', 'Сюжетна смерть', { detail: 'Історію завершено' })
  return {
    player: { ...ended, ended: true },
    archive: [{ name, id, team, photo, bio, time, log: ended.log.slice() }, ...archive]
  }
}

export function activate(old, uid, teamName) {
  const d = old.draft
  if (!old.ended || !d) return null
  const next = fresh(uid, d.name, d.team)
  Object.assign(next, d, { seen: old.seen })
  for (const key of [
    'round',
    'clock',
    'sensor',
    'battery',
    'bonus',
    'sensorRules',
    'storm',
    'active',
    'exposure',
    'emissionDose',
    'zone',
    'base'
  ])
    if (key in old) next[key] = old[key]
  if (old.office)
    next.office = {
      ...old.office,
      sales: [],
      devices: old.office.devices.map((device) =>
        device.active && device.owner === old.id ? { ...device, owner: d.id, person: d.name } : device
      )
    }
  if (old.offline) {
    next.offline = old.offline
    next.last = { hp: next.hp, rad: next.rad }
    next.offlineLog = 0
  }
  return record(next, uid, 'team', teamName, { detail: 'Активація нового персонажа' }).player
}
