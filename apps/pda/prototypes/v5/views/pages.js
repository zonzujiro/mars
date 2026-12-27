import { prices, goods } from '../simulation/catalog.js'
import { clock, money } from './controls.js'
import { envTools } from './field.js'
import { leader, organizer } from './organization.js'
import { b, bell, esc, grid, list, picture, sym, symTeam, tag, teamName, title } from './controls.js'
import { chronology, journal, pendingNotices } from './history.js'
import { mission } from './objectives.js'
import { avatar, dossier, gear, medal, passport } from './character.js'
import { desk, merchant, wallet } from './commerce.js'
import { tacticalSwitch } from './layout.js'
import { appearanceSettings } from './appearance.js'
import { home } from './instruments.js'
import { atlas } from './atlas.js'
import { scanner } from './scanner.js'

const cup =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M6 3h12v5a6 6 0 0 1-12 0zM6 5H2c0 5 2 7 6 7m10-7h4c0 5-2 7-6 7M12 14v5m-4 2h8l-2-2h-4z"/></svg>'
function fieldSettings(p) {
  return (
    b('pilot:library', 'Пакети ігор ›', 'row') +
    (p.service ? b('pilot:connection', 'Сервер гри ›', 'row') : '') +
    (p.training || p.authority ? b('pilot:organizer', 'Майстер гри ›', 'row') : '') +
    (p.training ? b('pilot:simulation', 'Симуляція', 'row') : '')
  )
}
function moduleEntries(pilot, tactical) {
  const entries = [
    ['Персонаж', 'heart'],
    ['Гаманець', 'wallet'],
    ['Журнал', 3],
    ['Спорядження', 'pack'],
    ['Досягнення', 'badge'],
    ['Завдання фракції', 'quest'],
    ['Хронологія', 'time']
  ]
  if (pilot?.sector) {
    if (!tactical) entries.splice(4, 2, entries[5], entries[4])
    entries.push(['Рейтинг', 'ranking'])
  }
  if (tactical) entries.splice(1, 0, ['Мапа', 1])
  return entries
}
function launcher(ctx) {
  const { role, tactical, pilot, p } = ctx
  const entries = moduleEntries(pilot, tactical)
  const tools =
    (role === 1 ? b('go:Керування фракцією', symTeam(ctx) + 'Керування фракцією ›', 'row') : '') +
    (merchant(ctx) ? b('go:Торгівля', sym('trade') + 'Торгівля ›', 'row') : '') +
    (role === 3 ? b('go:Майстер гри', sym('settings') + 'Майстер гри ›', 'row') : '')
  return (
    (pilot && !pilot.sector && !pilot.simulating ? b('pilot:library', 'Пакети ігор', 'row') : '') +
    b(
      'go:Профіль',
      picture(ctx, 0) +
        avatar(ctx) +
        '<span>' +
        tag(
          (pilot?.sector && ['duty', 'will', 'msop'].includes(p.team) ? symTeam(ctx) + ' ' : '') +
            teamName(ctx, p.team)
        ) +
        '<strong>' +
        esc(p.name) +
        '</strong></span>›',
      'profileLaunch'
    ) +
    (pilot?.sector
      ? (p.fieldTrader ? b('pilot:merchant', 'Торгівля ›', 'row') : '') +
        (p.fieldLeader ? b('pilot:leader', 'Керування фракцією ›', 'row') : '')
      : tools) +
    (pilot?.sector ? '<div class="apps fieldApps">' : '<div class="apps">') +
    list(
      entries.filter(([, i]) => role !== 2 || i !== 'quest'),
      ([t, i]) =>
        b(
          i === 'ranking' ? 'pilot:ranking' : 'go:' + t,
          '<span>' +
            (i === 'ranking' ? cup : sym(i)) +
            '</span>' +
            (pilot?.sector && !tactical && i === 'quest' ? 'Завдання' : t) +
            (i === 'badge' && ctx.p.newAwards ? ' •' : '')
        )
    ) +
    '</div>' +
    b('notices', bell + 'Сповіщення　' + (pendingNotices(ctx).length || '') + ' ›', 'row') +
    (pilot?.sector
      ? b(
          'pilot:detector',
          '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 11v10M5 4a10 10 0 0 0 0 14M19 4a10 10 0 0 1 0 14M8 7a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8"/><circle cx="12" cy="11" r="2"/></svg>' +
            'Датчик <small class="sensorLabel">' +
            (p.sensor ? '● Підключено' : 'Підключити') +
            '</small> ›',
          'row'
        )
      : '') +
    b('go:Налаштування', sym('settings') + 'Налаштування　›', 'row')
  )
}
export function pageHTML(ctx, simulationControls) {
  const { role, roles, page, p, archive } = ctx
  switch (page) {
    case 'Симуляція':
      return (
        title('Тестові дані') +
        tag('Гаманець, датчик, ролі та події не змінюють прогрес гри.') +
        grid(
          b('demoScan', 'Сканер симуляції') +
            b('demoDocs', 'Журнал симуляції') +
            b('demoGoals', 'Завдання симуляції') +
            b('new', 'Ініціалізація')
        ) +
        tacticalSwitch(ctx) +
        title('Роль у симуляції') +
        list(roles, (n, i) => b('role:' + i, n, role === i ? 'on row' : 'row')) +
        simulationControls
      )
    case 'Стан':
      return home(ctx)
    case 'Мапа':
      return atlas(ctx)
    case 'Сканер':
      return scanner(ctx)
    case 'Журнал':
      return journal(
        ctx,
        p.log.filter((e) => e.k === 'doc')
      )
    case 'Модулі':
      return launcher(ctx)
    default:
      return characterPage(ctx, simulationControls)
  }
}
function characterPage(ctx, simulationControls) {
  const { role, roles, page, p, archive } = ctx
  switch (page) {
    case 'Персонаж':
      return dossier(ctx)
    case 'Гаманець':
      return wallet(ctx)
    case 'Спорядження':
      return gear(ctx)
    case 'Завдання фракції':
      return mission(ctx)
    case 'Досягнення':
      return medal(ctx)
    case 'Хронологія':
      return (
        (archive.length ? b('archive', 'Архів персонажів · ' + archive.length + '　›', 'row') : '') +
        chronology(ctx)
      )
    case 'Профіль':
      return passport(ctx)
    case 'Налаштування':
      return (
        tacticalSwitch(ctx) +
        appearanceSettings(ctx) +
        (ctx.pilot?.sector ? fieldSettings(p) : '') +
        '<button class="row skinSwitch" data-do="sound" aria-pressed="' +
        !!p.sound +
        '">Звуки клавіш<span aria-hidden="true"></span></button>'
      )
    case 'Керування фракцією':
      return leader(ctx)
    case 'Торгівля':
      return desk(ctx)
    case 'Майстер гри':
      return organizer(ctx)
  }
}
export function simulationStatus(p) {
  const status = [
    p.dead ? 'Загибель · ' + (p.zone || 'поза базою') : p.zone || 'Чисто',
    p.dead && p.search && 'Очікування ' + p.search + ' с',
    p.wound && 'Поранення ' + p.wound + ' с',
    p.storm && 'До викиду ' + p.storm + ' с',
    p.active && 'Викид ' + p.active + ' с',
    p.offline ? 'Без зв’язку' : 'Заряд ' + (p.battery ?? 92) + '%'
  ].filter(Boolean)
  return (
    tag('СЕКТОР 07　/　' + clock(p.clock)) +
    '<div>Здоров’я ' +
    Math.round(p.hp) +
    '% · Доза ' +
    Math.round(p.rad) +
    '% · ' +
    money(p.cash) +
    '</div><div>' +
    esc(status.join(' · ')) +
    '</div>'
  )
}

