import { eventId } from './organization.js'
import { actionBar, b, picture, sym } from './controls.js'
import { exampleName, examples, reticle, scenarios } from '../simulation/catalog.js'
import QR from 'qrcode'

export function qrValue(ctx, data) {
  return (
    'M5:' + JSON.stringify({ game: eventId(ctx), id: ctx.uid(), ...data, from: ctx.p.id, name: ctx.p.name })
  )
}
export function matrix(value, css) {
  const q = QR.create(value),
    n = q.modules.size
  let d = ''
  for (let i = 0; i < n * n; i++)
    if (q.modules.data[i]) d += 'M' + (i % n) + ' ' + Math.floor(i / n) + 'h1v1h-1z'

  return (
    '<svg class="' +
    css +
    '" viewBox="-4 -4 ' +
    (n + 8) +
    ' ' +
    (n + 8) +
    '" shape-rendering="crispEdges"><path d="' +
    d +
    '"/></svg>'
  )
}
export function scanner(ctx) {
  if (ctx.flow && ctx.transfer)
    return (
      '<div class="scanner"><div class="finder">' +
      picture(ctx, 0) +
      matrix(ctx.transfer, 'paper') +
      reticle +
      '</div><div class="picker"><strong>Демо · ' +
      (ctx.flow === 'trade' ? (ctx.paid ? 'Квитанція' : 'Рахунок') : scenarios[ctx.flow]) +
      '</strong></div>' +
      actionBar('scannerActions', b('scanScene', sym(2) + 'Сканувати', 'shutter')) +
      '</div>'
    )

  const demo = ctx.demoScanner(),
    code = examples[ctx.example]
  const counter = demo
    ? b('samples', 'ДЕМО · ' + (ctx.example + 1) + ' / ' + examples.length, 'sampleIndex')
    : ''
  const label = demo
    ? '<div class="picker"><button data-do="prevCode" aria-label="Попередній код">‹</button><strong aria-live="polite">' +
      exampleName(code) +
      '</strong><button data-do="nextCode" aria-label="Наступний код">›</button></div>'
    : ''
  return (
    '<div class="scanner"><div class="finder">' +
    picture(ctx, 0) +
    counter +
    (demo ? matrix(code, 'paper') : '') +
    reticle +
    '</div>' +
    label +
    actionBar(
      'scannerActions',
      b('manual', sym('keys') + 'Ввести код', 'aux') +
        b(demo ? 'shutter' : 'camera', sym(2) + (demo ? 'Сканувати' : 'Камера'), 'shutter') +
        (demo
          ? b(
              'camera',
              '<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M2 7h5l2-3h6l2 3h5v14H2Z"/><circle cx="12" cy="13" r="4"/></svg>Камера',
              'aux'
            )
          : b('id', sym(2) + 'Мій QR', 'aux'))
    ) +
    '</div>'
  )
}
