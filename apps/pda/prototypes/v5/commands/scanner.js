import { title, list, b, sym, esc, tag, step, teamName, money } from '../views/controls.js'
import { examples, exampleName, docs, goods } from '../simulation/catalog.js'
import { eventId } from '../views/organization.js'
import { activateCharacter } from './character.js'
import { entityPreview } from '../views/character.js'
import { discover, log, advance, settle } from './records.js'
import { sampleDocuments } from '../simulation/history.js'
import { factionReview, registration, change } from './factions.js'
import { moneyReview } from './commerce.js'
import { productArt } from '../views/commerce.js'
import { swapPhone } from './scenes.js'
import { draw } from './navigation.js'
import { details } from '../views/history.js'
import { goal } from '../views/objectives.js'

export function scanError(ctx, t) {
  if (!ctx.ports.modal.open && ctx.state.page === 'Сканер') {
    const view = ctx.ports.$('.scanner .finder')
    if (view) {
      let error = view.querySelector('.scanError')
      if (!error) {
        error = document.createElement('span')
        error.className = 'scanError'
        error.setAttribute('role', 'alert')
        view.append(error)
      }
      error.textContent = t
      return
    }
  }
  return ctx.ports.browser.toast(t)
}

export function samples(ctx) {
  ctx.ports.browser.actionSheet(
    title('Демо-коди') +
      list(examples, (k) =>
        b(
          'scan:' + k,
          sym({ MED: 'heart', RAD: 'dose', SALE: 'wallet', JOIN: 'base', HQ: 'quest' }[k] || 3) +
            '<span>' +
            esc(exampleName(k)) +
            '</span>›',
          'sheetOption'
        )
      ) +
      b('id', sym(2) + '<span>Мій QR</span>›', 'sheetOption')
  )
}

