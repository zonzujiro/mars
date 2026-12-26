import { base, eligible, protectedZone, deathStage } from '../simulation/health.js'
export { base, eligible, protectedZone, deathStage }
import { b, clock, esc, grid, list, symTeam, tag, teamName, title } from './controls.js'
import { factions, icon } from '../visuals.js'

function doseWarning(p) {
  if (p.fieldZone) return p.fieldHarm ? 'Доза ' + p.rad + '% · −' + p.fieldHarm + '% здоров’я / хв' : ''
  return p.rad >= 50 ? 'Критична доза ' + p.rad + '%' : ''
}
export function radiationRate(ctx) {
  if (ctx.p.fieldZone) {
    const r = ctx.p.resistance
    const rate =
      ctx.p.fieldDose * (1 - r.radiation / 100) +
      (ctx.p.active && !protectedZone(ctx) ? ctx.p.emissionRate * (1 - r.emission / 100) : 0)
    return rate ? '+' + Number(rate.toFixed(2)) + '% / хв' : 'Без приросту'
  }
  return ctx.p.offline
    ? 'Немає зв’язку'
    : ctx.p.active && !protectedZone(ctx)
      ? '+50% / хв'
      : ctx.p.zone === 'Радіація'
        ? '+5% / 3 хв'
        : 'Без приросту'
}
export const left = (n) => clock(n).slice(3)

