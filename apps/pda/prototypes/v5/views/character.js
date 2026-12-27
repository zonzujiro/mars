import { itemBlock, itemValue } from '../simulation/equipment.js'
export { itemBlock, itemValue }
import { discoveries, discoveryCount, uniqueDocs } from '../simulation/quests.js'
export { discoveryCount }
import {
  actionBar,
  armor,
  b,
  clock,
  esc,
  line,
  list,
  money,
  picture,
  signed,
  statBar,
  sym,
  symTeam,
  tag,
  teamName,
  title
} from './controls.js'
import { goods, signs, type } from '../simulation/catalog.js'
import { chronology, details, historyRow, impacts, latestImpacts } from './history.js'
import { battery } from './field.js'
import { player } from '../audio.js'
import { factions, icon, symbols } from '../visuals.js'

export const avatar = (ctx) =>
  '<img class="face" alt="" src="' +
  (ctx.p.photo || './' + (ctx.p.team === 'chem' ? 'chemist' : ctx.p.team) + '-1.webp') +
  '">'
export function eventCard(ctx, e) {
  const cash = e.k === 'cash',
    img =
      cash && !ctx.tactical
        ? icon(e.amount > 0 ? symbols.wallet : 'M3 10L21 3 14 21 10 13 3 10M10 13L21 3')
        : e.img
          ? '<img class="thumb" src="./chronicle-' + e.img + '.jpeg" alt="">'
          : sym(signs[e.k])
  return historyRow(
    ctx,
    e,
    img +
      '<span>' +
      tag(clock(e.time) + ' · ' + esc(cash && e.detail ? e.detail : type[e.k])) +
      '<strong>' +
      esc(e.t) +
      '</strong></span>' +
      (cash
        ? '<b class="' +
          (e.amount > 0 ? 'plus' : 'minus') +
          '">' +
          (e.amount > 0 ? '+' : '') +
          money(e.amount) +
          '</b>'
        : '›'),
    'entry'
  )
}
export function gear(ctx) {
  const virtual = list(ctx.p.items, (key, i) => {
    const blocked = itemBlock(ctx, key),
      cls = 'inventoryRow item-' + key
    const body =
      sym(key === 'SUIT' ? 'suit' : 'pack') +
      '<span>' +
      esc(goods[key]) +
      '</span>' +
      tag(blocked || (key === 'SUIT' ? 'Одягти' : 'Використати'))
    return blocked ? '<div class="' + cls + '">' + body + '</div>' : b('use:' + i, body, cls)
  })
  const history = ctx.p.log.filter((e) => e.k === 'kit' && e.t !== 'Прив’язка датчика')
  const real = list(ctx.p.physical || [], (n, i) =>
    b('remove:' + i, esc(n) + tag('Прибрати'), 'inventoryRow')
  )
  return (
    '<div class="outfit">' +
    picture(ctx, 1) +
    armor(ctx.p.suit / 10) +
    '<span>' +
    tag('Захист') +
    '<strong>' +
    ctx.p.suit +
    '%</strong>' +
    tag(ctx.p.gearName || (ctx.p.suit ? 'Комбінезон' : 'Без костюма')) +
    '</span></div>' +
    line(title('Віртуальні речі'), tag(String(ctx.p.items.length))) +
    (virtual || tag('Поки порожньо')) +
    line(title('Фізичні речі'), b('physical', '+ Додати', 'link')) +
    (real || tag('Немає записів')) +
    (history.length
      ? '<details class="episode"><summary>Історія спорядження</summary>' +
        list(history, (e) => historyRow(ctx, e)) +
        '</details>'
      : '')
  )
}
export function medal(ctx) {
  const earned = ctx.p.log.find((e) => e.k === 'award'),
    count = Math.min(3, discoveryCount(ctx))
  const marks =
    '<span class="medal ' + (earned ? 'earned' : '') + '"><span>' + sym('quest') + '</span></span>'
  return (
    '<div class="achievement">' +
    picture(ctx, 1) +
    marks +
    tag(earned ? 'Здобуто · ' + clock(earned.time) : 'Відкрито ' + count + ' / 3') +
    title('Дослідник') +
    '<span class="progress">' +
    [1, 2, 3].map((n) => '<i class="' + (n > count ? 'empty' : '') + '"></i>').join('') +
    '</span>' +
    (earned ? tag(esc(earned.detail)) : tag('Знайти три різні матеріали · ' + money(ctx.p.bonus))) +
    '</div>' +
    title('Зараховані знахідки') +
    (list(discoveries(ctx).slice(0, 3).reverse(), (...args) => eventCard(ctx, ...args)) ||
      tag('Скануйте різні матеріали на полігоні.')) +
    list(
      ctx.p.log.filter((e) => e.k === 'cash' && e.t === 'Досягнення «Дослідник»'),
      (...args) => eventCard(ctx, ...args)
    )
  )
}
export function passport(ctx) {
  const changes = ctx.p.log.filter(
    (e) =>
      e.k === 'team' &&
      e.detail?.includes(' → ') &&
      e.detail.split(' · ')[0].split(' → ')[0] !== teamName(ctx, e.team)
  )
  return (
    '<div class="passport">' +
    picture(ctx, 0) +
    avatar(ctx) +
    '<span>' +
    tag(symTeam(ctx) + teamName(ctx, ctx.p.team)) +
    title(ctx.p.name) +
    tag('ID · ' + esc(ctx.p.id)) +
    '</span></div>' +
    '<div class="passFacts">' +
    line(tag('База'), esc(factions[ctx.p.team][1])) +
    line(tag('Відродження'), ctx.p.team === 'free' ? 'Будь-яка база' : 'На базі фракції') +
    '</div>' +
    (ctx.p.bio ? '<p>' + esc(ctx.p.bio) + '</p>' : '') +
    actionBar('profileActions', b('profile', sym('person') + 'Редагувати') + b('id', sym(2) + 'Мій QR')) +
    (ctx.p.team !== 'free' ? b('leave', 'Вийти з фракції ›', 'row leaveTeam') : '') +
    (changes.length ? title('Зміни фракції') + chronology(ctx, changes) : '') +
    b('end', 'Завершити історію персонажа ›', 'retireLink')
  )
}
export function vitals(ctx) {
  return (
    '<div class="stats">' +
    list(
      [
        ['Здоров’я', ctx.p.last?.hp ?? ctx.p.hp],
        ['Доза', ctx.p.last?.rad ?? ctx.p.rad]
      ],
      ([t, n]) =>
        '<span>' +
        tag(t) +
        '<strong>' +
        n +
        '%<span class="zoneMark" aria-hidden="true">' +
        n +
        '%</span></strong><meter min="0" max="100" value="' +
        n +
        '"></meter></span>'
    ) +
    '</div>'
  )
}
export function widgetAudio(ctx, k, turned) {
  if (k !== 'docs' || !ctx.p.log.find((e) => e.k === 'doc')?.clip) return ''
  return turned ? '<div inert class="reserveFace" aria-hidden="true">' + player() + '</div>' : player()
}
export function dossier(ctx) {
  const id = b(
    'profile',
    avatar(ctx) +
      '<span class="callsign">' +
      tag(teamName(ctx, ctx.p.team)) +
      '<strong>' +
      esc(ctx.p.name) +
      '</strong><span>' +
      (ctx.p.photo ? 'Змінити фото' : 'Додати фото') +
      ' ›</span></span>' +
      vitals(ctx),
    'identityCard'
  )
  const sensor = ctx.p.fieldZone
    ? ctx.p.sensor
      ? 'Датчик · підключено'
      : 'Без датчика'
    : ctx.p.offline
      ? 'Немає зв’язку · ' + clock(ctx.p.offline)
      : ctx.p.sensor
        ? 'Датчик · ' + battery(ctx) + '%'
        : ctx.demoScanner()
          ? 'Демо · ' + battery(ctx) + '%'
          : 'Датчик не прив’язано'
  const kit = b(
    'go:Спорядження',
    armor(ctx.p.suit / 10) +
      '<span>' +
      tag(ctx.p.gearName || (ctx.p.suit ? 'Комбінезон' : 'Без костюма')) +
      '<strong>Захист ' +
      ctx.p.suit +
      '% ›</strong></span>',
    'kitLink'
  )
  const device = ctx.p.offline
    ? b('situation', sensor + ' ›', 'link')
    : '<span class="charge">' +
      '<svg viewBox="0 0 26 16" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="2" width="21" height="12" rx="2"/><path d="M25 6v4M4 5h14v6H4z" fill="currentColor"/></svg>' +
      sensor +
      '</span>'
  const rows = ctx.p.fieldZone
    ? latestImpacts(ctx) + b('pilot:timeline', 'Хронологія ›', 'row')
    : list(impacts(ctx), (e) => {
        const delta = e.before == null ? '' : ' · ' + e.before + '% → ' + e.after + '%'
        return historyRow(
          ctx,
          e,
          sym(signs[e.k]) +
            '<span>' +
            tag(clock(e.time)) +
            '<strong>' +
            esc(e.t + delta) +
            '</strong>' +
            esc(e.detail) +
            '</span>',
          'impact'
        )
      })
  const summary = !ctx.tactical
    ? b(
        'profile',
        avatar(ctx) +
          '<span class="callsign">' +
          tag(teamName(ctx, ctx.p.team)) +
          '<strong>' +
          esc(ctx.p.name) +
          '</strong><span>Редагувати профіль ›</span></span>',
        'sceneProfile identityCard'
      ) +
      '<div class="workbench"><div class="readings">' +
      statBar('Здоров’я', ctx.p.last?.hp ?? ctx.p.hp) +
      statBar('Доза', ctx.p.last?.rad ?? ctx.p.rad) +
      '</div></div>'
    : id
  return (
    summary +
    '<div class="loadout">' +
    kit +
    device +
    '</div>' +
    title('Впливи') +
    '<div class="effects">' +
    (rows || tag('Ще немає записів')) +
    '</div>'
  )
}
export function entityPreview(ctx, { name, id, team }) {
  return (
    '<div class="entityPreview">' +
    (ctx.teams.includes(team) ? symTeam(ctx, team) : sym('person')) +
    '<span><strong>' +
    esc(name) +
    '</strong>' +
    tag((ctx.teams.includes(team) ? teamName(ctx, team) + ' · ' : '') + 'ID ' + esc(id)) +
    '</span></div>'
  )
}
export function legacy(ctx, record, live = false) {
  const events = record.log,
    team = record.team || events[0]?.team || 'free'
  const docs = uniqueDocs(events.filter((e) => e.k === 'doc')),
    awards = events.filter((e) => e.k === 'award')
  const duration = Math.max(0, (record.time ?? record.clock ?? 0) - (events.at(-1)?.time ?? 0))
  const portrait = record.photo
  const route = [...events]
    .reverse()
    .filter((e) => e.k === 'team' && ctx.teams.includes(e.team))
    .map((e) => teamName(ctx, e.team))
    .concat(teamName(ctx, team))
    .filter((t, i, a) => t !== a[i - 1])
  return (
    '<div class="legacy" data-faction="' +
    team +
    '"><div class="finalPortrait">' +
    (ctx.tactical ? symTeam(ctx, team) : portrait ? '<img alt="" src="' + esc(portrait) + '">' : '') +
    '<div>' +
    tag('Сюжетна смерть · ' + clock(record.time ?? record.clock)) +
    title(record.name) +
    tag(teamName(ctx, team)) +
    '</div></div>' +
    (live
      ? '<p>Історію збережено в архіві. Ви можете повернутися до цієї гри з новим персонажем.</p>' +
        b('new', 'Створити персонажа', 'primary')
      : '') +
    (record.bio ? '<p>' + esc(record.bio) + '</p>' : '') +
    '<div class="legacyStats">' +
    [
      [
        'Час у грі',
        duration < 60
          ? duration + ' с'
          : (duration >= 3600 ? Math.floor(duration / 3600) + ' год ' : '') +
            Math.floor((duration % 3600) / 60) +
            ' хв'
      ],
      ['Знахідки', docs.length],
      ['Досягнення', awards.length]
    ]
      .map(([k, v]) => '<span>' + tag(k) + '<strong>' + v + '</strong></span>')
      .join('') +
    '</div>' +
    (route.length > 1 ? tag(route.join(' → ')) : '') +
    list(awards, (e) => '<p>' + sym('badge') + ' ' + esc(e.t) + '</p>') +
    (docs.length
      ? title('Знахідки') +
        list(
          docs,
          (e) => '<details><summary>' + esc(e.t) + '</summary>' + details(ctx, e, true, false) + '</details>'
        )
      : '') +
    title('Хронологія') +
    list(
      events,
      (e) =>
        '<div class="legacyEvent">' +
        tag(clock(e.time)) +
        '<span>' +
        esc(e.t) +
        (e.amount ? ' · ' + signed(e.amount) : '') +
        tag(esc(e.detail)) +
        '</span></div>'
    ) +
    (live ? b('archive', 'Архів персонажів ›', 'link') : '') +
    '</div>'
  )
}
export function farewell(ctx) {
  if (!ctx.p.draft) return legacy(ctx, ctx.p, true)
  return (
    '<div class="retire">' +
    title('Активація персонажа') +
    entityPreview(ctx, ctx.p.draft) +
    '<p>Покажіть запит майстру гри. Потім відскануйте його QR активації.</p>' +
    b('requestActivation', 'Показати запит · QR', 'primary') +
    b('camera', sym(2) + ' Сканувати відповідь', 'row') +
    (ctx.pilot?.simulating ? b('demoActivate', 'Демо · активувати персонажа', 'row') : '') +
    b('new', 'Редагувати персонажа', 'link') +
    b('archive', 'Архів персонажів ›', 'link') +
    '</div>'
  )
}
export function endScreen(ctx) {
  return (
    '<div class="sessionSummary">' +
    tag('Гру завершено · ' + clock(ctx.p.clock)) +
    '<strong>' +
    esc(ctx.p.name) +
    '</strong>' +
    tag(symTeam(ctx) + teamName(ctx, ctx.p.team) + ' · ' + money(ctx.p.cash)) +
    '</div>' +
    b('resume', 'Наступна гра · той самий персонаж', 'primary') +
    actionBar(
      'profileActions',
      b('export', sym(3) + 'Зберегти історію') + b('archive', sym('time') + 'Архів')
    ) +
    chronology(ctx)
  )
}
