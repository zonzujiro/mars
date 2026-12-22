import { title, input, b, tag, esc } from '../views/controls.js'
import { draw } from './navigation.js'
import { itemBlock } from '../views/character.js'
import { goods } from '../simulation/catalog.js'
import { useItem } from '../simulation/equipment.js'

export function onPhysical(ctx) {
  return ctx.ports.browser.inputSheet(
    title('Фізична річ') + input('physical', 'Назва', '', 60) + b('addPhysical', 'Додати', 'primary')
  )
}

export function onRemove(ctx, { k }) {
  return ctx.ports.browser.confirmSheet(
    'Прибрати запис?',
    tag(esc(ctx.state.p.physical[+k])) + '<p>Запис зникне зі списку фізичних речей.</p>',
    'removeItem:' + k,
    'Прибрати запис',
    true
  )
}

export function onRemoveItem(ctx, { k }) {
  ctx.updatePlayer({ physical: ctx.state.p.physical.filter((_, i) => i !== +k) })
  return draw(ctx)
}

export function onUse(ctx, { k }) {
  const code = ctx.state.p.items[+k]
  if (!code || itemBlock(ctx.model(), code))
    return ctx.ports.browser.toast('Стан не зміниться · річ збережено')
  const effect = {
    MED: 'Відновить до 25% здоров’я.',
    RAD: 'Зменшить дозу на 20 відсоткових пунктів, але не нижче нуля.',
    SUIT: 'Захист становитиме 20%.'
  }
  return ctx.ports.browser.confirmSheet(
    goods[code],
    tag(effect[code]) + (code === 'SUIT' ? '' : '<p>Після використання річ зникне зі спорядження.</p>'),
    'applyItem:' + k,
    code === 'SUIT' ? 'Одягти' : 'Використати'
  )
}

export function onApplyItem(ctx, { k }) {
  const next = useItem(ctx.state.p, ctx.ports.uid, +k)
  if (!next) return ctx.ports.browser.toast('Стан не зміниться · річ збережено')
  ctx.replacePlayer(next)
  return draw(ctx)
}

export function onSound(ctx) {
  ctx.updatePlayer({ sound: !ctx.state.p.sound })
  return draw(ctx)
}
