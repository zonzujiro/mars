import { pageHTML, simulationControls } from './views/pages.js'
import { applyAppearance } from './views/appearance.js'
import { stopPlayers } from './audio.js'

// Keep the existing article as the only scroller. Move the live control back
// to its original position on rotation, including after an embedded map.
export function bindWarningRow(screen) {
  const phone = screen.closest('#phone')
  let row, anchor
  function place() {
    const separate = getComputedStyle(screen).getPropertyValue('--warning-row').trim() === '1'
    if (separate && !row) {
      row = screen.querySelector(':scope > :is(.workbench,.fieldHome) > .live')
      if (!row) return
      anchor = document.createComment('warning')
      row.replaceWith(anchor)
      row.classList.add('warningRow')
      screen.before(row)
    } else if (!separate && row) {
      row.classList.remove('warningRow')
      anchor.replaceWith(row)
      row = anchor = null
    }
  }
  new ResizeObserver(place).observe(phone)
  return () => {
    row?.remove()
    row = anchor = null
    if (screen.querySelector('.live')) place()
  }
}
import { paths, icon } from './visuals.js'
import {
  b,
  clock,
  esc,
  grid,
  line,
  list,
  money,
  sym,
  symTeam,
  tag,
  teamName,
  title
} from './views/controls.js'
import { endScreen, farewell } from './views/character.js'
import { tacticalSwitch } from './views/layout.js'
import { sensorLabel } from './views/instruments.js'
import { alertsView, deathStage, deathView, left } from './views/field.js'

// Render a point-in-time projection. Display changes never write to the session.
export function renderFrame(ctx, ports) {
  const {
    p,
    role,
    tactical,
    page,
    trail,
    flow,
    pilot,
    transfer,
    paid,
    received,
    seller,
    buyer,
    teams,
    roles
  } = ctx
  const { $, screen, modal, gps, dock, viewport, browser } = ports
  const { refocus, syncHistory, toast } = browser
  const { rememberFieldCenter, mapResize, restoreFieldCenter } = viewport

  const { sceneControls } = createSceneControls({
    flow,
    $,
    p,
    page,
    paid,
    received,
    buyer,
    seller,
    transfer,
    screen
  })
  function draw() {
    const controls = simulationControls(ctx)
    const nav = dock(tactical)
    const previousTop = screen.scrollTop,
      previousPage = screen.dataset.page

    if (flow) document.body.classList.add('rehearsal')
    const focused = document.activeElement?.closest('#phone') && document.activeElement.dataset.do
    queueMicrotask(syncHistory)
    document.body.dataset.skin = p.team
    applyAppearance($('#phone'), ctx)
    $('#case').style.setProperty(
      '--rail',
      'url(' +
        new URL(
          (['duty', 'will', 'msop'].includes(p.team) ? 'ghost' : p.team) + '-bezel.webp',
          document.baseURI
        ).href +
        ')'
    )

    const { fieldTitle } = renderIdentity({ $, p, pilot, page, ctx, tactical, trail })
    const old = screen.querySelector('.viewport')
    if (old) {
      rememberFieldCenter(old)
      mapResize.unobserve(old)
    }

    renderPage({ screen, p, ctx, page, fieldTitle, nav, trail, controls })
    const view = screen.querySelector('.viewport')
    if (view) {
      if (tactical) view.parentElement.classList.add('fieldAtlas')
      restoreFieldCenter(view)
      view.addEventListener('scroll', () => rememberFieldCenter(view))
      mapResize.observe(view)
    }
    viewport.syncCompass()
    gps.sync()
    browser.connectPlayers(toast)
    $('nav').innerHTML =
      !p.started || p.closed || p.dead || p.ended
        ? ''
        : list(nav, (t, i) => {
            const glyph = tactical
              ? sym({ Стан: 0, Сканер: 2, Модулі: 'layers' }[t])
              : icon(paths[i === 3 ? 4 : i])
            return b('go:' + t, glyph + t, page === t ? 'active' : '')
          })
    ports.placeWarning()
    if (focused && !modal.open) refocus(focused)
    if (previousPage === page && previousTop && !p.dead) screen.scrollTop = previousTop
    screen.dataset.page = page

    const { down } = renderSimulator({ $, p, pilot, ctx, screen, teams, roles, role, controls })
    sceneControls()
    if (down) updateRevival()
  }
  function updateRevival() {
    const timer = screen.querySelector('.revClock')
    if (!timer) return
    const wait = deathStage(ctx) === 'search',
      total = wait ? 60 : 30,
      remaining = wait ? p.search : 30 - p.returnTime
    timer.textContent = left(remaining)
    timer.parentElement.style.setProperty('--progress', (1 - remaining / total) * 100 + '%')
    timer.parentElement.style.setProperty('--beat', wait ? '3s' : 1 + remaining / 22 + 's')
  }
  draw()
}

