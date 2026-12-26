import { fieldLayers } from '../views/atlas.js'
import { layout } from '../views/layout.js'
import { editor } from './layout.js'
import { draw } from './navigation.js'
import { esc, title, tag, b, list, choiceRow, sym } from '../views/controls.js'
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
  const m = ctx.state.p.mapData?.markers[k]
  const adjacent =
    m && ctx.state.p.mapData.markers.filter((other) => other !== m && other.x === m.x && other.y === m.y)
  if (m)
    return ctx.ports.browser.actionSheet(
      title(m.label || m.name) +
        tag(esc([m.type, m.label && m.name, m.by].filter(Boolean).join(' · '))) +
        adjacent
          .map((other) =>
            Number.isInteger(other.pin)
              ? b(
                  'point:' + ctx.state.p.mapData.markers.indexOf(other),
                  esc(other.type + ' · ' + other.name),
                  'row'
                )
              : tag(esc(other.type + ' · ' + other.name))
          )
          .join('') +
        (m.description ? tag(esc(m.description)) : '') +
        (m.mission ? tag(esc(m.mission)) : '') +
        tag(esc(ctx.ports.gps.distance(m))) +
        (m.eligible === undefined ? '' : tag(m.eligible ? 'Відродження доступне' : 'Чужа база')) +
        (Number.isInteger(m.pin)
          ? b('pilot:namePin:' + m.pin, 'Назва мітки', 'row') +
            b('editPin:' + m.pin, 'Змінити тип', 'row') +
            b('movePin:' + m.pin, 'Перенести в центр мапи', 'row') +
            b('pilot:pin:remove:' + m.pin, 'Видалити позначку', 'danger')
          : '')
    )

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
  const data = ctx.state.p.mapData
  const available = new Set(data?.markers.map((marker) => Math.max(1, fieldLayers.indexOf(marker.type))))
  if (data?.buildings?.length) available.add(fieldLayers.indexOf('Спільні'))
  return ctx.ports.browser.actionSheet(
    title('Шари мапи') +
      list(ctx.state.p.mapData ? fieldLayers : layers, (t, i) =>
        data && i && !available.has(i)
          ? ''
          : choiceRow(
              'layer:' + i,
              sym(['layers', 'base', 'shelter', 'trade', 'quest', 'quest', 'quest', 'base'][i]),
              t,
              ctx.state.p.mapData
                ? i
                  ? !(ctx.state.layer & (1 << i))
                  : !ctx.state.layer
                : i === ctx.state.layer
            )
      ) +
      (ctx.state.p.mapData
        ? b('centerMap', 'До моєї позиції', 'row') +
          b('newPin', 'Позначити центр мапи', 'row') +
          b('pilot:shareMap', 'Обмін мітками', 'row') +
          b('gridMap', 'Координатна сітка', 'row') +
          (data.picking ? '' : b('measureMap', 'Лінійка', 'row')) +
          b('compassMap', 'Компас', 'row') +
          ctx.ports.gps.option()
        : ctx.state.tactical
          ? ctx.ports.gps.option()
          : '')
  )
}

export function onCheckUkraine(ctx) {
  if (ctx.state.tactical || ctx.state.p.mapData) ctx.ports.gps.toggle()
  return draw(ctx)
}

export function onLayer(ctx, { k }) {
  ctx.patch({ layer: ctx.state.p.mapData && +k ? ctx.state.layer ^ (1 << +k) : +k })
  return draw(ctx)
}

export function onMark(ctx, { k }) {
  ctx.patch({ marked: ctx.state.marked === +k ? -1 : +k })
  return draw(ctx)
}
