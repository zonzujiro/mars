import { qrValue, matrix } from '../views/scanner.js'
import { title, tag, esc } from '../views/controls.js'

export function qr(ctx, data, label, after = '') {
  const value = qrValue(ctx.model(), data)
  if (data.kind === 'journal' && value.length > 1200)
    return ctx.ports.browser.toast('Запис завеликий для одного QR')
  ctx.ports.browser.presentSheet(
    'qr',
    title(label) + matrix(value, 'code') + tag('Демо · ' + esc(ctx.state.p.name)) + after
  )
}
