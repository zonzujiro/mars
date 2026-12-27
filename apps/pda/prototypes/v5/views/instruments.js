import {
  discoveryPreview,
  exposureLog,
  journalPreviews,
  latestImpacts,
  miniHistory,
  noticeText,
  pendingNotices,
  recentEvents,
  twoFaces
} from './history.js'
import { b, clock, esc, line, list, money, statBar, step, sym, symTeam, tag, teamName } from './controls.js'
import { avatar, discoveryCount, widgetAudio } from './character.js'
import { alertsView, battery, protectedZone, radiationRate } from './field.js'
import { goods, points, widgets } from '../simulation/catalog.js'
import { goal, missionCard } from './objectives.js'
import { layout } from './layout.js'
import { commandWidget, masterWidget } from './organization.js'
import { merchant, tradeWidget } from './commerce.js'
import { atlas } from './atlas.js'
import { factions, icon, symbols } from '../visuals.js'

export function tile(
  ctx,
  k,
  { text, label, content, image, wide = false, large = false, rearLabel = label, rear = '' }
) {
  const flip = !large && twoFaces(ctx, k),
    turned = flip && ctx.back[k]
  const face = (title, body, hidden) => {
    const html = '<span class="faceTitle">' + title + '</span><span class="values">' + body + '</span>'
    return hidden
      ? '<span class="openFace reserveFace" inert aria-hidden="true">' + html + '</span>'
      : b('go:' + text, html, 'openFace')
  }

  const flipIcon = icon('M3 11a9 9 0 0 1 15-6l3 3M21 3v5h-5M21 13a9 9 0 0 1-15 6l-3-3M3 21v-5h5')
  const turn = !flip
    ? ''
    : '<button class="faceTurn" data-do="flip:' +
      k +
      '" aria-label="Перевернути · ' +
      esc(text) +
      '">' +
      flipIcon +
      '</button>'
  const size = large ? 'large wide' : wide ? 'wide' : 'sz1'
  return (
    '<div data-tile="' +
    k +
    '" class="slot tile ' +
    size +
    (k === 'hp' ? ' status' : '') +
    (turned ? ' reverse' : '') +
    '">' +
    '<div class="homeFace">' +
    (turned ? '' : image) +
    face(label, content, turned) +
    (flip ? face(rearLabel, rear, !turned) : '') +
    turn +
    widgetAudio(ctx, k, turned) +
    '</div></div>'
  )
}
export function pointChart(ctx, point) {
  return (
    '<span class="chart"><span style="background-image:url(' +
    ctx.terrain() +
    ');transform:translate(-' +
    (point?.[1] ?? 50) +
    '%,-' +
    (point?.[2] ?? 50) +
    '%)"></span>' +
    (point ? '<i></i>' : '') +
    '</span>'
  )
}
export const sensorLabel = (ctx) =>
  ctx.p.fieldZone
    ? ctx.p.sensor
      ? 'Датчик · підключено'
      : 'Без датчика'
    : ctx.p.offline
      ? 'Датчик · офлайн'
      : ctx.p.sensor || ctx.demoScanner()
        ? 'Датчик · ' + battery(ctx) + '%'
        : 'Без датчика'
