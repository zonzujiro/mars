import { docs, goods, signs, type } from '../simulation/catalog.js'
import {
  b,
  clock,
  esc,
  list,
  money,
  picture,
  signed,
  sym,
  symTeam,
  tag,
  teamName,
  title
} from './controls.js'
import { player } from '../audio.js'
import { icon, symbols } from '../visuals.js'

export function personalImpact(e) {
  return e.k === 'hp' || (e.k === 'kit' && (e.t === goods.MED || e.t === goods.RAD))
}
export function pendingNotices(ctx) {
  const pending = new Set(ctx.p.alerts)
  return ctx.p.log.filter((e) => pending.has(e.id) && (!ctx.p.offline || e.k !== 'hp'))
}
export function noticeText(e, expanded = false) {
  const t = e.expelled ? 'Вас виключено з фракції' : e.t
  const amount = e.amount ? signed(e.amount) : ''
  const symbol = e.emission ? icon(symbols.dose) : sym(signs[e.k])
  const summary = '<strong>' + esc(t) + '</strong>' + tag(esc(e.detail))
  const value = amount ? '<b>' + esc(amount) + '</b>' : ''
  if (!expanded) return symbol + '<span>' + summary + '</span>' + value
  return (
    '<span class="noticeMeta">' +
    symbol +
    esc(type[e.k]) +
    '<time>' +
    clock(e.time) +
    '</time></span><span class="noticeCopy">' +
    summary +
    '</span>' +
    value
  )
}
export function centerBody(ctx) {
  const entries = pendingNotices(ctx)
  return (
    '<div class="noticeCenter">' +
    title('Сповіщення') +
    (ctx.p.newAwards ? b('pilot:awards', 'Нові досягнення · ' + ctx.p.newAwards, 'row') : '') +
    (ctx.p.recent?.length ? fieldRows(ctx.p.recent.slice(0, 3)) : '') +
    (list(
      entries,
      (e) =>
        '<div class="inbox" data-swipe="' +
        e.id +
        '">' +
        b('event:' + e.id, noticeText(e, true), 'noticeLine') +
        '<button class="link" aria-label="Закрити сповіщення" data-do="ack:' +
        e.id +
        '">×</button></div>'
    ) || (ctx.p.newAwards || ctx.p.recent?.length ? '' : '<p>Немає нових сповіщень</p>')) +
    b('go:Хронологія', 'Хронологія ›', 'link') +
    '</div>'
  )
}
export function journalTransfer(ctx, e) {
  if (ctx.p.dead || ctx.p.closed || ctx.p.ended || e.k !== 'doc') return ''
  const command = e.code && Object.hasOwn(docs, e.code) ? 'share:' + e.code : 'shareEntry:' + e.id
  const qrIcon = icon('M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4M14 20h2M20 14h1')
  return (
    '<button class="journalTransfer" data-do="' +
    esc(command) +
    '" aria-label="Передати через QR · ' +
    esc(e.t) +
    '">' +
    qrIcon +
    'Передати через QR</button>'
  )
}
export function journal(ctx, entries) {
  return (
    '<div class="feed">' +
    (list(entries, (e) => {
      const photo = e.img ? '<img src="./chronicle-' + e.img + '.jpeg" alt="">' : ''
      const meta =
        clock(e.time) + ' · ' + (e.clip ? 'Аудіо' : photo ? 'Фото' : e.k === 'scan' ? 'Скан' : 'Текст')
      const symbol = ctx.tactical
        ? icon(
            e.clip
              ? 'M2 12h4l2-7 4 14 3-12 2 5h5'
              : photo
                ? 'M2 3h20v18H2zM2 16l6-6 5 5 4-4 5 5M16 7h1v1h-1z'
                : 'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h8'
          )
        : ''
      return (
        '<div class="finding">' +
        b(
          'event:' + e.id,
          photo +
            '<span>' +
            symbol +
            tag(meta) +
            '<strong>' +
            esc(e.t) +
            ' ›</strong><span class="excerpt">' +
            esc(e.detail) +
            '</span></span>',
          'entry'
        ) +
        (e.clip ? player() : '') +
        '</div>'
      )
    }) || tag('Скануйте QR, щоб додати фото, аудіо чи документ.')) +
    '</div>'
  )
}
export function historyRow(ctx, e, body = moment(ctx, e), style = 'moment') {
  if (['cash', 'doc'].includes(e.k)) return b('event:' + e.id, body, style)
  return '<div class="' + style + (style === 'moment' ? ' fact' : '') + '">' + body + '</div>'
}
export function moment(ctx, e, count = 1, first = e) {
  const detail = e.detail || '',
    grouped = count > 1
  let heading = e.t,
    body = detail,
    art = '',
    kind = type[e.k]
  if (e.k === 'team' && e.t === teamName(ctx, e.team)) {
    function describeTeamChange() {
      const [route, reason, by] = detail.split(' · ')
      const [from, to] = route.split(' → ')
      if (to) {
        heading =
          from === to
            ? 'Фракція без змін'
            : reason === 'Виключення'
              ? 'Вас виключено з фракції'
              : reason === 'Вихід'
                ? 'Ви залишили фракцію'
                : reason === 'Запрошення'
                  ? 'Ви прийняли запрошення'
                  : 'Ви змінили фракцію'
        body = from === to ? to : by ? route + ' · ' + by : route
        kind = reason === 'Демо' ? 'Фракція · демо' : 'Фракція'
      } else {
        heading = detail.startsWith('Реєстрація')
          ? 'Ви почали гру у фракції «' + e.t + '»'
          : 'Ваша фракція · ' + e.t
      }
      art = picture(ctx, 0, e.team)
    }
    describeTeamChange()
  } else if (e.k === 'cash') {
    heading = (e.amount >= 0 ? 'Зараховано ' : 'Списано ') + money(Math.abs(e.amount))
    body = [e.t, detail].filter(Boolean).join(' · ')
  } else if (e.k === 'hp' && e.before != null) {
    function describeDamage() {
      heading = 'Аномалія · ' + (first.before ?? e.before) + '% → ' + e.after + '%'
      body = grouped ? 'Ударів: ' + count + ' · ' + clock(first.time) + ' – ' + clock(e.time) : detail
    }
    describeDamage()
  } else if (e.k === 'doc') {
    function describeDocument() {
      heading =
        (e.sample
          ? ''
          : e.original === false
            ? 'Отримано копію: '
            : e.via?.startsWith('Придбано')
              ? 'Придбано: '
              : 'Знайдено: ') + e.t
      if (e.img) art = '<img src="./chronicle-' + e.img + '.jpeg" alt="">'
    }
    describeDocument()
    if (e.clip) kind = 'Аудіозапис'
  } else if (e.k === 'goal') heading = 'Завдання · ' + e.t
  else if (e.k === 'award') heading = 'Здобуто «' + e.t + '»'
  else if (e.k === 'kit' && e.t === 'Комбінезон') {
    heading = 'Комбінезон · ' + detail
    body = ''
  }
  const badge = e.k === 'team' ? symTeam(ctx, e.team) : sym(signs[e.k])
  return (
    '<span class="stamp">' +
    badge +
    '</span><span class="momentBody ' +
    (art ? 'pictured' : '') +
    '">' +
    art +
    tag(clock(e.time) + ' · ' + esc(kind)) +
    '<strong>' +
    esc(heading) +
    '</strong>' +
    (body ? '<span class="outcome">' + esc(body) + '</span>' : '') +
    (grouped ? '<small>Записів · ' + count + '</small>' : '') +
    '</span>'
  )
}
function sameMoment(e, prev) {
  return (
    (e.batch && e.batch === prev?.batch) ||
    (e.k === 'hp' &&
      prev?.k === 'hp' &&
      prev.t === e.t &&
      prev.team === e.team &&
      prev.time >= e.time &&
      prev.time - e.time <= 180 &&
      (prev.before == null ? e.after == null : prev.before === e.after))
  )
}
export function chronology(ctx, events = ctx.p.log.filter((...args) => visibleEvent(ctx, ...args))) {
  const groups = []
  const payments = new Set(events.filter((e) => e.k === 'cash' && e.batch).map((e) => e.batch))
  for (const [i, e] of events.entries()) {
    const next = events[i + 1]
    if (e.k === 'scan' && e.batch && payments.has(e.batch)) continue
    if (
      e.k === 'scan' &&
      e.t === 'Зміна фракції' &&
      next?.k === 'team' &&
      next.time === e.time &&
      next.team === e.team
    )
      continue
    const g = groups.at(-1),
      prev = g?.at(-1)
    if (sameMoment(e, prev)) g.push(e)
    else groups.push([e])
  }
  if (!groups.length) return tag('Ще немає записів')
  return (
    '<div class="timeline">' +
    list(groups, (g) => {
      const head = g.find((e) => e.k === 'cash') || g[0]
      if (g.length === 1) return historyRow(ctx, head)
      return (
        '<details><summary class="moment">' +
        moment(ctx, head, g.length, g.at(-1)) +
        '</summary>' +
        list(g, (e) => historyRow(ctx, e)) +
        '</details>'
      )
    }) +
    '</div>'
  )
}
export function receiptView(ctx, e) {
  const incoming = e.amount > 0,
    exchange = e.t.startsWith('Обмін · ')
  const ref = e.receipt?.id || e.invoiceId
  const badge = exchange
    ? 'swap'
    : e.detail.includes('Торговець')
      ? 'trade'
      : e.detail === 'Майстер гри'
        ? 'badge'
        : 'wallet'
  return (
    '<div class="voucher ' +
    (incoming ? 'credit' : 'debit') +
    '">' +
    tag(clock(e.time) + ' · ' + teamName(ctx, e.team) + ' / ' + type[e.k]) +
    title(e.t) +
    '<h1>' +
    signed(e.amount) +
    '</h1><p>' +
    sym(badge) +
    '<span>' +
    esc(e.detail) +
    '</span></p>' +
    (e.balance != null ? tag((exchange ? 'Залишок на КПК' : 'Залишок') + ' · ' + money(e.balance)) : '') +
    tag((ref ? 'Рахунок' : 'Запис') + ' № ' + esc(ref || e.id)) +
    '</div>'
  )
}
export function details(ctx, e, old = false, showTitle = true) {
  if (e.k === 'cash' && e.amount != null) return receiptView(ctx, e)
  return (
    tag(clock(e.time) + ' · ' + teamName(ctx, e.team) + ' / ' + type[e.k]) +
    (showTitle ? title(e.t) : '') +
    (e.clip ? player() : '') +
    (e.img ? '<img class="full" src="./chronicle-' + e.img + '.jpeg" alt="">' : '') +
    (e.before != null
      ? '<strong class="change">' + sym('heart') + ' ' + e.before + '% → ' + e.after + '%</strong>'
      : '') +
    (e.amount != null ? '<h1>' + (e.amount > 0 ? '+' : '') + money(e.amount) + '</h1>' : '') +
    '<p>' +
    esc(e.detail) +
    '</p>' +
    (e.via ? tag(esc(e.via)) : '') +
    (old ? '' : journalTransfer(ctx, e))
  )
}
export const exposure = (e) =>
  e.k === 'hp' && ((e.hazard && e.detail.startsWith('Доза')) || e.detail.startsWith('Доза +'))
