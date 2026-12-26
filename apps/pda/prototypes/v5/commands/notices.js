import { centerBody, pendingNotices } from '../views/history.js'
import { b } from '../views/controls.js'

export function refreshCenter(ctx) {
  const body = ctx.ports.modal.querySelector('.sheetBody'),
    top = body.scrollTop
  body.innerHTML = centerBody(ctx.model())
  body.scrollTop = top
  ctx.ports.modal.querySelector('[data-do=read]').hidden = !pendingNotices(ctx.model()).length
}

export function notices(ctx) {
  ctx.ports.browser.presentSheet('notifications', centerBody(ctx.model()))
  ctx.ports.browser.moveNotices(false)
  ctx.ports.modal
    .querySelector('.sheetHead')
    .insertAdjacentHTML('beforeend', b('read', 'Закрити всі', 'link'))
  ctx.ports.modal.querySelector('[data-do=read]').hidden = !pendingNotices(ctx.model()).length
}