function sandboxTools({ p, role }) {
  const section = (id, label, rows) =>
    '<details data-tools="' +
    id +
    '"><summary>' +
    label +
    '</summary>' +
    grid(list(rows, ([action, text]) => b(action, text))) +
    '</details>'
  const items = ['MED', 'RAD', 'SUIT']
  const step = p.steps[p.team] || 0
  return (
    '<div class="sandboxTools">' +
    section('time', 'Час і стан', [
      ['fixture:10', '+10 с'],
      ['fixture:300', '+5 хв'],
      ['fixture:600', '+10 хв'],
      ['die', 'Загибель'],
      ['fixture:dose25', 'Доза +25'],
      ['fixture:dose50', 'Доза +50'],
      ...(p.storm || p.active || p.wound ? [['fixture:next', 'До кінця відліку']] : [])
    ]) +
    section('gear', 'Видати спорядження', [
      ...items.map((key) => ['fixture:' + key, goods[key] + ' +1']),
      ['go:Спорядження', 'Інвентар · ' + p.items.length]
    ]) +
    section('trade', 'Рахунки та баланс', [
      ...items.map((key) => ['fixture:bill' + key, goods[key] + ' · ' + prices[key] + ' ₴']),
      ['fixture:fund', '+100 ₴'],
      ['fixture:empty', 'Обнулити баланс'],
      ['go:Гаманець', 'Гаманець']
    ]) +
    section('field', 'Знахідки та завдання', [
      ['scan:POST', 'Журнал поста'],
      ['scan:LAB', 'Протокол № 17'],
      ['scan:CAMP', 'Фото табору'],
      ['scan:SHARE', 'Копія журналу'],
      ...(step === 2 && role !== 2 ? [['scan:HQ', 'Здати звіт']] : []),
      ['go:Журнал', 'Журнал'],
      ...(role !== 2 ? [['go:Завдання фракції', 'Завдання']] : [])
    ]) +
    '</div>'
  )
}

