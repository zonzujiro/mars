import { esc,b, list, mapSymbol, sym } from './controls.js'
import { layers, points } from '../simulation/catalog.js'
import { icon } from '../visuals.js'

export const fieldLayers=['Усі','Бази','Укриття','Торгівля','Завдання','Загрози','Особисті']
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
    '<div class="viewport"><div class="land" '+(ctx.p.mapData?'data-field':'')+' style="--scale:' +
    ctx.zoom +
    ';background-image:url(' +
    (ctx.p.mapData?.image||ctx.terrain()) +
    (ctx.p.mapData?.image?');background-size:100% 100%;width:':');width:') +
    ctx.zoom * 100 +
    '%;height:' +
    ctx.zoom * 100 +
    '%">' +
    list(ctx.p.mapData?ctx.p.mapData.markers.map(m=>[m.name,m.x,m.y,Math.max(1,fieldLayers.indexOf(m.type))]):points, ([n, x, y, t], i) =>
      (ctx.p.mapData ? ctx.layer & (1<<t) : ctx.layer && ctx.layer !== t)
        ? ''
        : '<div style="left:' +
          x +
          '%;top:' +
          y +
          '%">' +
          b(
            'point:' + i,
            mapSymbol(ctx, n, Math.min(4,t)) + '<span>' + esc(n) + '</span>',
            [ctx.marked === i ? 'marked' : '', ctx.tactical && x < 20 ? 'westLabel' : '',ctx.p.mapData?.markers[i]?.mission ? (x>50?'taskWest':'taskEast'):''].join(' ').trim()
          ) +
          '</div>'
    ) +
    '</div></div><small class="legend">07　/　' +
    (ctx.p.mapData?(ctx.layer?'Вибрані шари':'Усі'):layers[ctx.layer]) +
    (ctx.tactical||ctx.p.mapData ? '' : ' · без GPS') +
    '</small>' +
    (ctx.tactical||ctx.p.mapData ? '<small class="locationState" role="status">Без GPS</small>' : '') +
    '<button class="layers" aria-label="Шари мапи" data-do="layers">' +
    sym('layers') +
    '</button><div class="zoom"><button data-do="zoom" aria-label="Збільшити">+</button><button data-do="minus" aria-label="Зменшити">−</button></div></div>'
  )
}
