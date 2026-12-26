import { title, tag, list, symTeam, teamName, money, esc, b } from '../views/controls.js'
import { scenarios } from '../simulation/catalog.js'
import { selectLayout } from './layout.js'
import { draw } from './navigation.js'
import { settleInvoice } from '../simulation/wallet.js'
import { details } from '../views/history.js'
import { qr } from './codes.js'

const instructions = {
  find: 'Скануйте запис і відкрийте його в журналі.',
  trade: 'Натисніть «До товарів» і виставте рахунок покупцю.',
  join: 'Скануйте запрошення й підтвердьте вступ.',
  zone: 'Увійдіть у зону та перевірте, як зміниться доза.'
}

export function flowMenu(ctx) {
  if (ctx.ports.pilot) return
  const menu = document.createElement('dialog')
  menu.className = 'scenarioPicker'
  menu.setAttribute('aria-labelledby', 'scenarioTitle')
  menu.innerHTML =
    '<form method="dialog"><button>Закрити</button></form>' +
    '<h2 id="scenarioTitle">Демо-сценарії</h2>' +
    '<p>Виберіть дію для тренування. Прогрес гри не зміниться.</p>' +
    list(
      Object.entries(scenarios),
      ([key, name]) =>
        '<a class="flowLink" href="?flow=' +
        key +
        '"><strong>' +
        name +
        '</strong>' +
        instructions[key] +
        '</a>'
    )
  document.body.append(menu)
  menu.addEventListener('close', () => menu.remove(), { once: true })
  menu.showModal()
}

export function sceneCode(ctx, bill) {
  // In the linked rehearsal the simulated relay releases the text on payment.
  return ctx.state.relay && bill.key === 'SECRET' ? { ...bill, secret: '' } : bill
}

export function swapPhone(ctx, actor, where, code = '') {
  ctx.ports.browser.close()
  ctx.selectActor(actor)
  ctx.patch({ role: actor === ctx.state.seller ? 2 : 0 })
  ctx.patch({ transfer: code })
  ctx.patch({ page: where })
  ctx.patch({ trail: [] })
  selectLayout(ctx)
  draw(ctx)
  ctx.ports.screen.scrollTop = 0
}

export function scanScene(ctx) {
  const el = ctx.ports.$('.finder')
  if (!el || !ctx.state.transfer) return
  const raw = ctx.state.transfer
  const animation = el.animate(
    [
      { filter: 'brightness(1)' },
      { filter: 'brightness(1.45)', transform: 'scale(.97)' },
      { filter: 'brightness(.7)' }
    ],
    { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 220 }
  )
  animation.onfinish = () => {
    if (el.isConnected && !ctx.ports.modal.open && raw === ctx.ports.read().transfer)
      ctx.ports.dispatch('receive', raw)
  }
}

export function ceremony(ctx, activation = false) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return
  const overlay = document.createElement('div')
  overlay.className = 'ceremony'
  overlay.innerHTML =
    symTeam(ctx.model()) +
    tag(activation ? 'Персонажа активовано' : 'Вступ до фракції') +
    title(activation ? ctx.state.p.name : teamName(ctx.model(), ctx.state.p.team))
  ctx.ports.$('#phone section').append(overlay)
  overlay.onanimationend = () => overlay.remove()
  overlay.onclick = () => overlay.remove()
}

export function finishTrade(ctx) {
  if (ctx.state.received) return
  const bill = ctx.state.seller.bills.find((x) => x.id === ctx.state.invoice.id)
  if (!bill) return
  ctx.patch({ seller: settleInvoice(ctx.state.seller, ctx.ports.uid, ctx.state.buyer.name, bill.id) })
  ctx.patch({ received: true })
}

export function purchaseResult(ctx, secretDoc) {
  const doc = ctx.state.invoice.key === 'SECRET'
  const dest = doc ? 'Журнал' : ctx.state.invoice.key === 'OTHER' ? 'Гаманець' : 'Спорядження'
  ctx.ports.browser.detailSheet(
    '<div class="sceneSuccess">' +
      title('Оплачено · ' + money(ctx.state.invoice.sum)) +
      '<p>' +
      esc(ctx.state.invoice.reason) +
      '</p></div>' +
      (secretDoc ? details(ctx.model(), secretDoc) : '') +
      tag('Демо · квитанцію отримав ' + esc(ctx.state.seller.name)) +
      b('go:' + dest, 'Відкрити · ' + dest, 'primary') +
      b('switchActor', 'Переглянути продаж · ' + ctx.state.seller.name, 'row')
  )
}

export function showReceipt(ctx) {
  return qr(
    ctx,
    ctx.state.sceneReceipt,
    'Квитанція',
    tag('Списано ' + money(ctx.state.sceneReceipt.sum) + ' · покажіть продавцю') +
      b('sellerScan', 'До сканера продавця', 'primary') +
      (ctx.state.invoice.key === 'SECRET' && ctx.state.invoice.secret
        ? details(
            ctx.model(),
            ctx.state.p.log.find((e) => e.k === 'doc' && e.batch === ctx.state.invoice.id)
          )
        : '')
  )
}