function createSceneControls({ flow, $, p, page, paid, received, buyer, seller, transfer, screen }) {
  function sceneControls() {
    if (!flow) return
    const head = $('body>header')
    if (p.dead) {
      head.innerHTML =
        b('flows', 'Сценарії') +
        b('jump', '+ час') +
        b('base:' + p.team, 'На базу') +
        '<a href="./">Вийти</a>'
      return
    }
    head.innerHTML =
      '<button data-do="flows">Сценарії</button><a href="?flow=' +
      flow +
      '">Спочатку</a><a href="./">Вийти</a>'
    document.querySelector('.guide')?.remove()
    let hint = ''
    if (flow === 'zone' && page === 'Стан') {
      const hit = p.log.some((e) => e.sceneHit)
      hint = hit
        ? b('go:Персонаж', 'Переглянути впливи ›')
        : p.zone === 'Радіація'
          ? b('expose', 'Залишитися · +3 хв')
          : b('rad', 'Увійти в зону радіації')
    } else if (flow === 'trade') {
      if (paid && received)
        hint = b(
          'switchActor',
          p === buyer ? 'До продавця · ' + money(seller.cash) : 'До покупця · ' + money(buyer.cash)
        )
      else if (paid && p === buyer) hint = b('showReceipt', 'Показати квитанцію')
      else if (transfer && page !== 'Сканер') hint = b('go:Сканер', 'До сканера')
    }
    if (hint) screen.insertAdjacentHTML('afterbegin', '<div class="guide">' + hint + '</div>')
  }
  return { sceneControls }
}
function setPhoneMode($, page, p, tactical) {
  $('#phone').classList.toggle('moduleV4', !tactical)
  $('#phone').classList.toggle(
    'walletOpen',
    page === 'Гаманець' && p.started && !p.closed && !p.dead && !p.ended
  )
  $('#phone').classList.toggle('homeV4', !tactical && p.started && !p.closed && !p.dead && !p.ended)
}
function fieldRoute(tactical, p, page, trail) {
  const fieldTitle =
    tactical && p.started && !p.closed && !p.dead && !p.ended && ['Мапа', 'Журнал'].includes(page)
  const route = fieldTitle
    ? page === 'Мапа' || trail.length
      ? '<button class="fieldBack" data-do="back" aria-label="Назад">' +
        icon('M20 12H4M11 5l-7 7 7 7') +
        page +
        '</button>'
      : '<strong class="fieldBack">' + page + '</strong>'
    : ''
  return { fieldTitle, route }
}
function renderIdentity({ $, p, pilot, page, ctx, tactical, trail }) {
  const tape = $('#case .callsignTape')
  tape.firstChild.textContent = p.team === 'free' ? p.name : ''
  $('#case').style.backgroundImage = pilot?.sector ? 'var(--rail)' : 'url(./' + p.team + '-rail.png)'
  const compact = page === 'Стан' && !p.dead
  const readback = compact
    ? sensorLabel(ctx)
    : sym('heart') + (p.last?.hp ?? p.hp) + '% ' + sym('dose') + (p.last?.rad ?? p.rad) + '%'
  setPhoneMode($, page, p, tactical)
  const identity =
    tactical && compact
      ? b('go:Профіль', esc(p.name), 'fieldName') +
        '<span class="fieldPage">/　Стан</span><button data-do="edit" class="fieldEdit" aria-label="Змінити">' +
        sym('settings') +
        '</button>'
      : ''
  const { fieldTitle, route } = fieldRoute(tactical, p, page, trail)
  $('#bar').innerHTML =
    identity +
    route +
    b(
      pilot?.sector && compact ? 'pilot:detector' : 'go:Персонаж',
      (pilot && !pilot.sector ? 'Демо · ' : '') + readback,
      'link'
    ) +
    b('die', 'Мене вбили', 'die') +
    tag(clock(p.clock).slice(0, 5))
  return { fieldTitle }
}
function renderPage({ screen, p, ctx, page, fieldTitle, nav, trail, controls }) {
  stopPlayers(screen)
  screen.innerHTML = p.closed
    ? endScreen(ctx)
    : p.dead
      ? deathView(ctx)
      : p.ended
        ? farewell(ctx)
        : (page === 'Стан'
            ? ''
            : fieldTitle || ['Мапа', 'Сканер'].includes(page)
              ? alertsView(ctx)
              : alertsView(ctx) +
                line(
                  !nav.includes(page) || (page === 'Журнал' && trail.length)
                    ? b('back', '‹ Назад', 'link')
                    : '',
                  title(page)
                )) + pageHTML(ctx, controls)
}
function renderSimulator({ $, p, pilot, ctx, screen, teams, roles, role, controls }) {
  $('#bar').hidden = !!(!p.started || p.closed || p.ended || p.dead)
  const down = !!p.dead && !p.closed
  pilot?.recovery(down ? deathStage(ctx) : null, p)
  const device = $('#phone')
  if (
    device.classList.contains('down') &&
    !down &&
    !p.closed &&
    !p.ended &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    screen.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 560 })
  device.classList.toggle('down', down)
  $('#labTools').innerHTML =
    (pilot
      ? ''
      : '<a class="row" href="/guide/">Покроковий огляд ›</a>' + b('flows', 'Демо-сценарії ›', 'row')) +
    b('new', '+ Ініціалізація', 'primary') +
    title('Вигляд фракції') +
    grid(list(teams, (t) => b('team:' + t, symTeam(ctx, t) + teamName(ctx, t), p.team === t ? 'on' : ''))) +
    tacticalSwitch(ctx) +
    title('Доступ у демо') +
    list(roles, (n, i) => b('role:' + i, n, role === i ? 'on row' : 'row')) +
    '<p>Проведіть по картці для звороту, по нижній панелі — для зміни екрана. Утримуйте віджет для налаштувань.</p>' +
    b('reset', 'Відновити приклад', 'row')
  const simulator = $('#sim')
  const expanded = [...simulator.querySelectorAll('details[data-tools][open]')].map((el) => el.dataset.tools)
  simulator.innerHTML = controls
  for (const el of simulator.querySelectorAll('details[data-tools]'))
    el.open = expanded.includes(el.dataset.tools)
  simulator
    .querySelector('.simPin')
    .setAttribute('aria-pressed', String(document.body.classList.contains('simPinned')))
  if (simulator.dataset.down !== String(down)) simulator.scrollTop = 0
  simulator.dataset.down = String(down)
  return { down }
}
