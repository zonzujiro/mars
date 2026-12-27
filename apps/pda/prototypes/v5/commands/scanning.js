import { b } from '../views/controls.js'
import { examples } from '../simulation/catalog.js'
import { draw } from './navigation.js'
import { samples, receive } from './scanner.js'

export function onManual(ctx) {
  return ctx.ports.browser.presentSheet(
    'manual',
    '<label>Код з етикетки<input id="manualCode" autofocus enterkeyhint="go" maxlength="1200" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label>' +
      b('submitCode', 'Перевірити', 'primary')
  )
}

export function onNextCode(ctx, { a }) {
  ctx.patch({
    example: (ctx.state.example + examples.length + (a === 'nextCode' ? 1 : -1)) % examples.length
  })
  return draw(ctx)
}

export function onSamples(ctx) {
  if (ctx.ports.browser.demoScanner()) return samples(ctx)
  return
}

export function onShutter(ctx) {
  if (ctx.ports.browser.demoScanner()) return receive(ctx, examples[ctx.state.example])
  return
}

export function onScan(ctx, { k }) {
  return receive(ctx, k)
}
