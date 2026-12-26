import { esc, b, list, mapSymbol, sym } from './controls.js'
import { layers, points } from '../simulation/catalog.js'
import { icon } from '../visuals.js'

export const fieldLayers = [
  'Усі',
  'Бази',
  'Укриття',
  'Торгівля',
  'Завдання',
  'Загрози',
  'Особисті',
  'Спільні'
]
export const pinPaths = {
  Лут: 'M3 8l9-5 9 5v10l-9 4-9-4z M3 8l9 4 9-4M12 12v10M8 5l9 5v4',
  Аномалія: 'M13 2L4 14h7l-1 8 10-13h-8z',
  Радіація:
    'M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M3 12a9 9 0 0 1 4.5-8l2.5 4-2 4z M21 12a9 9 0 0 0-4.5-8L14 8l2 4z M7.5 20a9 9 0 0 0 9 0L14 16h-4z',
  Мутант: 'M3 4l6 4h6l6-4-2 11-7 6-7-6z M7 11l3 2m7-2-3 2m-3 3h2'
}
export const extraPins = {
  Сховок: 'M3 9l3-5h12l3 5v11H3z M3 9h18M10 9v4h4V9',
  Небезпека: 'M12 3L2 21h20zM12 9v5m0 3v1',
  Ворог: 'M4 5l16 14M4 19L20 5M4 10V5h5M15 5h5v5',
  Точка: 'M12 22s7-8 7-13a7 7 0 0 0-14 0c0 5 7 13 7 13zM9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0'
}
export const pinIcon = (name) =>
  icon(
    Object.hasOwn(pinPaths, name)
      ? pinPaths[name]
      : Object.hasOwn(extraPins, name)
        ? extraPins[name]
        : 'M12 4v16M4 12h16'
  )
function mapFeatures(ctx) {
  return (
    (ctx.layer & (1 << 7)
      ? ''
      : list(
          ctx.p.mapData?.buildings || [],
          (o) =>
            '<i style="pointer-events:none;position:absolute;display:grid;place-items:center;font-style:normal;font-size:11px;overflow:hidden;background:#94774ab3;border:1px solid #ebc688;left:' +
            o.x +
            '%;top:' +
            o.y +
            '%;width:' +
            o.w +
            '%;height:' +
            o.h +
            '%;transform:translate(-50%,-50%) rotate(' +
            o.angle +
            'deg)">' +
            esc(o.name) +
            '</i>'
        )) +
    list(
      ctx.p.mapData ? [] : ctx.p.personalPins || [],
      (m, i) =>
        '<div class="personalPin" style="left:' +
        m.x +
        '%;top:' +
        m.y +
        '%">' +
        b('ownPin:' + i, pinIcon(m.name) + '<span>' + esc(m.name) + '</span>') +
        '</div>'
    ) +
    list(
      ctx.p.mapData
        ? ctx.p.mapData.markers.map((m) => [m.name, m.x, m.y, Math.max(1, fieldLayers.indexOf(m.type))])
        : points,
      ([n, x, y, t], i) =>
        (ctx.p.mapData ? ctx.layer & (1 << t) : ctx.layer && ctx.layer !== t)
          ? ''
          : '<div ' +
            (Number.isInteger(ctx.p.mapData?.markers[i]?.pin)
              ? 'class="personalPin" data-pin="' +
                (ctx.p.mapData.markers[i].order ? '' : ctx.p.mapData.markers[i].pin) +
                '" '
              : '') +
            'style="left:' +
            x +
            '%;top:' +
            y +
            '%">' +
            b(
              'point:' + i,
              markerLabel(ctx, i, n, t),

              [
                ctx.marked === i ? 'marked' : '',
                ctx.tactical && x < 20 ? 'westLabel' : '',
                ctx.p.mapData?.markers[i]?.mission ? (x > 50 ? 'taskWest' : 'taskEast') : ''
              ]
                .join(' ')
                .trim()
            ) +
            '</div>'
    )
  )
}
function markerLabel(ctx, i, n, t) {
  return (
    (ctx.p.mapData?.markers[i]?.order
      ? icon('M5 22V3m0 1c6-5 8 5 15 0v10c-7 5-9-5-15 0')
      : Number.isInteger(ctx.p.mapData?.markers[i]?.pin)
        ? pinIcon(n)
        : mapSymbol(ctx, n, Math.min(4, t))) +
    '<span>' +
    esc(ctx.p.mapData?.markers[i]?.label || n) +
    '</span>'
  )
}
export function atlas(ctx, embedded = false) {
  const control =
    ctx.tactical && embedded
      ? '<button class="mapSwitch" data-do="go:Мапа" aria-label="Розгорнути мапу">' +
        icon('M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7') +
        '</button>'
      : ''
  return (
    '<div ' +
    (embedded ? 'class="atlas embedded wide" data-tile="map"' : 'class="atlas"') +
    '>' +
    control +
    '<small class="mapReadout" hidden></small>' +
    (ctx.p.mapData
      ? '<button class="northMap" data-do="northMap" aria-label="Північ угорі" hidden>' +
        icon('M12 3L4 21l8-5 8 5z') +
        '</button>' +
        '<button class="compassDial" data-do="adjustCompass" aria-label="Налаштувати компас" hidden><i></i></button>' +
        '<button class="setNorth" hidden data-do="setNorth">Тут північ</button>' +
        '<div class="mapMeasure" hidden><span role="status"></span>' +
        '<button data-do="addMeasure" aria-label="Додати центр до маршруту">' +
        icon('M12 4v16M4 12h16') +
        '</button>' +
        '<button data-do="undoMeasure" aria-label="Скасувати точку">' +
        icon('M9 4L3 10l6 6M3 10h11a6 6 0 0 1 6 6v4') +
        '</button>' +
        '<button data-do="measureMap" aria-label="Закрити лінійку">' +
        icon('M5 5l14 14M5 19L19 5') +
        '</button></div>'
      : '') +
    '<span aria-hidden="true" class="mapAim"></span>' +
    (ctx.p.mapData?.picking
      ? b('pickOrder', 'Обрати місце', 'leavePin') + b('pilot:pickOrder:cancel', 'Скасувати', 'cancelPick')
      : b(
          'newPin',
          icon('M12 2v5m0 10v5M2 12h5m10 0h5M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0') +
            '<span>Залишити мітку</span>',
          'leavePin'
        )) +
    '<div class="viewport"><div class="land" ' +
    (ctx.p.mapData ? 'data-field' : '') +
    ' style="--scale:' +
    ctx.zoom +
    ';background-image:url(' +
    (ctx.p.mapData?.image || ctx.terrain()) +
    (ctx.p.mapData?.image ? ');background-size:100% 100%;width:' : ');width:') +
    ctx.zoom * 100 +
    '%;height:' +
    ctx.zoom * 100 +
    '%">' +
    '<i class="mapGrid"></i>' +
    mapFeatures(ctx) +
    '</div></div><small class="legend">07　/　' +
    (ctx.p.mapData ? (ctx.layer ? 'Вибрані шари' : 'Усі') : layers[ctx.layer]) +
    (ctx.tactical || ctx.p.mapData ? '' : ' · без GPS') +
    '</small>' +
    (ctx.tactical || ctx.p.mapData ? '<small class="locationState" role="status">Без GPS</small>' : '') +
    '<button class="layers" aria-label="Шари мапи" data-do="layers">' +
    sym('layers') +
    '</button><div class="zoom"><button data-do="zoom" aria-label="Збільшити">+</button><button data-do="minus" aria-label="Зменшити">−</button></div></div>'
  )
}
