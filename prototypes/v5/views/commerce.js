import {
  actionBar,
  b,
  esc,
  line,
  list,
  money,
  picture,
  sym,
  symTeam,
  tag,
  teamName,
  title,
  walletGlyph
} from './controls.js'
import { eventCard } from './character.js'
import { eventBy } from './objectives.js'
import { goods, prices } from '../simulation/catalog.js'

export function wallet(ctx) {
  const transactions = ctx.p.log.filter((e) => e.k === 'cash')
  const face =
    '<div class="passCard digital">' +
    picture(ctx, 3) +
    line(symTeam(ctx) + esc(teamName(ctx, ctx.p.team)), tag('07')) +
    tag('На рахунку') +
    '<strong>' +
    money(ctx.p.cash) +
    '</strong></div>'
  const request = walletGlyph('M12 12V6L32 2V7M12 6L33 8V29H12V23M1 17H20M15 12L20 17L15 22M28 17H29')
  const swap = walletGlyph('M3 9H33M26 2L33 9L26 16M33 23H3M10 16L3 23L10 30')
  const bar = b('request', request + 'Запит коштів') + b('exchange', swap + 'Обмін')
  return (
    '<div class="walletView">' +
    face +
    actionBar('quickBar walletActions', bar) +
    list(
      (ctx.p.bills || []).filter((x) => x.key === 'PAY'),
      (x) => b('pending:' + x.id, 'Рахунок · ' + esc(x.reason) + ' · ' + money(x.sum) + '　›', 'row')
    ) +
    title('Рух коштів') +
    (list(transactions, (...args) => eventCard(ctx, ...args)) || tag('Ще немає операцій')) +
    '</div>'
  )
}
export const merchant = (ctx) => ctx.role === 2 || ctx.p.team === 'bandit'
export const orders = (ctx) => (ctx.p.bills || []).filter((x) => x.key !== 'PAY')
export function tradeStats(ctx) {
  const sales = ctx
    .ledger()
    .sales.map((...args) => eventBy(ctx, ...args))
    .filter(Boolean)
  return { sales, total: sales.reduce((sum, e) => sum + e.amount, 0), open: orders(ctx).length }
}
export function tradeWidget(ctx) {
  const { sales, total, open } = tradeStats(ctx)
  return (
    '<div data-tile="trade" class="wide tile marketSlot">' +
    b(
      'go:Торгівля',
      '<span>' +
        sym('trade') +
        ' Торгівля</span><strong>' +
        money(total) +
        '</strong>' +
        tag('Продажі · ' + sales.length + '   Очікують оплати · ' + open) +
        '<i>До товарів ›</i>',
      'marketLink'
    ) +
    '</div>'
  )
}
export function desk(ctx) {
  const { sales, total } = tradeStats(ctx)
  const mode =
    ctx.flow === 'trade' && !ctx.paid
      ? b('relay', ctx.relay ? 'Демо · зі зв’язком ›' : 'Демо · офлайн ›', 'link')
      : ''
  return (
    '<div class="market">' +
    line(tag('Виторг · ' + money(total)), mode || b('go:Гаманець', 'Гаманець ›', 'link')) +
    (orders(ctx).length
      ? title('До сплати') +
        list(orders(ctx), (x) =>
          b('pending:' + x.id, sym(2) + esc(x.reason) + ' · ' + money(x.sum) + ' ›', 'link')
        )
      : '') +
    (ctx.flow === 'trade' && ctx.received
      ? ''
      : stock(ctx.role === 2 ? Object.keys(goods) : ['SECRET', 'OTHER'])) +
    (sales.length ? title('Продажі') + list(sales, (e) => eventCard(ctx, e)) : '') +
    '</div>'
  )
}
export function productArt(k) {
  if (k === 'RAD')
    return '<svg class="bottle" viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(14 32 32)"><rect x="21" y="4" width="22" height="9" rx="2" fill="#a59376"/><path fill="#926037" stroke="#c89e6c" d="M24 14h16v5l6 5v32l-4 3H22l-4-3V24l6-5Z"/><path fill="#dbcfae" d="M18 28h28v21H18z"/><circle cx="32" cy="38" r="6" stroke="#6d4323" stroke-width="4" fill="none"/></g></svg>'
  const art = { MED: 'props2', SUIT: 'kit1', SECRET: 'props3', OTHER: 'fieldkit0' }[k]
  return art ? '<img class="merch" alt="" src="./bundle/' + art + '.webp">' : ''
}
export function stock(keys) {
  return (
    title('Товари') +
    list(keys, (k) =>
      b(
        'stock:' + k,
        productArt(k) +
          '<span>' +
          goods[k] +
          tag(
            {
              MED: 'Лікування',
              RAD: 'Зниження дози',
              SUIT: 'Захист',
              SECRET: 'Текст після оплати',
              OTHER: 'Власна назва'
            }[k]
          ) +
          '</span><b>' +
          money(prices[k]) +
          '</b>›',
        'stockChoice'
      )
    )
  )
}
