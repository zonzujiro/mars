import { layout } from '../views/layout.js'
import { editor } from './layout.js'
import { draw } from './navigation.js'
import { title, tag, b, list, choiceRow, sym } from '../views/controls.js'
import { points, layers } from '../simulation/catalog.js'

export function onEdit(ctx) {
  ctx.patch({ draft: layout(ctx.model()) })
  return editor(ctx)
}

export function onFlip(ctx, { k }) {
  ctx.patch({ back: { ...ctx.state.back, [k]: !ctx.state.back[k] } })
  return draw(ctx)
}

export function onPoint(ctx, { k }) {
  return ctx.ports.browser.actionSheet(
    title(points[k][0]) +
      tag(
        [
          'База Привида',
          'База Х.І.М.І.К.',
          'База Бандитів',
          'База Вільних',
          'Переправа',
          'Торгівля',
          ctx.state.p.sensorRules ? 'Захист від викиду' : 'За правилами полігону потрібна база',
          'Орієнтир',
          'Орієнтир',
          'Орієнтир'
        ][k]
      ) +
      (+k < 4
        ? b('base:' + ['ghost', 'chem', 'bandit', 'free'][k], 'Демо · прибути', 'primary')
        : k === '6'
          ? b('shelter', 'Демо · увійти', 'primary')
          : '') +
      b('mark:' + k, ctx.state.marked === +k ? 'Зняти позначку' : 'Позначити на мапі', 'row')
  )
}

export function onZoom(ctx) {
  return ctx.ports.viewport.scaleMap(ctx.ports.viewport.zoom + 0.5)
}

export function onMinus(ctx) {
  return ctx.ports.viewport.scaleMap(ctx.ports.viewport.zoom - 0.5)
}

export function onLayers(ctx) {
  return ctx.ports.browser.actionSheet(
    title('Шари мапи') +
      list(layers, (t, i) =>
        choiceRow(
          'layer:' + i,
          sym(['layers', 'base', 'shelter', 'trade', 'quest'][i]),
          t,
          i === ctx.state.layer
        )
      ) +
      (ctx.state.tactical ? ctx.ports.gps.option() : '')
  )
}

export function onCheckUkraine(ctx) {
  if (ctx.state.tactical) ctx.ports.gps.toggle()
  return draw(ctx)
}

export function onLayer(ctx, { k }) {
  ctx.patch({ layer: +k })
  return draw(ctx)
}

export function onMark(ctx, { k }) {
  ctx.patch({ marked: ctx.state.marked === +k ? -1 : +k })
  return draw(ctx)
}
