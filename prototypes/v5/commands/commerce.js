import { title, b, input, tag, money } from '../views/controls.js'
import { goods, prices } from '../simulation/catalog.js'
import { productArt } from '../views/commerce.js'

export function moneySheet(ctx, { heading, id, value, fields, action, label, art = '' }) {
  const amount =
    '<label class="moneyValue">Сума, ₴<input type="text" inputmode="numeric" autocomplete="off" id="' +
    id +
    '" value="' +
    value +
    '" enterkeyhint="' +
    (id === 'price' ? 'next' : 'done') +
    '"></label>'
  ctx.ports.browser.inputSheet(
    '<div class="moneyForm">' + title(heading) + amount + fields + b(action, label, 'primary') + '</div>'
  )
  if (art) ctx.ports.modal.querySelector('.moneyForm h2').insertAdjacentHTML('beforeend', art)
}

export function invoiceSheet(ctx, k) {
  const sale = k !== 'PAY'
  const fields =
    (sale ? '<input type="hidden" id="kind" value="' + k + '">' : '') +
    input('reason', sale ? 'Назва' : 'Призначення', goods[k] || 'Переказ', 72) +
    (k === 'SECRET'
      ? '<label>Текст після оплати<textarea maxlength="180" id="secret"></textarea></label>' +
        tag('Демо · QR містить текст. Лише вигадані дані.')
      : '')
  moneySheet(ctx, {
    heading: sale ? goods[k] : 'Запит коштів',
    id: 'price',
    value: prices[k] || 150,
    fields: fields,
    action: 'offer',
    label: 'Створити QR',
    art: sale ? productArt(k) : ''
  })
}

export function moneyReview(ctx, heading, details, action, label, art = '') {
  ctx.ports.browser.confirmSheet(heading, details, action, label, false, art)
}

export function exchange(ctx) {
  moneySheet(ctx, {
    heading: 'Обмін · демо',
    id: 'amount',
    value: 100,
    fields:
      tag('На КПК · ' + money(ctx.state.p.cash) + ' · Комісія 10%') +
      '<div class="exchangeChoice" role="radiogroup" aria-label="Напрям обміну">' +
      '<label><input type="radio" name="direction" value="in" checked><span>Готівка → КПК</span></label>' +
      '<label><input type="radio" name="direction" value="out"><span>КПК → готівка</span></label></div>',
    action: 'quote',
    label: 'Перевірити'
  })
}
