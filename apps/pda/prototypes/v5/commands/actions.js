import { submissionBlock, actionBlock } from '../simulation/eligibility.js'
import { handlers } from './handlers.js'
import { submitForm } from './forms.js'
import { go, draw } from './navigation.js'
import { adjustLayout, selectLayout } from './layout.js'
import { flowMenu, scanScene, swapPhone, sceneCode, showReceipt } from './scenes.js'
import { qrValue } from '../views/scanner.js'
import { applyHealth } from './field.js'
import { receive } from './scanner.js'
import { activateCharacter } from './character.js'
import { qr } from './codes.js'
import { pinPaths, extraPins, pinIcon, fieldLayers } from '../views/atlas.js'
import { tag, b, title } from '../views/controls.js'
import { forgetNotice } from './records.js'
import { refreshCenter } from './notices.js'
import { ledger } from './factions.js'
import { activeTheme } from '../appearance.js'
import { themeSheet } from '../views/appearance.js'

export function action(ctx, cmd) {
  const pins = ctx.state.p.personalPins || []
  if (cmd.startsWith('ownPin:')) {
    const i = Number(cmd.split(':')[1])
    return ctx.ports.browser.actionSheet(
      title(pins[i].name) +
        pins
          .map((pin, j) =>
            j !== i && pin.x === pins[i].x && pin.y === pins[i].y
              ? b('ownPin:' + j, 'Особисті · ' + pin.name, 'row')
              : ''
          )
          .join('') +
        b('editPin:' + i, 'Змінити тип', 'row') +
        b('movePin:' + i, 'Перенести в центр мапи', 'row') +
        b('pilot:pin:remove:' + i, 'Видалити позначку', 'danger')
    )
  }
  if (cmd.startsWith('pilot:pin:')) {
    const [, , name, x, y, index] = cmd.split(':')
    if (name !== 'remove' && ctx.state.p.mapData)
      ctx.patch({ layer: ctx.state.layer & ~(1 << fieldLayers.indexOf('Особисті')) })
    if (!ctx.state.p.mapData) {
      ctx.ports.browser.close()
      const next = [...pins]
      if (name === 'remove') next.splice(+x, 1)
      else if (Object.hasOwn(pinPaths, name))
        next[index === undefined ? pins.length : +index] = { name, x: +x, y: +y }
      ctx.replacePlayer({ ...ctx.state.p, personalPins: next })
      return draw(ctx)
    }
  }
  return pilotCommand(ctx, cmd, pins)
}
function pilotCommand(ctx, cmd, pins) {
  if (ctx.ports.pilot && cmd.startsWith('pilot:')) {
    ctx.ports.browser.close()
    const route = cmd.slice(6)
    if (route === 'simulation' && ctx.ports.flow) location.replace('./index.html')
    else if (route === 'simulation' && ctx.ports.pilot.simulating) go(ctx, 'Симуляція')
    else ctx.ports.pilot.open(route)
    return
  }
  if (ctx.ports.pilot && ['demoScan', 'demoDocs', 'demoGoals'].includes(cmd)) {
    ctx.patch({ trail: [...ctx.state.trail, { page: ctx.state.page, top: ctx.ports.screen.scrollTop }] })
    ctx.patch({ page: { demoScan: 'Сканер', demoDocs: 'Журнал', demoGoals: 'Завдання фракції' }[cmd] })
    draw(ctx)
    return
  }
  queueMicrotask(ctx.ports.browser.syncHistory)
  if (
    [
      'gridMap',
      'compassMap',
      'measureMap',
      'northMap',
      'undoMeasure',
      'addMeasure',
      'adjustCompass',
      'setNorth'
    ].includes(cmd)
  ) {
    ctx.ports.browser.close()
    return ctx.ports.viewport.configure(cmd, ctx.state.p.mapData)
  }
  if (cmd === 'pickOrder')
    return action(
      ctx,
      'pilot:pickOrder:' +
        ctx.ports.viewport
          .aim(ctx.ports.screen.querySelector('.viewport'))
          .map((n) => n * 100)
          .join(':')
    )
  return mapCommand(ctx, cmd, pins)
}
function mapCommand(ctx, cmd, pins) {
  if (cmd === 'newPin' || /^pinAt:[\d.]+:[\d.]+$/.test(cmd) || /^(editPin|movePin):\d+$/.test(cmd)) {
    const index = cmd.startsWith('pinAt:') ? NaN : Number(cmd.split(':')[1])
    const old = ctx.state.p.mapData ? ctx.state.p.mapData.markers.find((m) => m.pin === index) : pins[index]
    const v = ctx.ports.screen.querySelector('.viewport')
    const pos = cmd.startsWith('pinAt:')
      ? cmd.slice(6)
      : old && cmd.startsWith('editPin:')
        ? old.x + ':' + old.y
        : ctx.ports.viewport
            .aim(v)
            .map((n) => (n * 100).toFixed(3))
            .join(':')
    if (old && cmd.startsWith('movePin:'))
      return action(ctx, 'pilot:pin:' + old.name + ':' + pos + ':' + index)
    const choices = ctx.state.p.mapData ? { ...pinPaths, ...extraPins } : pinPaths
    return ctx.ports.browser.actionSheet(
      '<div class="pinChoices">' +
        Object.keys(choices)
          .map((n) => b('pilot:pin:' + n + ':' + pos + (old ? ':' + index : ''), pinIcon(n) + n, 'row'))
          .join('') +
        '</div>'
    )
  }
  if (ctx.state.p.mapData && cmd === 'centerMap') {
    ctx.ports.browser.close()
    const position = ctx.ports.gps.position
    if (!position)
      return ctx.ports.browser.actionSheet(
        tag('Позиція невідома · потрібен точний GPS або зона датчика на мапі')
      )
    return ctx.ports.viewport.center(position)
  }
  return displayCommand(ctx, cmd)
}
function displayCommand(ctx, cmd) {
  if (cmd === 'expand') {
    ctx.ports.modal.classList.toggle('expanded')
    return
  }
  const [a, k] = cmd.split(':')
  if (a === 'fullscreen') return ctx.ports.toggleFullscreen()
  if (a === 'appearance') return ctx.ports.browser.actionSheet(themeSheet(ctx.state))
  if (a === 'theme' || a === 'simpleDisplay') {
    const { appearance, p } = ctx.state
    if (a === 'theme' && activeTheme(p.team, k)[0] !== k) return
    const next = a === 'theme' ? { ...appearance, theme: k } : { ...appearance, simple: !appearance.simple }
    ctx.patch({ appearance: next })
    ctx.ports.browser.close()
    draw(ctx)
    if (!ctx.ports.storage.saveAppearance(next))
      ctx.ports.browser.toast('Оформлення діє лише до перезавантаження')
    return
  }
  if (
    ctx.ports.$('.layoutEdit') &&
    ['saveLayout', 'previewLayout', 'defaultLayout', 'toggle', 'size', 'side', 'up', 'down'].includes(a)
  )
    return adjustLayout(ctx, a, k)
  const identity = ctx.ports.browser.field('identity'),
    memberName = ctx.ports.browser.field('member'),
    group = ctx.ports.modal.querySelector('input[name=group]:checked')?.value,
    serial = ctx.ports.browser.field('serial'),
    amount = ctx.ports.browser.readAmount('amount')
  return simulatorCommand(ctx, a, k, { group, memberName, identity, serial, amount })
}
function simulatorCommand(ctx, a, k, fields) {
  if (a === 'tactical') {
    ctx.patch({ tactical: !ctx.state.tactical })
    ctx.ports.storage.saveTactical(ctx.state.tactical)
    ctx.ports.browser.hideLab()
    selectLayout(ctx)
    return go(ctx, 'Стан')
  }
  if (a === 'lab' || a === 'sim') {
    const on = document.body.classList.contains(a)
    document.body.classList.remove('sim', 'lab')
    if (!on) document.body.classList.add(a)
    return
  }
  if (a === 'flows') return flowMenu(ctx)
  if (a === 'closeSimulator') {
    document.body.classList.remove('sim')
    return
  }
  if (a === 'pinSimulator') {
    const pinned = document.body.classList.toggle('simPinned')
    ctx.ports.$('#sim .simPin').setAttribute('aria-pressed', String(pinned))
    return
  }
  document.body.classList.remove('lab')
  const quickFixture = a === 'fixture' && ['10', '300', '600', 'dose25', 'dose50', 'next'].includes(k)
  if (
    !document.body.classList.contains('simPinned') ||
    (!quickFixture &&
      ![
        'run',
        'tick',
        'half',
        'jump',
        'rad',
        'hit',
        'safe',
        'storm',
        'shelter',
        'heal',
        'reward',
        'expelled',
        'wound',
        'heavy',
        'touch',
        'monster',
        'battery',
        'connect',
        'base'
      ].includes(a))
  )
    document.body.classList.remove('sim')
  return scenarioCommand(ctx, a, k, fields)
}
function scenarioCommand(ctx, a, k, fields) {
  if (a === 'scanScene') return scanScene(ctx)
  if (a === 'relay' && ctx.ports.flow === 'trade') {
    ctx.patch({ relay: !ctx.state.relay })
    return draw(ctx)
  }
  if (a === 'buyerScan' && ctx.state.invoice) {
    return swapPhone(ctx, ctx.state.buyer, 'Сканер', qrValue(ctx.model(), sceneCode(ctx, ctx.state.invoice)))
  }
  if (a === 'purchase' && ctx.state.received)
    return swapPhone(
      ctx,
      ctx.state.buyer,
      ctx.state.invoice.key === 'SECRET'
        ? 'Журнал'
        : ctx.state.invoice.key === 'OTHER'
          ? 'Гаманець'
          : 'Спорядження'
    )
  if (a === 'switchActor' && ctx.state.received)
    return swapPhone(
      ctx,
      ctx.state.p === ctx.state.buyer ? ctx.state.seller : ctx.state.buyer,
      ctx.state.p === ctx.state.buyer ? 'Торгівля' : 'Гаманець'
    )
  if (a === 'expose' && ctx.ports.flow === 'zone') {
    applyHealth(ctx, 'tick', 180)
    ctx.updatePlayer({ log: [{ ...ctx.state.p.log[0], sceneHit: true }, ...ctx.state.p.log.slice(1)] })
    draw(ctx)
    ctx.ports.screen.scrollTop = 0
    return
  }
  if (a === 'showReceipt' && ctx.state.paid) return showReceipt(ctx)

  if (a === 'sellerScan' && ctx.state.paid)
    return swapPhone(ctx, ctx.state.seller, 'Сканер', qrValue(ctx.model(), ctx.state.sceneReceipt))
  return sheetCommand(ctx, a, k, fields)
}
function sheetCommand(ctx, a, k, fields) {
  if (a === 'close') {
    const finish = () => {
      ctx.ports.browser.close()
      if (ctx.state.running && ctx.state.page !== 'Торгівля') draw(ctx)
    }
    const motion =
      ctx.ports.modal.open &&
      ctx.ports.modal.classList.contains('notificationOverlay') &&
      ctx.ports.browser.moveNotices(true)
    if (motion)
      motion.onfinish = () => {
        if (ctx.ports.browser.isCurrentMotion(motion)) ctx.ports.dispatch('finishClose')
      }
    else finish()
    return
  }
  if (['camera', 'portrait'].includes(a)) return ctx.ports.browser.camera(a === 'portrait')
  if (a === 'submitCode') {
    const raw = ctx.ports.browser.field('manualCode')
    if (!raw) return ctx.ports.browser.toast('Введіть код')
    ctx.ports.browser.close()
    return receive(ctx, raw)
  }
  if (a === 'snap') {
    ctx.patch({ photo: ctx.ports.browser.takePortrait() ?? ctx.state.photo })
    return
  }
  if (ctx.state.p.ended && a === 'demoActivate' && ctx.state.p.draft && ctx.ports.browser.demoScanner()) {
    ctx.ports.browser.close()
    return activateCharacter(ctx)
  }
  if (ctx.state.p.ended && a === 'requestActivation' && ctx.state.p.draft)
    return qr(
      ctx,
      { kind: 'reentry', to: ctx.state.p.draft.id, callsign: ctx.state.p.draft.name },
      'Запит · ' + ctx.state.p.draft.name,
      tag('Покажіть код майстру гри.')
    )

  return playerCommand(ctx, a, k, fields)
}
function playerCommand(ctx, a, k, fields) {
  const { group } = fields
  const blocked = submissionBlock(ctx.state.p, a)
  if (blocked === 'ended') return ctx.ports.browser.toast('Історію завершено')
  if (blocked === 'waiting') return ctx.ports.browser.toast('Спочатку почніть гру')
  if (['save', 'offer', 'bonusSave', 'addPhysical'].includes(a) && submitForm(ctx, a, group) !== true) return
  if (a === 'ack') {
    forgetNotice(ctx, k)
    draw(ctx)
    if (ctx.ports.modal.open && ctx.ports.modal.classList.contains('notificationOverlay')) refreshCenter(ctx)
    return
  }
  if (a === 'buy' && ctx.state.pending) {
    if (ctx.state.p.seen.includes(ctx.state.pending.id)) return ctx.ports.browser.toast('Уже сплачено')
    if (ctx.state.p.cash < ctx.state.pending.sum) return ctx.ports.browser.toast('Недостатньо коштів')
  }
  return runPlayerAction(ctx, a, k, fields)
}
function runPlayerAction(ctx, a, k, fields) {
  const { group, memberName, identity, serial, amount } = fields
  if (a === 'attach' && (!serial || ledger(ctx).devices.some((d) => d.active && d.serial === serial)))
    return ctx.ports.browser.toast('Номер відсутній або зайнятий')
  if (a !== 'quote' && a !== 'addMember' && a !== 'enroll') ctx.ports.browser.close()
  const reason = actionBlock(ctx.state.p, a)
  if (reason === 'closed') return
  if (reason === 'inactive') return ctx.ports.browser.toast('Персонаж неактивний')
  const handle = handlers[a]
  if (handle) return handle(ctx, { a, k, group, memberName, identity, serial, amount })
  draw(ctx)
}
