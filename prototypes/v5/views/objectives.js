import { goal } from '../simulation/quests.js'
export { goal }
import { b, esc, picture, step, sym, tag, teamName, title } from './controls.js'
import { clueStep } from '../simulation/catalog.js'
import { journal } from './history.js'
import { factions, icon, symbols } from '../visuals.js'

export const eventBy = (ctx, id) => ctx.p.log.find((e) => e.id === id)
export function missionCard(ctx, home = false) {
  if (home && ctx.pilot && !ctx.pilot.simulating)
    return b(
      'pilot:quest',
      '<span class="faceTitle">' +
        esc(ctx.pilot.code) +
        ' · Завдання</span><strong>' +
        esc(ctx.pilot.objective) +
        '</strong>',
      'fieldOrder'
    )
  const n = step(ctx),
    done = n === 3
  const strip =
    '<span class="progress steps" aria-hidden="true">' +
    '<i></i>'.repeat(n) +
    (done ? '' : '<i class="current"></i>') +
    '</span>'
  const meta = tag(
    (home ? 'Завдання · ' : '') + teamName(ctx, ctx.p.team) + ' · ' + (done ? 'Виконано' : 'Крок ' + (n + 1))
  )
  const art = picture(ctx, [3, 1, 2, 0][n] ?? 0)
  return home
    ? b(
        'go:Завдання фракції',
        '<span class="faceTitle">' +
          icon(symbols.quest) +
          ' Завдання · ' +
          (done ? 'Виконано' : 'Крок ' + (n + 1)) +
          '</span><strong>' +
          esc(goal(ctx)) +
          '</strong>' +
          strip,
        'fieldOrder phase' + n
      )
    : '<div class="mission">' + art + meta + title(goal(ctx)) + strip + '</div>'
}
export function mission(ctx) {
  const n = step(ctx)
  const lead = missionCard(ctx)
  const actionRow = n === 2 ? b('report', sym(2) + 'QR звіту', 'link reportLink') : ''
  const found = ctx.p.log.filter((e) => e.team === ctx.p.team && e.k === 'doc')
  const clues = (i) =>
    found.filter((e, j) => clueStep[e.code] === i && found.findIndex((x) => x.code === e.code) === j)
  const instruction = [
    factions[ctx.p.team][7] + ' Відскануйте QR біля рації.',
    'У лабораторії відскануйте QR на оригіналі протоколу.',
    'Поверніться до штабу й передайте протокол № 17 керівнику фракції.'
  ][n]
  const now = clues(n)
  const current =
    n === 3
      ? ''
      : '<div class="questNode activeStep"><p>' +
        esc(instruction) +
        '</p>' +
        actionRow +
        (now.length
          ? title('Знахідки цього кроку') + journal(ctx, now)
          : tag('На цьому кроці ще немає знахідок.')) +
        '</div>'
  const path = Array.from({ length: n }, (_, i) => {
    const code = ['POST', 'LAB'][i]
    const proof =
      code &&
      (found.find((e) => e.code === code && e.advanced) ||
        found.find(
          (e) =>
            e.code === code &&
            (i === 0 || e.original) &&
            ctx.p.log.some(
              (g) => g.k === 'goal' && g.team === ctx.p.team && g.time === e.time && g.t === goal(ctx, i + 1)
            )
        ))
    const evidence = clues(i)
    const result = i === 2 ? '<p>Керівник прийняв звіт.</p>' : proof ? journal(ctx, [proof]) : ''
    const hints = evidence.length
      ? '<details><summary>Підказки · ' +
        evidence.length +
        '</summary>' +
        journal(ctx, evidence) +
        '</details>'
      : ''
    return (
      '<li class="questNode complete">' +
      tag('Крок ' + (i + 1)) +
      '<strong>' +
      esc(goal(ctx, i)) +
      '</strong>' +
      result +
      hints +
      '</li>'
    )
  }).join('')
  return (
    lead +
    '<div class="recent">' +
    current +
    (path ? title('Виконані кроки') + '<ol class="questPath">' + path + '</ol>' : '') +
    b('findings', 'Відкрити журнал ›', 'link') +
    '</div>'
  )
}
