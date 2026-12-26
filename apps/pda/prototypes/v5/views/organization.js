import { actionBar, b, esc, list, money, sym, symTeam, tag, teamName, title } from './controls.js'
import { icon } from '../visuals.js'

export function eventId(ctx) {
  return (ctx.flow ? 'rehearsal-' + ctx.flow + '-' : 'sector07-demo-') + (ctx.p.round || 1)
}
export function teamPick(ctx, start = false) {
  const options = start && ctx.role !== 3 ? ['free'] : ctx.teams
  const legend = start ? 'Стартова фракція' : 'Фракція'
  return (
    '<fieldset class="teamPick"' +
    (start ? ' id="team"' : '') +
    '><legend>' +
    legend +
    '</legend>' +
    list(
      options,
      (t) =>
        '<label><input type="radio" name="group" value="' +
        t +
        '"' +
        (t === 'free' ? ' checked' : '') +
        '>' +
        symTeam(ctx, t) +
        teamName(ctx, t) +
        '</label>'
    ) +
    '</fieldset>'
  )
}
export const factionMembers = (ctx) => ctx.ledger().members.filter((m) => m.team === ctx.p.team)
export const inviteIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 17.5h8m-4-4v8"/></svg>'
export function commandWidget(ctx) {
  const members = factionMembers(ctx)
  const names = members
    .slice(0, 3)
    .map((m) => esc(m.name))
    .join(' · ')
  return (
    '<div class="wide tile commandArt commandWidget" data-tile="leader">' +
    b(
      'go:Керування фракцією',
      '<span>' +
        symTeam(ctx) +
        ' Склад фракції ›</span><strong>' +
        teamName(ctx, ctx.p.team) +
        ' · ' +
        members.length +
        '</strong>' +
        tag(names || 'Список порожній'),
      'openRoster'
    ) +
    b('invite', inviteIcon + 'Запросити', 'commandInvite') +
    '</div>'
  )
}
export function leader(ctx) {
  const members = factionMembers(ctx)
  return (
    '<div class="commandDesk"><div class="commandArt commandCover"><span>' +
    symTeam(ctx) +
    teamName(ctx, ctx.p.team) +
    '</span><strong>' +
    esc(ctx.p.name) +
    '</strong>' +
    tag('Керівник фракції') +
    '</div>' +
    actionBar(
      'commandActions',
      b('invite', inviteIcon + 'Запросити через QR') + b('register', sym('person') + 'Додати вручну')
    ) +
    title('Склад фракції · ' + members.length) +
    (list(members, (m) =>
      b(
        'member:' + m.id,
        sym('person') +
          '<span>' +
          esc(m.name) +
          tag(m.pendingRemoval ? 'Очікує виключення' : 'ID · ' + esc(m.id)) +
          '</span><i>›</i>',
        'commandMember'
      )
    ) || '<p>Після вступу відскануйте QR з профілю учасника, щоб додати його до списку.</p>') +
    '</div>'
  )
}
export function gameSummary(ctx) {
  const o = ctx.ledger()
  return (
    '<strong>' +
    (ctx.p.started ? 'Гра триває' : 'Підготовка') +
    '</strong>' +
    tag('Учасники · ' + o.members.length + '　Датчики · ' + o.devices.filter((d) => d.active).length)
  )
}
export const registerIcon = () =>
  icon('M15 20v-2a6 4 0 0 0-12 0v2M9 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M19 7v8m-4-4h8')
export const gameArt = (ctx) => (ctx.tactical ? '' : ' style="--sector:url(' + ctx.terrain() + ')"')
export function masterWidget(ctx) {
  return (
    '<div class="wide tile commandArt commandWidget masterArt" data-tile="master"' +
    gameArt(ctx) +
    '>' +
    b(
      'go:Майстер гри',
      '<span>' + sym('settings') + ' Майстер гри ›</span>' + gameSummary(ctx),
      'openRoster'
    ) +
    b('register', registerIcon() + 'Додати', 'commandInvite') +
    '</div>'
  )
}
export function organizer(ctx) {
  const members = ctx.ledger().members
  return (
    '<div class="commandDesk gameDesk"><div class="commandArt commandCover masterArt"' +
    gameArt(ctx) +
    '><span>Демо · ' +
    esc(eventId(ctx)) +
    '</span>' +
    gameSummary(ctx) +
    '</div>' +
    actionBar(
      'commandActions',
      b('register', registerIcon() + 'Додати') +
        b('devices', sym('dose') + 'Датчики') +
        b('bonus', sym('badge') + 'Бонус' + tag(money(ctx.p.bonus))) +
        b('stats', icon('M4 20V10m8 10V4m8 16v-7') + 'Статистика')
    ) +
    title('Сценарій') +
    b('new', 'Схвалити старт персонажа ›', 'link') +
    b('rules', 'Правила викиду' + tag((ctx.p.sensorRules ? 'Датчик' : 'Полігон') + ' ›'), 'link') +
    (ctx.p.started ? b('announce', 'Оголосити викид ›', 'link') : '') +
    b('begin', ctx.p.started ? 'Завершити гру ›' : 'Почати гру', ctx.p.started ? 'link' : 'primary') +
    title('Учасники') +
    (list(members, (m) =>
      b(
        'member:' + m.id,
        symTeam(ctx, m.team) +
          '<span>' +
          esc(m.name) +
          tag(teamName(ctx, m.team) + (m.device ? ' · ' + esc(m.device) : '')) +
          '</span><i>›</i>',
        'commandMember'
      )
    ) || '<p>Додайте учасника за позивним та ID або відскануйте QR з його профілю.</p>') +
    tag('Локальна сесія · без серверної синхронізації') +
    '</div>'
  )
}