export function visibleEvent(ctx, e, index) {
  if (!ctx.p.offline || e.k !== 'hp') return true
  return ctx.p.offlineLog == null ? e.time < ctx.p.offline : index >= ctx.p.log.length - ctx.p.offlineLog
}
export const exposureHistory = (ctx) =>
  ctx.p.log.filter((...args) => visibleEvent(ctx, ...args)).filter(exposure)
export const impacts = (ctx) =>
  ctx.p.log.filter((...args) => visibleEvent(ctx, ...args)).filter(personalImpact)
function fieldRows(rows) {
  return (
    '<span class="fieldEvents">' +
    (list(
      rows,
      (line) =>
        '<span><time>' +
        esc(line.split(' · ')[0]) +
        '</time><span>' +
        esc(line.split(' · ').slice(1).join(' · ')) +
        '</span></span>'
    ) || 'Поки немає записів') +
    '</span>'
  )
}
export function recentEvents(ctx, size) {
  if (ctx.p.recent) return fieldRows(ctx.p.recent.slice(0, size))
  if (ctx.tactical) {
    const events = ctx.p.log.filter((...args) => visibleEvent(ctx, ...args)).slice(0, size)
    return (
      '<span class="fieldEvents">' +
      (list(events, (e) => {
        const change = e.before != null && e.after != null ? e.after - e.before : null
        const dose =
          e.k === 'hp' && (e.hazard ? e.t.match(/ · (\+\d+%)$/) : e.detail?.match(/^Доза (\+\d+%)/))?.[1]
        const amount =
          change != null
            ? (change > 0 ? '+' : '') + change + '%'
            : e.amount != null
              ? signed(e.amount)
              : dose || ''
        const name =
          e.k === 'team' ? teamName(ctx, e.team) : change != null || dose ? e.t.split(' · ')[0] : e.t
        return (
          '<span><time>' +
          clock(e.time).slice(0, 5) +
          '</time><span>' +
          esc(name) +
          '</span><b>' +
          esc(amount) +
          '</b></span>'
        )
      }) || 'Поки немає записів') +
      '</span>'
    )
  }
  const entries = ctx.p.log
    .filter((...args) => visibleEvent(ctx, ...args))
    .slice(0, size)
    .map((e) => ({
      ...e,
      t:
        e.before != null
          ? e.t.split(' · ')[0] + ' · ' + e.before + ' → ' + e.after + '%'
          : e.k === 'team'
            ? teamName(ctx, e.team)
            : e.t
    }))
  return miniHistory(entries, size)
}
export const twoFaces = (ctx, k, size = 1) => {
  switch (k) {
    case 'hp':
      if (ctx.p.fieldZone) return !!ctx.p.impacts?.length
      return !!ctx.p.offline || ctx.p.log.some(personalImpact)
    case 'money':
      return ctx.p.log.some((e) => e.k === 'cash')
    case 'docs':
      return (!ctx.tactical || size > 1) && journalPreviews(ctx).length > 1
    case 'dose':
      return exposureHistory(ctx).length > 0
    case 'profile':
    case 'award':
      return !ctx.tactical
    default:
      return false
  }
}
export function latestImpacts(ctx) {
  if (ctx.p.impacts) return fieldRows(ctx.p.impacts)
  const rows = impacts(ctx).slice(0, ctx.p.offline ? 1 : 2)
  const stale = ctx.p.offline ? tag('Останні дані · ' + clock(ctx.p.offline)) : ''
  return (
    '<span class="recentEffects">' +
    stale +
    list(rows, (e) => {
      const change = e.before != null ? e.before + '% → ' + e.after + '%' : e.detail.split(' · ')[0]
      return (
        '<span><time>' +
        clock(e.time).slice(0, 5) +
        '</time><span>' +
        esc(e.t) +
        '</span><b>' +
        esc(change) +
        '</b></span>'
      )
    }) +
    '</span>'
  )
}
export function exposureLog(ctx, size) {
  return miniHistory(
    exposureHistory(ctx).map((e) => ({ ...e, t: e.hazard ? e.t : e.detail.split(' · ')[0] })),
    size
  )
}
export function miniHistory(events, limit) {
  const caption = (e) =>
    e.amount != null ? signed(e.amount) : e.time == null ? esc(e.detail) : clock(e.time).slice(0, 5)
  return (
    '<span class="miniHistory">' +
    (list(
      events.slice(0, limit),
      (e) => '<span><span>' + esc(e.t) + '</span><b>' + caption(e) + '</b></span>'
    ) || 'Поки немає записів') +
    '</span>'
  )
}
export function journalPreviews(ctx) {
  if (ctx.pilot && !ctx.pilot.simulating) return ctx.pilot.discoveries()
  const seen = new Set()
  return ctx.p.log.filter((e) => {
    if (e.k !== 'doc' || (e.code && seen.has(e.code))) return false
    if (e.code) seen.add(e.code)
    return true
  })
}
export function discoveryPreview(e) {
  if (!e) return tag('Немає знахідок')
  const caption = e.img ? 'Фото' : e.clip ? 'Аудіо' : e.detail
  return (
    '<strong>' +
    esc(e.t) +
    '</strong><span class="docCaption">' +
    (e.unread ? '<em>Нове</em> · ' : '') +
    esc(caption) +
    '</span>'
  )
}
