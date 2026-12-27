import { widgetDefaults } from '../simulation/catalog.js'

export const roleWidget = (ctx) => (ctx.role === 1 ? 'leader' : ctx.role === 3 ? 'master' : null)
export const baseLayout = (ctx) => ({
  order:
    ctx.role === 2
      ? ['trade', 'money', 'docs']
      : roleWidget(ctx)
        ? [roleWidget(ctx), ...widgetDefaults]
        : widgetDefaults.slice(),
  sizes: {},
  sides: {}
})
export function preset(ctx) {
  const config = baseLayout(ctx)
  if (ctx.tactical) {
    config.order.splice(config.order.indexOf('money'), 0, 'time')
    config.sizes.time = 2
  }
  return withFieldMap(ctx, config)
}
export function withFieldMap(ctx, config) {
  if (!ctx.tactical || config.fieldMap) return config
  return {
    ...config,
    fieldMap: true,
    order: config.order.includes('map') ? config.order : ['map', ...config.order]
  }
}
export const tacticalSwitch = (ctx) =>
  '<button class="row skinSwitch" data-do="tactical" aria-pressed="' +
  ctx.tactical +
  '">Тактичний режим<span aria-hidden="true"></span></button>'
export const layoutId = (ctx) =>
  (ctx.role === 2 ? 'vendor-' : roleWidget(ctx) ? roleWidget(ctx) + '-' : '') +
  (ctx.tactical ? 'field-' : '') +
  ctx.p.team
export const availableWidget = (ctx, k) =>
  ['leader', 'master'].includes(k) ? k === roleWidget(ctx) : k !== 'goal' || ctx.role !== 2
export const layout = (ctx) => {
  const personal = ctx.layouts[(ctx.tactical ? 'field-' : '') + ctx.p.team]
  const config =
    ctx.layouts[layoutId(ctx)] ||
    (roleWidget(ctx) && personal ? { ...personal, order: [roleWidget(ctx), ...personal.order] } : preset(ctx))
  return withFieldMap(ctx, {
    ...config,
    order: config.order.filter((...args) => availableWidget(ctx, ...args))
  })
}
