import { layout, availableWidget, layoutId, preset } from '../views/layout.js'
import { widgetDefaults, widgets } from '../simulation/catalog.js'
import { b, list, line, tag, sym, title, teamName } from '../views/controls.js'
import { twoFaces } from '../views/history.js'
import { merchant } from '../views/commerce.js'
import { dashboard } from '../views/instruments.js'
import { draw } from './navigation.js'

export function selectLayout(ctx) {
  ctx.ports.browser.applyLayoutMode(ctx.state.tactical)
  const config = layout(ctx.model())
  ctx.updatePlayer({ widgets: (ctx.state.layouts[ctx.state.p.team]?.order || widgetDefaults).slice() })
  ctx.patch({ back: { ...config.sides } })
}

export function editor(ctx, where = 0, preview = false) {
  const { order, sizes, sides } = ctx.state.draft
  const flip = (k, label) => b('side:' + k, label + ' · ' + (sides[k] ? 'Зворот' : 'Лицьовий'), 'link')
  const cards = list(
    order,
    (k, i) =>
      '<div class="arrangeItem" data-order="' +
      k +
      '"><div class="line">' +
      '<button class="grip" aria-label="Перетягнути ' +
      widgets[k] +
      '">≡</button><strong>' +
      widgets[k] +
      '</strong>' +
      '<button data-do="up:' +
      k +
      '" aria-label="Перемістити вище · ' +
      widgets[k] +
      '">↑</button><button data-do="down:' +
      k +
      '" aria-label="Перемістити нижче · ' +
      widgets[k] +
      '">↓</button><button class="link" data-do="toggle:' +
      k +
      '" aria-label="Прибрати · ' +
      widgets[k] +
      '">×</button>' +
      '</div>' +
      ((ctx.state.tactical && k === 'map') || ['goal', 'trade', 'leader', 'master'].includes(k)
        ? ''
        : line(
            b('size:' + k, ['1×1', '2×1', '2×2'][(sizes[k] || 1) - 1]),
            !twoFaces(ctx.model(), k, sizes[k]) ? '' : sizes[k] === 3 ? tag('Обидва боки') : flip(k, 'Старт')
          )) +
      '</div>'
  )
  const gallery = list(
    Object.keys(widgets).filter(
      (k) =>
        availableWidget(ctx.model(), k) &&
        (k !== 'trade' || merchant(ctx.model())) &&
        !order.includes(k) &&
        (!ctx.state.tactical || !['award', 'profile'].includes(k))
    ),
    (k) =>
      b(
        'toggle:' + k,
        sym(
          {
            master: 'settings',
            leader: 'base',
            trade: 'trade',
            map: 'layers',
            money: 'wallet',
            gear: 'pack',
            dose: 'dose',
            goal: 'quest',
            profile: 'person',
            time: 'time',
            docs: 3,
            award: 'badge'
          }[k]
        ) +
          '<span>' +
          widgets[k] +
          '</span>+',
        'galleryChoice'
      )
  )
  const mock = preview
    ? '<div inert class="workbench">' + dashboard({ ...ctx.model(), back: sides }, ctx.state.draft) + '</div>'
    : ''

  ctx.ports.browser.inputSheet(
    '<div class="layoutEdit">' +
      line(title('Віджети'), tag(teamName(ctx.model(), ctx.state.p.team))) +
      line(
        b('previewLayout', preview ? 'До редагування' : 'Переглянути', 'link'),
        b('saveLayout', 'Зберегти', 'primary')
      ) +
      (preview
        ? mock
        : (twoFaces(ctx.model(), 'hp') ? flip('hp', 'Персонаж') : '') +
          cards +
          (gallery ? title('Додати') + gallery : '') +
          b('defaultLayout', 'Як у фракції', 'row')) +
      '</div>',
    true
  )
  const cancel = ctx.ports.modal.querySelector('.close')
  cancel.textContent = 'Скасувати'
  cancel.setAttribute('aria-label', 'Скасувати')
  ctx.ports.$('.sheetBody').scrollTop = where
}

export function adjustLayout(ctx, a, k) {
  const top = ctx.ports.$('.sheetBody').scrollTop
  const { order, sizes, sides } = ctx.state.draft,
    i = order.indexOf(k)
  if (a === 'saveLayout') {
    const update = { ...ctx.state.layouts, [layoutId(ctx.model())]: ctx.state.draft }
    if (!ctx.ports.storage.saveLayouts(update)) return ctx.ports.browser.toast('Не вдалося зберегти макет')
    ctx.patch({ layouts: update })
    ctx.ports.browser.close()
    selectLayout(ctx)
    draw(ctx)
    return
  }
  if (a === 'previewLayout') return editor(ctx, 0, !ctx.ports.$('.layoutEdit .tiles'))
  if (a === 'defaultLayout') ctx.patch({ draft: preset(ctx.model()) })
  if (a === 'toggle')
    ctx.patch({ draft: { ...ctx.state.draft, order: i < 0 ? [...order, k] : order.filter((x) => x !== k) } })
  if (a === 'side') ctx.patch({ draft: { ...ctx.state.draft, sides: { ...sides, [k]: !sides[k] } } })
  if (a === 'size') {
    const size = ((sizes[k] || 1) % 3) + 1
    ctx.patch({
      draft: {
        ...ctx.state.draft,
        sizes: { ...sizes, [k]: size },
        sides: size === 3 ? { ...sides, [k]: false } : sides
      }
    })
  }
  if (a === 'up' || a === 'down') {
    const rest = order.filter((x) => x !== k),
      at = Math.max(0, i + (a === 'up' ? -1 : 1))
    ctx.patch({ draft: { ...ctx.state.draft, order: [...rest.slice(0, at), k, ...rest.slice(at)] } })
  }

  editor(ctx, top)
}

export function dropWidget(ctx, kind) {
  if (!ctx.ports.browser.finishDrag()) return
  if (kind === 'pointerup')
    ctx.patch({
      draft: {
        ...ctx.state.draft,
        order: [...ctx.ports.modal.querySelectorAll('[data-order]')].map((el) => el.dataset.order)
      }
    })
  editor(ctx, ctx.ports.$('.sheetBody').scrollTop)
}
