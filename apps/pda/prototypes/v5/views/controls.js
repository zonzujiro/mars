export { step } from '../simulation/quests.js'
import { insignia } from '../stalker.js'
import { factions, paths, icon, symbols } from '../visuals.js'

export const esc = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export const b = (a, l, c = '') => '<button class="' + c + '" data-do="' + esc(a) + '">' + l + '</button>'
export const tag = (x) => '<small>' + x + '</small>',
  line = (x, y) => '<div class="line">' + x + y + '</div>',
  grid = (x) => '<div class="grid">' + x + '</div>'
export const list = (a, f) => a.map(f).join(''),
  sym = (n, paint = n) => insignia(paint, icon(symbols[n] || paths[n] || paths[3])),
  title = (t) => '<h2>' + esc(t) + '</h2>'
export const teamName = (ctx, t) => (ctx.p?.team === t && ctx.p?.teamName) || factions[t][0]
export const money = (n) => n.toLocaleString('uk-UA') + ' ₴',
  clock = (n) => new Date(n * 1000).toISOString().slice(11, 19)
export function picture(ctx, i, t = ctx.p.team) {
  return (
    '<i class="art" data-shot="' +
    i +
    '" style="background-image:url(./' +
    ({ duty: 'bandit', will: 'free', msop: 'ghost' }[t] || t) +
    '.jpg);background-position:' +
    (i % 2 ? '99%' : '1%') +
    ' ' +
    (i > 1 ? '99%' : '1%') +
    '"></i>'
  )
}
export const walletGlyph = (path) =>
  '<svg viewBox="0 0 36 32" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
  path +
  '"/></svg>'
export function actionBar(style, actions) {
  return '<div class="' + style + '" role="group">' + actions + '</div>'
}
export const bell = icon('M5 10a7 7 0 0 1 14 0v5l2 3H3l2-3zM10 21h4')
export function statBar(label, n) {
  return (
    '<span class="reading"><span>' + label + '</span><b>' + n + '%</b><i style="--n:' + n + '%"></i></span>'
  )
}
export function armor(n) {
  const fill = ['#424a4b', '#96744b', '#617568', '#698999', '#7b7976'][n]
  const side =
    '<path d="M87 54L48 68 28 112 18 176 40 185 56 148 69 114 63 182 79 194H109V73Z" fill="' +
    fill +
    '"/>' +
    '<path d="M49 69l20 16-8 27-28-10zM28 125l23 10-9 23-21-6zM63 167l47 4v18l-47-5z" fill="#293136"/>' +
    '<path d="M57 72l9-3 13 55-8 18zM70 143h15v28H70zM89 143h15v28H89z" fill="#4a5046"/>' +
    '<path d="M74 63l13-8 15 26-6 8-14-7zM20 173l21 8-4 12-21-9z" fill="#272f31"/>' +
    (n >= 2
      ? '<path d="M77 86h33v51H82l-9-16z" fill="#353f42"/><path d="M81 100h30m-30 8h30m-30 8h30m-29 8h29" stroke="#7c8980" stroke-width="3"/>'
      : '') +
    (n >= 3
      ? '<path d="M46 66l22 14-7 24-29-9z" fill="#9caba7"/><path d="M38 87l24 8" stroke="#e8b75e" stroke-width="5"/>'
      : '') +
    (n === 4
      ? '<path d="M72 62L40 73 19 141 11 178M15 146l27 9" stroke="#bec9cb" stroke-width="8" fill="none"/><circle cx="24" cy="129" r="8" fill="#b79555"/>'
      : '')
  return (
    '<svg class="armor" data-suit="' +
    n +
    '" viewBox="0 0 220 208" role="img" aria-label="' +
    'Комбінезон' +
    '"><g stroke="#101719" stroke-width="2" stroke-linejoin="round">' +
    side +
    '<g transform="translate(220 0) scale(-1 1)">' +
    side +
    '</g>' +
    '<path d="M87 55l23 32 23-32-8-23H95z" fill="#242e2d"/><path d="M110 84v106" stroke="#b3a998" stroke-dasharray="3 3"/>' +
    '<path d="M90 28Q90 6 110 6T130 28L126 51 110 63 94 51Z" fill="none" stroke="#a2b6ac" stroke-dasharray="4 3"/>' +
    '</g></svg>'
  )
}
export const signed = (n) => (n > 0 ? '+' : '') + money(n)
export const symTeam = (ctx, t = ctx.p.team) => icon(factions[t][9])
export function choiceRow(action, glyph, label, on, sub = '') {
  return (
    '<button class="sheetOption" data-do="' +
    action +
    '" aria-pressed="' +
    on +
    '">' +
    glyph +
    '<span>' +
    esc(label) +
    (sub ? tag(esc(sub)) : '') +
    '</span>' +
    (on ? icon('M4 12l5 5L20 6') : '') +
    '</button>'
  )
}
export function mapSymbol(ctx, n, t) {
  if (ctx.tactical && n === 'Антена')
    return icon('M8 22l4-15 4 15M9 17h6M6 3q-5 5 0 10M18 3q5 5 0 10M9 5q-3 3 0 6M15 5q3 3 0 6')
  if (ctx.tactical && n === 'Міст') return icon('M2 11h20M5 6v12M19 6v12M5 7q7 7 14 0M2 15h20')
  return sym(
    ['', 'base', 'shelter', 'trade', 'quest'][t],
    { Міст: 'bridge', Антена: 'antenna', Стежка: 'trail', Схованка: 'cache' }[n]
  )
}
export function input(id, label, value = '', max = 48) {
  return (
    '<label>' + label + '<input id="' + id + '" maxlength="' + max + '" value="' + esc(value) + '"></label>'
  )
}
export const registerIcon = () =>
  icon('M15 20v-2a6 4 0 0 0-12 0v2M9 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M19 7v8m-4-4h8')