export function deathView(ctx) {
  const stage = deathStage(ctx),
    wait = stage === 'search',
    travel = stage === 'travel'
  const baseName = ctx.p.team === 'free' ? 'Будь-яка база' : factions[ctx.p.team][1]
  const stamp = ctx.p.log.find((e) => e.k === 'hp' && e.t === 'Загибель')?.time
  const label = wait ? 'Залишайтеся на місці' : travel ? 'Поверніться на базу' : 'Відродження'
  const hint = wait
    ? ctx.p.searching
      ? 'Дочекайтеся завершення обшуку'
      : 'Час на обшук'
    : travel
      ? 'Залишайтеся на базі 30 секунд безперервно'
      : 'Залишайтеся в зоні до кінця відліку'
  return (
    '<div class="revival ' +
    stage +
    '"><div class="mist"></div><div class="unit">' +
    symTeam(ctx) +
    '<span>' +
    esc(teamName(ctx, ctx.p.team)) +
    ' · ' +
    esc(ctx.p.name) +
    '</span></div>' +
    '<div class="revInfo">' +
    tag('Загибель' + (stamp != null ? ' · ' + clock(stamp) : '')) +
    '<h2>' +
    label +
    '</h2>' +
    (travel ? '' : '<div class="revClock" role="timer"></div><div class="revTrack"><i></i></div>') +
    (wait
      ? ''
      : '<div class="revBase">' +
        icon('M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0') +
        esc(travel ? baseName : ctx.p.zone) +
        '</div>') +
    '<p>' +
    hint +
    '</p>' +
    (wait ? b('search', ctx.p.searching ? 'Обшук завершено' : 'Триває обшук', 'link') : '') +
    '<svg class="pulse" viewBox="0 0 300 36" aria-hidden="true"><path d="M0 18H132L138 16L142 21L148 4L153 31L158 15L163 18H300"/></svg></div></div>'
  )
}
export function hazard(ctx) {
  return ctx.p.fieldZone?.startsWith('base') ||
    base(ctx) ||
    ctx.p.zone === 'Укриття' ||
    (ctx.p.zone === 'Монстр поруч' && (ctx.p.offline || (!ctx.p.sensor && !ctx.demoScanner())))
    ? ''
    : ctx.p.zone
}
export function battery(ctx) {
  return ctx.p.battery ?? 92
}
export function signal(ctx) {
  const rows = []
  if (ctx.p.offline) rows.push('Датчик поза зв’язком · демо')
  if (!ctx.p.offline && battery(ctx) <= 10 && (ctx.p.sensor || ctx.demoScanner()))
    rows.push('Зарядіть датчик · ' + battery(ctx) + '%')
  if (ctx.p.wound) rows.push('Перев’язка · ' + left(ctx.p.wound))
  if (ctx.p.storm || ctx.p.active)
    rows.push(
      (ctx.p.active ? 'Викид ' : 'До викиду ') +
        left(ctx.p.active || ctx.p.storm) +
        (protectedZone(ctx) ? ' · захищено' : ctx.p.sensorRules ? ' · в укриття' : ' · на базу')
    )
  if (hazard(ctx)) rows.push(hazard(ctx))
  if (doseWarning(ctx.p)) rows.push(doseWarning(ctx.p))
  return rows.join(' · ')
}
function emissionWarning(ctx) {
  const when = (ctx.p.active ? 'Викид' : 'До викиду') + ' · ' + left(ctx.p.active || ctx.p.storm)
  const instruction = ctx.p.immune
    ? 'Анабіотик діє'
    : protectedZone(ctx)
      ? ctx.p.active && !ctx.p.fieldZone
        ? 'Залишайтеся в укритті'
        : 'Ви захищені'
      : ctx.p.sensorRules
        ? 'Прямуйте в укриття'
        : 'Прямуйте на базу'
  const extra = [
    ctx.p.active && ctx.p.emissionDose ? 'Від викиду +' + ctx.p.emissionDose + '%' : '',
    hazard(ctx),
    doseWarning(ctx.p)
  ]
    .filter(Boolean)
    .join(' · ')
  const dose =
    ctx.p.reserve > 0 && !ctx.p.immune && !ctx.p.dead
      ? b('pilot:inject', 'Вколоти анабіотик · ' + ctx.p.reserve, 'row')
      : ''
  return (
    b(
      'situation',
      '<strong>' + when + '</strong><span>' + instruction + ' ›</span>' + (extra ? tag(esc(extra)) : ''),
      'warn live'
    ) + dose
  )
}
export function alertsView(ctx) {
  if (!signal(ctx)) return ''
  if (
    ctx.page === 'Стан' &&
    (ctx.p.active || ctx.p.storm) &&
    !ctx.p.offline &&
    !ctx.p.wound &&
    battery(ctx) > 10
  ) {
    return emissionWarning(ctx)
  }
  const guidance =
    ctx.page === 'Стан' &&
    (ctx.p.zone === 'Радіація' || /^(rad|core)/.test(ctx.p.fieldZone)) &&
    !ctx.p.offline &&
    !ctx.p.wound &&
    !ctx.p.active &&
    !ctx.p.storm
  if (ctx.tactical && guidance && (ctx.p.fieldZone || signal(ctx) === 'Радіація')) {
    return b(
      'situation',
      icon('M12 3L2 21H22L12 3ZM12 9V14M12 17V18') +
        '<span>Радіація</span><span>' +
        radiationRate(ctx) +
        '</span><strong>Вийдіть із зони радіації</strong>' +
        (ctx.p.fieldHarm ? tag(doseWarning(ctx.p)) : ''),
      'warn live fieldRadiation'
    )
  }
  return b(
    'situation',
    signal(ctx) + (guidance ? '<strong>Вийдіть із зони радіації</strong>' : ' ›'),
    'warn live'
  )
}
export function envTools(ctx) {
  return (
    title('Середовище') +
    (ctx.p.dead ? '' : b('rules', ctx.p.sensorRules ? 'Датчик · 5 + 10 хв' : 'Полігон · 2 хв', 'row')) +
    grid(
      list(
        [
          ['half', '+30 с'],
          ['wound', 'Поранення'],
          ['heavy', 'Аномалія −50'],
          ['touch', 'Впритул'],
          ['monster', 'Монстр'],
          ['battery', battery(ctx) > 10 ? 'Заряд 10%' : 'Заряд 92%'],
          ['connect', ctx.p.offline ? 'З’єднати' : 'Роз’єднати']
        ].filter(([a]) => !ctx.p.dead || a === 'half'),
        ([a, t]) => b(a, t)
      )
    ) +
    title('Бази') +
    grid(list(ctx.teams, (t) => b('base:' + t, factions[t][1], ctx.p.base === t ? 'on' : '')))
  )
}