function isSale(kind, x) {
  return (
    kind === 'sale' &&
    (!x.secret || typeof x.secret === 'string') &&
    typeof x.key === 'string' &&
    typeof x.reason === 'string' &&
    typeof x.name === 'string' &&
    typeof x.from === 'string' &&
    typeof x.id === 'string' &&
    Number.isInteger(x.sum) &&
    x.sum > 0 &&
    x.sum <= 99999 &&
    (x.key === 'PAY' || Object.hasOwn(goods, x.key))
  )
}
function isReentry(ctx, kind, x) {
  return (
    kind === 'reentry' &&
    x.game === eventId(ctx.model()) &&
    ctx.state.role === 3 &&
    typeof x.callsign === 'string' &&
    x.callsign.trim() &&
    x.callsign.length <= 26 &&
    typeof x.to === 'string' &&
    /^[a-z0-9-]{1,40}$/i.test(x.to)
  )
}
export function receive(ctx, raw) {
  ctx.ports.$('.scanError')?.remove()
  if (!ctx.ports.flow && !ctx.ports.browser.demoScanner() && examples.includes(raw))
    return scanError(ctx, 'Демо-код недоступний у грі')
  let x
  try {
    x = raw.startsWith('M5:')
      ? JSON.parse(raw.slice(3))
      : {
          HQ: { kind: 'hq', team: ctx.state.p.team },
          SALE: {
            kind: 'sale',
            key: 'MED',
            sum: 150,
            reason: 'Аптечка',
            from: 'demo',
            name: 'Лис',
            id: ctx.ports.uid()
          },
          JOIN: { kind: 'join', team: 'ghost' },
          SHARE: { kind: 'doc', code: 'POST' }
        }[raw] || { kind: 'field', code: raw }
    if (!x || typeof x.kind !== 'string' || raw.length > 1200) throw Error()
  } catch {
    return scanError(ctx, 'Невідомий QR')
  }
  const { kind } = x
  if (raw.startsWith('M5:') && x.game !== eventId(ctx.model()))
    return scanError(ctx, 'Інша гра або старий QR')
  if (x.from === ctx.state.p.id) return scanError(ctx, 'Це ваш QR')
  if (ctx.state.p.ended) {
    if (
      !ctx.state.p.draft ||
      kind !== 'activation' ||
      x.to !== ctx.state.p.draft.id ||
      x.game !== eventId(ctx.model())
    )
      return scanError(ctx, 'Потрібен код активації цього персонажа')
    return activateCharacter(ctx)
  }
  return acceptScan(ctx, raw, x, kind)
}
function acceptScan(ctx, raw, x, kind) {
  if (isReentry(ctx, kind, x)) {
    ctx.patch({ packet: x })
    return ctx.ports.browser.confirmSheet(
      'Активувати персонажа?',
      entityPreview(ctx.model(), { name: x.callsign, team: 'free', id: x.to }),
      'authorize',
      'Створити QR активації'
    )
  }
  if (kind === 'activation') return scanError(ctx, 'Персонаж уже активний')
  if (specialQR(ctx, x)) return
  return scanItem(ctx, raw, x)
}
function scanJournal(ctx, x) {
  const sample = sampleDocuments().find((row) => row.time === x.sampleId)
  if (
    !sample &&
    !(typeof x.title === 'string' && x.title.trim() && typeof x.text === 'string' && x.text.trim())
  )
    return scanError(ctx, 'Невідомий запис')
  const extra = sample ? { img: sample.img, clip: sample.clip, sampleId: sample.time } : {}
  const e = log(ctx, 'doc', sample?.t ?? x.title, sample?.detail ?? x.text, {
    ...extra,
    via: 'Копія · ' + x.name,
    original: false
  })
  return showScan(ctx, e)
}
const validPacketId = (v) => typeof v === 'string' && /^[a-z0-9-]{1,40}$/i.test(v)
function scanItem(ctx, raw, x) {
  let e
  const { kind, code, team } = x
  if (['field', 'doc'].includes(kind) && typeof code === 'string' && Object.hasOwn(docs, code))
    e = discover(ctx, code, kind === 'doc' ? 'Копія · ' + (x.name || 'Тінь') : 'Полігон')
  else if (kind === 'journal' && typeof x.name === 'string') {
    return scanJournal(ctx, x)
  } else if (kind === 'field' && ['MED', 'RAD'].includes(code)) {
    ctx.patch({ packet: { code, id: 'sample-' + code } })
    return ctx.ports.browser.detailSheet(
      title(goods[code]) +
        (ctx.state.p.seen.includes(ctx.state.packet.id)
          ? tag('Цей QR уже використано')
          : b('take', 'Додати до спорядження', 'primary'))
    )
  } else if (raw === 'HQ' && kind === 'hq' && team === ctx.state.p.team && step(ctx.model()) === 2) {
    e = log(ctx, 'scan', 'Звіт прийнято', teamName(ctx.model(), team))
    advance(ctx)
  } else return scanTrade(ctx, raw, x)
  return showScan(ctx, e)
}
function isFactionChange(ctx, raw, kind, team) {
  return (
    raw === 'JOIN' &&
    ['join', 'expel'].includes(kind) &&
    ctx.ports.teams.includes(team) &&
    (kind === 'join' || team === ctx.state.p.team)
  )
}
function scanTrade(ctx, raw, x) {
  const { kind, team } = x
  let e
  if (isFactionChange(ctx, raw, kind, team)) {
    const target = kind === 'join' ? team : 'free'
    if (kind === 'join') return factionReview(ctx, target, 'join:' + target)
    return ctx.ports.browser.confirmSheet(
      'Перейти до ' + teamName(ctx.model(), target) + '?',
      tag(teamName(ctx.model(), ctx.state.p.team) + ' → ' + teamName(ctx.model(), target)),
      'join:' + target,
      'Підтвердити'
    )
  } else if (isSale(kind, x)) {
    if (ctx.state.p.seen.includes(x.id)) return scanError(ctx, 'Уже сплачено')
    ctx.patch({ pending: x })
    return moneyReview(
      ctx,
      x.reason,
      tag('Кому · ' + esc(x.name)) +
        (goods[x.key] && goods[x.key] !== x.reason ? tag(goods[x.key]) : '') +
        tag('На рахунку · ' + money(ctx.state.p.cash)) +
        tag('Після оплати · ' + money(ctx.state.p.cash - x.sum)),
      'buy',
      'Сплатити ' + money(x.sum),
      productArt(x.key)
    )
  } else if (
    kind === 'receipt' &&
    x.to === ctx.state.p.id &&
    ctx.state.p.bills?.some((b) => b.id === x.id && b.sum === x.sum) &&
    typeof x.name === 'string'
  ) {
    settle(ctx, x.name, x.id)
    if (ctx.ports.flow === 'trade' && ctx.state.p === ctx.state.seller && ctx.state.invoice?.id === x.id) {
      ctx.patch({ received: true })
      swapPhone(ctx, ctx.state.seller, 'Торгівля')
      return ctx.ports.browser.detailSheet(
        title('Зараховано ' + money(x.sum)) +
          tag(esc(ctx.state.invoice.reason)) +
          b('purchase', 'До покупки ›', 'row') +
          b('switchActor', 'До покупця', 'primary')
      )
    }
    draw(ctx)
    return
  } else if (kind === 'id')
    return ctx.ports.browser.detailSheet(
      entityPreview(ctx.model(), { name: x.name, id: x.from, team: x.team })
    )
  else if (kind === 'field') e = log(ctx, 'scan', 'Невідома знахідка', raw.slice(0, 250))
  else return scanError(ctx, 'Цей QR зараз не підходить')
  return showScan(ctx, e)
}
function showScan(ctx, e) {
  draw(ctx)
  ctx.ports.browser.detailSheet(
    details(ctx.model(), e) +
      (e.advanced
        ? b(
            'go:Завдання фракції',
            sym('quest') + '<span>' + tag('Завдання оновлено') + esc(goal(ctx.model())) + '</span>›',
            'sceneStep'
          )
        : '') +
      (e.k === 'doc' ? b('go:Журнал', 'У журналі ›', 'row') : '')
  )
}