export function simulationControls(ctx) {
  const { p, running, demoScanner } = ctx
  const down = !!p.dead && !p.closed
  const header =
    '<div class="simHeader">' +
    b('closeSimulator', 'До КПК', 'simReturn') +
    '<div class="simReadings">' +
    simulationStatus(p) +
    '</div></div>' +
    title('Симулятор') +
    b('pinSimulator', 'Залишати відкритим', 'simPin row')
  if (p.closed || p.ended || !p.started) {
    return (
      header +
      (p.ended && p.draft && demoScanner() ? b('demoActivate', 'Демо · активувати персонажа', 'row') : '') +
      (p.ended
        ? b('new', 'Створити персонажа', 'row')
        : p.closed
          ? b('resume', 'Наступна гра', 'row')
          : b('begin', 'Почати гру', 'row')) +
      b('reset', 'Відновити приклад', 'row')
    )
  }
  return (
    header +
    (!down && !ctx.pilot && !ctx.flow && demoScanner() ? sandboxTools(ctx) : '') +
    (down ? b('jump', p.search ? 'Пропустити очікування' : '+30 с', 'row') : '') +
    grid(
      list(
        [
          ['run', running ? 'Пауза' : 'Старт'],
          ['tick', '+1 хв'],
          ['rad', 'Радіація +5'],
          ['hit', 'Аномалія −10'],
          ['safe', 'Чисто'],
          ['storm', 'Викид'],
          ['shelter', 'Укриття'],
          ['heal', 'Лікування'],
          ['reward', '+500 ₴'],
          ['bonus', 'Бонуси'],
          ['samples', 'Скан QR'],
          ['expelled', 'Виключення']
        ].filter(([k]) => !down || ['run', 'tick', 'safe'].includes(k)),
        ([k, n]) => b(k, n, (k === 'run' && running) || (k === 'storm' && (p.active || p.storm)) ? 'on' : '')
      )
    ) +
    envTools(ctx) +
    (down
      ? ''
      : title('Перевірити') +
        grid(list(['Гаманець', 'Персонаж', 'Хронологія', 'Спорядження'], (t) => b('go:' + t, t)))) +
    '<p>Тестові дані. Платежі, повноваження й датчик змодельовані. Дані лишаються на пристрої.</p>'
  )
}
