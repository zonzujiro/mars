import { devices, statistics, ledger, registration, addMember, memberSheet } from './factions.js'
import { title, input, tag, b, teamName } from '../views/controls.js'
import { entityPreview } from '../views/character.js'
import { log, save } from './records.js'
import { draw } from './navigation.js'
import { qr } from './codes.js'

export function onDevices(ctx) {
  return devices(ctx)
}

export function onStats(ctx) {
  return statistics(ctx)
}

export function onExport(ctx) {
  return ctx.ports.browser.exportData(ctx.state.p.log, 'history')
}

export function onBind(ctx, { k, serial }) {
  const member = k === 'self' ? ctx.state.p : ledger(ctx).members.find((m) => m.id === k)
  if (!member) return
  const replacing = k === 'self' ? ctx.state.p.sensor : member.device
  return ctx.ports.browser.inputSheet(
    title(replacing ? 'Заміна датчика' : 'Прив’язка датчика') +
      entityPreview(ctx.model(), member) +
      input('serial', 'Серійний номер') +
      (replacing ? tag('Баланс КПК зберігається') : '') +
      b('attach:' + k, 'Підтвердити', 'primary')
  )
}

export function onAttach(ctx, { k, serial }) {
  const o = ledger(ctx),
    m = k === 'self' ? ctx.state.p : o.members.find((x) => x.id === k)
  if (!m || !serial || o.devices.some((d) => d.active && d.serial === serial))
    return ctx.ports.browser.toast('Номер відсутній або зайнятий')
  const devices = [
    ...o.devices.map((d) => (d.owner === m.id ? { ...d, active: false } : d)),
    { owner: m.id, serial, person: m.name, active: true }
  ]
  if (m === ctx.state.p) {
    const { battery: oldBattery, ...rest } = ctx.state.p
    ctx.replacePlayer({ ...rest, office: { ...o, devices }, sensor: serial, offline: 0, last: null })
  } else
    ctx.updatePlayer({
      office: { ...o, devices, members: o.members.map((x) => (x === m ? { ...x, device: serial } : x)) }
    })

  log(ctx, 'kit', 'Прив’язка датчика', m.name + ' · ' + serial, {}, false)
  return draw(ctx)
}

export function onRegister(ctx) {
  return registration(ctx)
}

export function onEnroll(ctx, { a, group, memberName, identity }) {
  const scanned = a === 'enroll'
  const ok = scanned
    ? addMember(ctx, ctx.state.packet.from, ctx.state.packet.name.trim(), ctx.state.packet.team)
    : addMember(ctx, identity, memberName, group || ctx.state.p.team)
  if (!ok) return ctx.ports.browser.toast('Перевірте позивний та ID')
  ctx.ports.browser.close()
  if (scanned) ctx.patch({ page: ctx.state.role === 1 ? 'Керування фракцією' : 'Майстер гри' })
  return draw(ctx)
}

export function onMember(ctx, { k }) {
  return memberSheet(
    ctx,
    ledger(ctx).members.find((m) => m.id === k)
  )
}

export function onInvite(ctx) {
  return qr(
    ctx,
    { kind: 'pass', team: ctx.state.p.team },
    'Запрошення · ' + teamName(ctx.model(), ctx.state.p.team)
  )
}

export function onExpel(ctx, { k }) {
  const m = ledger(ctx).members.find((m) => m.id === k)
  if (!m || m.team !== ctx.state.p.team) return
  return ctx.ports.browser.confirmSheet(
    'Виключити учасника?',
    entityPreview(ctx.model(), m) +
      '<p>Після створення QR учасник чекатиме на виключення. Перехід до Вільних відбудеться після сканування.</p>',
    'issueRemoval:' + k,
    'Створити QR',
    true
  )
}

export function onIssueRemoval(ctx, { k }) {
  const m = ledger(ctx).members.find((m) => m.id === k)
  if (ctx.state.role !== 1 || !m || m.team !== ctx.state.p.team) return
  ctx.updatePlayer({
    office: {
      ...ledger(ctx),
      members: ledger(ctx).members.map((x) => (x === m ? { ...x, pendingRemoval: true } : x))
    }
  })
  save(ctx)
  return qr(ctx, { kind: 'remove', to: k, team: ctx.state.p.team }, 'Виключення · ' + m.name)
}