export function specialQR(ctx, x) {
  const { kind, team, from, to, id } = x
  if (!['proof', 'pass', 'remove', 'approval', 'id'].includes(kind)) return false

  if (
    !validPacketId(from) ||
    !validPacketId(id) ||
    x.game !== eventId(ctx.model()) ||
    typeof x.name !== 'string' ||
    x.name.length > 32 ||
    ctx.state.p.seen.includes(id) ||
    (to && to !== ctx.state.p.id)
  ) {
    scanError(ctx, 'Чужий або використаний код')
    return true
  }
  ctx.patch({ packet: x })
  return applySpecialQR(ctx, x, x)
}
function applySpecialQR(ctx, x, { kind, team, from, to, id }) {
  if (kind === 'id') {
    registration(ctx, { name: x.name, id: from, team })
    return true
  }
  if (!ctx.ports.teams.includes(team)) {
    scanError(ctx, 'Невідома фракція')
    return true
  }
  if (kind === 'pass') {
    factionReview(ctx, team, 'accept', x.name)
    return true
  }
  if (team !== ctx.state.p.team) {
    scanError(ctx, 'Інша фракція')
    return true
  }
  if (kind === 'proof' && ctx.state.role === 1 && x.code === 'LAB' && validPacketId(x.ref)) {
    ctx.ports.browser.confirmSheet(
      docs.LAB[0],
      tag('Звіт · ' + esc(x.name)) + '<p>' + docs.LAB[1] + '</p>',
      'approve',
      'Підтвердити для ' + esc(x.name)
    )
    return true
  }
  if (kind === 'remove' && to === ctx.state.p.id) {
    change(ctx, 'free', 'Виключення · ' + x.name)
    ctx.updatePlayer({ seen: [...ctx.state.p.seen, id] })
    ctx.patch({ page: 'Стан' })
    draw(ctx)
    return true
  }
  if (
    kind === 'approval' &&
    to === ctx.state.p.id &&
    step(ctx.model()) === 2 &&
    ctx.state.p.log.some((e) => e.team === team && e.original && e.code === 'LAB' && e.id === x.ref)
  ) {
    ctx.updatePlayer({ seen: [...ctx.state.p.seen, id] })
    advance(ctx)
    const e = log(ctx, 'scan', 'Звіт прийнято', x.name)
    draw(ctx)
    ctx.ports.browser.detailSheet(details(ctx.model(), e))
    return true
  }
  scanError(ctx, 'Код не підходить для цього етапу')
  return true
}
