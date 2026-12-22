import {
  teamName,
  symTeam,
  tag,
  esc,
  title,
  input,
  b,
  list,
  line,
  clock,
  sym,
  step
} from '../views/controls.js'
import { selectLayout } from './layout.js'
import { log, save } from './records.js'
import { emptyOffice } from '../simulation/events.js'
import { teamPick } from '../views/organization.js'
import { entityPreview } from '../views/character.js'
import { type, signs, docs } from '../simulation/catalog.js'
import { qr } from './codes.js'

export function factionReview(ctx, team, action, inviter = '') {
  const caption = 'Вступити до фракції «' + teamName(ctx.model(), team) + '»?'
  ctx.ports.browser.confirmSheet(
    caption,
    '<div class="inviteArt">' +
      symTeam(ctx.model(), team) +
      tag(teamName(ctx.model(), ctx.state.p.team) + ' → ' + teamName(ctx.model(), team)) +
      (inviter ? tag('Запрошує · ' + esc(inviter)) : '') +
      '</div>',
    action,
    'Підтвердити'
  )
}

export function change(ctx, t, why) {
  ctx.patch({ trail: [] })
  const prev = teamName(ctx.model(), ctx.state.p.team)
  ctx.updatePlayer({ team: t })
  selectLayout(ctx)
  log(
    ctx,
    'team',
    teamName(ctx.model(), t),
    prev + ' → ' + teamName(ctx.model(), t) + ' · ' + why,
    { expelled: why.startsWith('Виключення') },
    why.startsWith('Виключення')
  )
  if (ctx.state.role === 1) ctx.patch({ role: 0 })
}

export function ledger(ctx) {
  return ctx.state.p.office ?? emptyOffice()
}

export function registration(ctx, person) {
  if (!person)
    return ctx.ports.browser.inputSheet(
      title('Учасник') +
        input('member', 'Позивний') +
        input('identity', 'ID з профілю', '', 40) +
        (ctx.state.role === 3 ? teamPick(ctx.model()) : tag(teamName(ctx.model(), ctx.state.p.team))) +
        b('addMember', 'Зареєструвати', 'primary')
    )
  const preview = entityPreview(ctx.model(), person)
  if (
    ctx.ports.teams.includes(person.team) &&
    (ctx.state.role === 3 || (ctx.state.role === 1 && person.team === ctx.state.p.team))
  )
    return ctx.ports.browser.confirmSheet('Зареєструвати учасника?', preview, 'enroll', 'Зареєструвати')
  return ctx.ports.browser.detailSheet(preview)
}

export function memberSheet(ctx, m) {
  ctx.ports.browser.actionSheet(
    entityPreview(ctx.model(), m) +
      (ctx.state.role === 3 ? b('bind:' + m.id, 'Датчик · ' + esc(m.device || 'прив’язати'), 'row') : '') +
      (ctx.state.role === 1 && m.team === ctx.state.p.team
        ? b('expel:' + m.id, 'Виключення · адресний QR', 'row')
        : '')
  )
}

export function addMember(ctx, id, name, team) {
  if (!/^[a-z0-9-]{1,40}$/i.test(id) || !name || !ctx.ports.teams.includes(team)) return
  const o = ledger(ctx)
  const existing = o.members.find((m) => m.id === id)
  const m = existing ? { ...existing, name, team, pendingRemoval: false } : { id, name, team }
  ctx.updatePlayer({
    office: { ...o, members: existing ? o.members.map((x) => (x === existing ? m : x)) : [...o.members, m] }
  })

  save(ctx)
  return m
}

export function devices(ctx) {
  const o = ledger(ctx)
  ctx.ports.browser.actionSheet(
    title('Датчики · демо') +
      tag('Поточний КПК · ' + esc(ctx.state.p.sensor || 'не прив’язано')) +
      b('bind:self', ctx.state.p.sensor ? 'Замінити датчик' : 'Прив’язати датчик', 'row') +
      list(o.devices, (d) =>
        line(
          '<span>' + esc(d.person) + tag(esc(d.serial)) + '</span>',
          tag(d.active ? 'Активний' : 'Відключено')
        )
      )
  )
}

export function statistics(ctx) {
  ctx.ports.browser.detailSheet(
    title('Статистика') +
      tag('Сесія · ' + clock(ctx.state.p.clock)) +
      '<div class="sessionStats">' +
      list(Object.keys(type), (k) =>
        line(
          '<span>' + sym(signs[k]) + type[k] + '</span>',
          '<strong>' + ctx.state.p.log.filter((e) => e.k === k).length + '</strong>'
        )
      ) +
      '</div>' +
      b('export', 'Експорт подій · JSON', 'link')
  )
}

export function report(ctx) {
  const proof = ctx.state.p.log.find((e) => e.code === 'LAB' && e.team === ctx.state.p.team && e.original)
  if (step(ctx.model()) !== 2 || !proof) return ctx.ports.browser.toast('Немає звіту для передачі')
  qr(ctx, { kind: 'proof', team: ctx.state.p.team, code: proof.code, ref: proof.id }, 'Звіт · ' + docs.LAB[0])
}