const suitCaption = (p) => p.gearName + (p.gearDurability == null ? '' : ' · ' + p.gearDurability + '%')
function buildReadout(ctx, k, size, full) {
  const when = (e) => clock(e.time).slice(0, 5)
  const values = (value, caption) => '<strong>' + esc(value) + '</strong>' + tag(esc(caption))
  const history = (rows, empty, limit = 2) => (rows.length ? miniHistory(rows, limit) : tag(empty))
  const hp = ctx.p.last?.hp ?? ctx.p.hp,
    rad = ctx.p.last?.rad ?? ctx.p.rad
  const docs = journalPreviews(ctx)
  let label = widgets[k],
    other,
    front,
    rear,
    iconName
  function goalReadout() {
    if (ctx.pilot && !ctx.pilot.simulating) {
      label = ctx.pilot.code + ' · Завдання'
      iconName = 'quest'
      front = '<strong>' + esc(ctx.pilot.objective) + '</strong>'
      return
    }
    const n = step(ctx)
    label = n === 3 ? 'Завдання виконано' : 'Завдання · Крок ' + (n + 1)
    iconName = 'quest'
    const instruction = [
      'Відскануйте QR біля рації.',
      'Відскануйте QR на оригіналі протоколу.',
      'Передайте протокол № 17 керівнику фракції.'
    ][n]
    front =
      '<strong>' +
      esc(goal(ctx)) +
      '</strong>' +
      (instruction ? '<small class="fieldHint">' + instruction + '</small>' : '') +
      '<span class="ticks" aria-hidden="true">' +
      '<i></i>'.repeat(n) +
      (n === 3 ? '' : '<i class="current"></i>') +
      '</span>'
  }
  function timeReadout() {
    label = 'Останні події'
    iconName = 'time'
    front = recentEvents(ctx, full ? 5 : 2)
  }
  function docsReadout() {
    iconName = 3
    other = 'Раніше'
    front = discoveryPreview(docs[0])
    rear = history(docs.slice(1), 'Немає попередніх', size)
  }
  function doseReadout() {
    iconName = 'dose'
    other = 'Доза'
    const active = ctx.p.zone === 'Радіація'
    front = ctx.p.fieldZone
      ? values(radiationRate(ctx), ctx.p.active ? 'Викид' : ctx.p.zone || 'Фон ділянки')
      : ctx.p.offline
        ? values('Немає даних', 'Датчик поза зв’язком')
        : ctx.p.active && !protectedZone(ctx)
          ? values('+50% / хв', 'Викид') + (active ? tag('Радіація +5% / 3 хв') : '')
          : values(active ? '+5% / 3 хв' : 'Без приросту', active ? 'Радіація' : 'Фон ділянки')
    rear = exposureLog(ctx, size)
  }
  function gearReadout() {
    iconName = 'pack'
    if (ctx.p.fieldZone) {
      front = values(
        ctx.p.gearName,
        ctx.p.gearDurability == null ? 'Без захисту костюма' : 'Міцність · ' + ctx.p.gearDurability + '%'
      )
      return
    }
    const items = ctx.p.items.map((i) => goods[i] || i),
      real = ctx.p.physical || []
    front =
      '<span class="stock">' +
      line(tag('Віртуальні'), '<b>' + items.length + '</b>') +
      line(tag('Фізичні'), '<b>' + real.length + '</b>') +
      '</span>' +
      (items.length || real.length
        ? tag(esc([...new Set([...items, ...real])].slice(0, full ? 6 : 2).join(' · ')))
        : '')
  }
  function moneyReadout() {
    iconName = 'wallet'
    other = 'Операції'
    front = values(money(ctx.p.cash), 'На рахунку')
    rear = history(
      ctx.p.log.filter((e) => e.k === 'cash').map((e) => ({ ...e, t: when(e) + ' · ' + e.t })),
      'Операцій ще немає',
      size
    )
  }
  function mapReadout() {
    const point = points[ctx.marked] || points.find((x) => x[0] === factions[ctx.p.team][1])
    iconName = 'layers'
    front =
      pointChart(ctx, point) +
      values(point?.[0] || 'Сектор 07', (ctx.marked >= 0 ? 'Мітка' : 'База') + ' · без GPS')
  }
  function hpReadout() {
    label = 'Персонаж'
    iconName = 'person'
    other = 'Останні впливи'
    front = healthGauges(ctx, hp, rad)

    rear = latestImpacts(ctx)
  }
  switch (k) {
    case 'hp':
      hpReadout()
      break

    case 'map':
      mapReadout()
      break

    case 'money':
      moneyReadout()
      break

    case 'gear':
      gearReadout()
      break

    case 'dose':
      doseReadout()
      break

    case 'docs':
      docsReadout()
      break

    case 'time':
      timeReadout()
      break

    case 'goal':
      goalReadout()
      break

    default:
      return ''
  }
  return { label, other, front, rear, iconName }
}
function healthGauges(ctx, hp, rad) {
  const readings = [
    ['Здоров’я', hp, 'heart'],
    ['Доза', rad, 'dose'],
    [ctx.p.fieldZone ? 'Аномалії' : 'Захист', ctx.p.suit, 'suit']
  ]
  return (
    '<span class="gauges">' +
    list(
      readings,
      ([name, v, icon]) =>
        '<span>' +
        tag(sym(icon) + name) +
        '<strong>' +
        v +
        '<em>%</em></strong><i style="--reading:' +
        v +
        '%"></i></span>'
    ) +
    '</span>' +
    (ctx.p.fieldZone ? '' : '<small class="fieldSensor">' + sensorLabel(ctx) + '</small>') +
    (ctx.p.gearName
      ? tag(esc(suitCaption(ctx.p)))
      : !ctx.p.offline && ctx.p.suit
        ? '<small class="equippedLabel">Комбінезон</small>'
        : tag(ctx.p.offline ? 'Останні дані · ' + clock(ctx.p.offline) : 'Без костюма'))
  )
}
export function readout(ctx, k, size) {
  if (k === 'docs' && size === 1) {
    const label =
      '<span class="instrumentLabel">' +
      icon('M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h8') +
      widgets.docs +
      '</span>'
    return (
      '<div data-tile="docs" class="tile readout journalShortcut">' +
      b('go:' + widgets.docs, label, 'dial') +
      '</div>'
    )
  }
  const full = size === 3,
    flip = twoFaces(ctx, k, size) && !full,
    reverse = flip && ctx.back[k]

  const faces = buildReadout(ctx, k, size, full)
  if (!faces) return ''
  const { label, other, front, rear, iconName } = faces
  const dest = k === 'hp' || k === 'dose' ? 'Персонаж' : widgets[k]
  function readoutFaces() {
    const header = (t) => '<span class="instrumentLabel">' + sym(iconName) + esc(t) + '</span>'
    const body =
      header(reverse ? other : label) +
      (reverse ? rear : front) +
      (full && rear && twoFaces(ctx, k, size) ? header(other) + rear : '')
    const reserve = flip
      ? '<span class="dial reserveFace" inert aria-hidden="true">' +
        header(reverse ? label : other) +
        (reverse ? front : rear) +
        '</span>'
      : ''
    return { body, reserve }
  }
  const { body, reserve } = readoutFaces()
  return (
    '<div data-tile="' +
    k +
    '" class="tile readout ' +
    (size > 1 || k === 'goal' ? 'wide ' : '') +
    (k === 'hp' ? 'status ' : '') +
    (k === 'goal' ? 'assignment ' : '') +
    (full ? 'extended ' : '') +
    (reverse ? 'turned' : '') +
    '">' +
    b('go:' + dest, body, 'dial') +
    reserve +
    (flip
      ? b(
          'flip:' + k,
          '<span aria-label="' + esc(reverse ? label : other) + '">' + sym('swap') + '</span>',
          'turn'
        )
      : '') +
    widgetAudio(ctx, k, reverse) +
    '</div>'
  )
}
function buildWidget(ctx, k, size, wide) {
  const dose = ctx.p.last?.rad ?? ctx.p.rad
  const award = ctx.p.log.find((e) => e.k === 'award')
  const recent = (kind) => ctx.p.log.filter((e) => e.k === kind)
  const info = (main, sub) => '<strong>' + esc(main) + '</strong>' + tag(esc(sub))
  const to = widgets[k]
  let front,
    reverse,
    art = '',
    other = to
  function profileWidget() {
    front = info(ctx.p.name, 'ID · ' + ctx.p.id)
    art = avatar(ctx)
    reverse = info(
      ctx.p.revivalBases || (ctx.p.team === 'free' ? 'Будь-яка база' : factions[ctx.p.team][1]),
      'Після загибелі'
    )
    other = 'Відродження'
  }
  function awardWidget() {
    art = '<span class="medal"><span>' + sym('badge') + '</span></span>'
    front = info('Дослідник', award ? 'Здобуто' : discoveryCount(ctx) + ' / 3')
    reverse = award
      ? info(clock(award.time), award.detail)
      : info(money(ctx.p.bonus), 'Бонус за три знахідки')
    other = 'Винагорода'
  }
  function timeWidget() {
    front = recentEvents(ctx, size)
  }
  function docsWidget() {
    const [latest, ...earlier] = journalPreviews(ctx)
    front = discoveryPreview(latest)
    reverse = miniHistory(earlier, size)
    other = 'Раніше'
    if (latest?.img) art = '<img class="docPhoto" src="./chronicle-' + Number(latest.img) + '.jpeg" alt="">'
  }
  function doseWidget() {
    art = '<span class="widgetMark">' + sym('dose') + '</span>'
    front =
      info(dose + '%', ctx.p.offline ? 'Останні дані' : radiationRate(ctx)) +
      '<meter value="' +
      dose +
      '" max="100"></meter>'
    reverse = exposureLog(ctx, size)
    other = 'Доза'
  }
  function gearWidget() {
    if (ctx.p.fieldZone) {
      front = info(
        ctx.p.gearName,
        ctx.p.gearDurability == null ? 'Без захисту костюма' : 'Міцність · ' + ctx.p.gearDurability + '%'
      )
      return
    }
    front = info(
      ctx.p.items.length + (ctx.p.physical || []).length + ' шт.',
      [...new Set([...ctx.p.items.map((i) => goods[i]), ...(ctx.p.physical || [])])]
        .slice(0, wide ? 4 : 2)
        .join(' · ') || 'Поки порожньо'
    )
  }
  function moneyWidget() {
    front = info(money(ctx.p.cash), 'На рахунку')
    reverse = miniHistory(recent('cash'), 1)
    other = 'Операції'
  }
  function mapWidget() {
    front =
      ctx.marked >= 0
        ? info(points[ctx.marked][0], 'Позначка · без GPS')
        : info(factions[ctx.p.team][1], 'База · без GPS')
    art = pointChart(ctx, points[ctx.marked] || points.find((x) => x[0] === factions[ctx.p.team][1]))
  }
  switch (k) {
    case 'map':
      mapWidget()
      break

    case 'money':
      moneyWidget()
      break

    case 'gear':
      gearWidget()
      break

    case 'dose':
      doseWidget()
      break

    case 'docs':
      docsWidget()
      break

    case 'time':
      timeWidget()
      break

    case 'award':
      awardWidget()
      break

    case 'profile':
      profileWidget()
      break

    default:
      return ''
  }
  return { front, reverse, art, other, to }
}
export function widget(ctx, k, config = layout(ctx)) {
  if (k === 'master') return ctx.role === 3 ? masterWidget(ctx) : ''
  if (k === 'leader') return ctx.role === 1 ? commandWidget(ctx) : ''
  if (k === 'trade') return merchant(ctx) ? tradeWidget(ctx) : ''
  if (ctx.tactical && k === 'map') return atlas(ctx, true)
  if (ctx.tactical) return readout(ctx, k, config.sizes[k] || 1)
  if (k === 'goal')
    return '<div class="wide assignment" data-tile="goal">' + missionCard(ctx, true) + '</div>'
  const size = config.sizes[k] || 1,
    wide = size > 1

  const faces = buildWidget(ctx, k, size, wide)
  if (!faces) return ''
  const { art, other, to } = faces
  let { front, reverse } = faces
  if (size === 3 && twoFaces(ctx, k)) {
    front += reverse
    reverse = front
  }
  const label = k === 'gear' && !wide ? 'Речі' : to
  return tile(ctx, k, {
    text: k === 'dose' ? 'Персонаж' : to,
    label: esc(label),
    content: front,
    image: art,
    wide: wide,
    large: size === 3,
    rearLabel: esc(other),
    rear: reverse
  })
}
export function statusCard(ctx) {
  if (ctx.tactical) return readout(ctx, 'hp', 2)
  const readings =
    '<span class="readings">' +
    statBar('Здоров’я', ctx.p.last?.hp ?? ctx.p.hp) +
    statBar('Доза', ctx.p.last?.rad ?? ctx.p.rad) +
    '</span>'
  const summary = latestImpacts(ctx)
  const suit = ctx.p.gearName
    ? suitCaption(ctx.p)
    : ctx.p.suit
      ? 'Комбінезон · ' + ctx.p.suit + '%'
      : 'Без костюма'
  return tile(ctx, 'hp', {
    text: 'Персонаж',
    label: icon(symbols.heart) + ' Персонаж',
    content: readings + esc(suit),
    image: (ctx.p.fieldZone ? ctx.p.gearDurability != null : ctx.p.suit) ? '<i class="uniform"></i>' : '',
    wide: true,
    large: false,
    rearLabel: icon(symbols.heart) + ' Останні впливи',
    rear: summary
  })
}
export function homeAlert(ctx) {
  const entries = pendingNotices(ctx),
    count = entries.length
  const stack = count
    ? '<div class="noticeDeck depth' +
      Math.min(3, count) +
      '" data-swipe="' +
      entries[0].id +
      '">' +
      b('notices', noticeText(entries[0]) + '<i>›</i>', 'noticeLine') +
      '</div>'
    : ''
  return alertsView(ctx) + stack
}
function fieldSummary(ctx) {
  const p = ctx.p
  if (!p.fieldZone) return ''
  const base = p.fieldZone.startsWith('base')
  const location = base
    ? (p.homeBase ? 'Своя база' : 'Чужа база') + ' · ' + p.zone
    : p.fieldZone === 'clear'
      ? p.sensor
        ? 'Загроз поруч немає'
        : 'Без датчика'
      : p.zone
  const duration = (seconds) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  const effects = [
    p.lowHealth && '<strong>Мало здоров’я</strong>',
    p.drinkLeft && 'Горілка · ' + duration(p.drinkLeft),
    p.scienceLeft && 'Наукова аптечка · ' + duration(p.scienceLeft),
    p.reserve && !p.storm && !p.active && 'Анабіотик · ' + p.reserve
  ].filter(Boolean)
  const phone = 'v5' + (p.phoneCharge == null ? '' : ' · Телефон ' + p.phoneCharge + '%')
  return (
    '<div class="fieldSummary">' +
    b('pilot:detector', esc(location) + ' ›' + tag(phone), p.sensor ? '' : 'disconnected') +
    b('pilot:myQR', 'Мій QR') +
    (effects.length
      ? b('pilot:timeline', effects.map((text) => '<span>' + text + '</span>').join(''), 'fieldEffects')
      : '') +
    '</div>'
  )
}
export function dashboard(ctx, config, alerts = '') {
  const leading = ctx.tactical && config.order[0] === 'map'
  const rest = leading ? config.order.slice(1) : config.order
  return (
    (leading ? atlas(ctx, true) : '') +
    alerts +
    statusCard(ctx) +
    fieldSummary(ctx) +
    '<div class="tiles">' +
    list(rest, (k) => widget(ctx, k, config)) +
    '</div>'
  )
}
export function home(ctx) {
  const status = dashboard(ctx, layout(ctx), homeAlert(ctx))
  return (
    '<div class="' +
    (ctx.tactical ? 'fieldHome' : 'workbench') +
    '">' +
    line(
      b('go:Профіль', symTeam(ctx) + teamName(ctx, ctx.p.team) + ' · ' + esc(ctx.p.name), 'link name'),
      b('edit', sym('settings') + ' Змінити', 'link')
    ) +
    status +
    '</div>'
  )
}
