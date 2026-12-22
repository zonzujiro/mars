import { clueStep, docs } from './catalog.js'
// Legacy migrations never edit the storage object or replay awards.
export function migrateHistory(saved) {
  const { p, archive = [] } = structuredClone(saved)
  if (!p.noticeVersion) {
    const keep = new Set(
      p.log
        .filter(
          (e) =>
            e.k === 'award' ||
            (e.k === 'cash' && e.amount > 0 && !e.t.startsWith('Досягнення') && !e.t.startsWith('Обмін')) ||
            (e.hazard === 'Аномалія' && e.after > 0) ||
            ['Викид минув', 'Завдання виконано', 'Початок гри'].includes(e.t) ||
            (e.k === 'team' && e.detail?.includes('Виключення'))
        )
        .map((e) => e.id)
    )
    p.alerts = p.alerts.filter((id) => keep.has(id))
    p.noticeVersion = 1
  }
  for (const record of [p, ...archive]) {
    delete record.paper
    for (const e of record.log || []) {
      if (e.k === 'scan' && e.detail?.startsWith('Пломба · ')) e.detail = 'Додано до спорядження через QR'
      if (e.k !== 'cash' || !e.t.startsWith('Обмін · ')) continue
      e.detail = e.detail.split(' · готівка ')[0]
      delete e.paperBalance
      delete e.paperDelta
      delete e.digitalDelta
    }
  }
  if (!p.layoutVersion && p.widgets.join(',') === 'goal,money,map,docs,award')
    p.widgets = ['map', 'money', 'goal']
  if (p.layoutVersion !== 3 && p.widgets.join(',') === 'goal') p.widgets = ['map', 'money', 'goal']
  p.layoutVersion = 3
  p.started ??= true
  p.returnTime ??= 0
  p.healing ??= 0
  p.hazardTime ??= 0
  return { p, archive }
}

export function sampleDocuments() {
  return [
    { t: 'Сигнал із табору', detail: 'Фрагмент ефіру · сектор 07', clip: true, time: 43820 },
    {
      t: 'Польова записка',
      detail: 'Після дощу стежку затопило. Пішли в обхід уздовж берега. Біля переправи залишили ліхтар.',
      time: 43770
    },
    {
      t: 'Зелений прапор',
      img: 16,
      detail: 'На фото з північного в’їзду шлагбаум ще опущений. За ним видно відкритий ангар.',
      time: 43702
    },
    {
      t: 'Уривок із накладної',
      detail: 'Два ящики передали Лису. Рядок із прізвищем другого отримувача вирвано.',
      time: 43630
    },
    {
      t: 'Панорама промзони',
      img: 4,
      detail: 'За трубами видно просвіт між цехами. На полях підпис «Обхід зі сходу».',
      time: 43560
    },
    {
      t: 'Запис у блокноті',
      detail: 'Сова залишила запасну батарею під лавою. Забрати до сутінків.',
      time: 43475
    },
    {
      t: 'Маршрут патруля',
      detail: 'Від Маяка до мосту й назад уздовж річки. На другому колі перевірити сліди біля води.',
      time: 43350
    }
  ]
}

export function enrichExample(player, flow, uid, teamName, objective) {
  const p = { ...player, steps: { ...player.steps }, log: player.log.slice() }
  function log(k, t, detail, extra) {
    p.log.unshift({ k, t, detail, id: uid(), time: p.clock, team: p.team, ...extra })
  }
  function seedQuest() {
    // Only enrich the original example. Never replay scans, bonuses or notifications.
    if (
      flow ||
      p.exampleQuest ||
      p.closed ||
      p.ended ||
      Object.values(p.steps).some(Boolean) ||
      !p.log.some((e) => e.time === 43200 && e.detail === 'Реєстрація на Маяку') ||
      p.log.some(
        (e) => e.k === 'team' && e.detail !== 'Реєстрація на Маяку' && !e.detail?.endsWith(' · Демо')
      ) ||
      p.log.some((e) => e.k === 'doc' && (clueStep[e.code] != null || ['POST', 'LAB'].includes(e.code)))
    )
      return
    p.exampleQuest = p.team
    p.steps[p.team] = 2
    for (const [code, time, index] of [
      ['SHIFT', 43305],
      ['FREQ', 43401],
      ['POST', 43498, 1],
      ['KEY', 43602],
      ['LAB', 43703, 2],
      ['DESK', 43862]
    ]) {
      const [t, detail, img] = docs[code]
      log('doc', t, detail, {
        code,
        img,
        time,
        original: true,
        via: 'Полігон',
        advanced: !!index,
        sample: true,
        unread: false
      })
      if (index) log('goal', objective(index), teamName, { sample: true, time })
    }
    p.log.sort((a, b) => b.time - a.time)
  }
  function demoPayments() {
    const start = p.log.find((e) => e.time === 43200 && e.k === 'team' && e.detail === 'Реєстрація на Маяку')
    if (!start || p.log.some((e) => e.k === 'cash' && e.time <= 43720)) return
    let balance = 0
    const rows = [
      [25, 700, 'Стартові кошти', 'Майстер гри'],
      [104, -150, 'Аптечка', 'Торговець · Лис'],
      [165, 300, 'Супровід каравану', 'Від · Ворон'],
      [233, -100, 'Антирад', 'Торговець · Лис'],
      [308, -200, 'Відомості про переправу', 'Кому · Крук'],
      [414, 350, 'Розвідка маршруту', 'Від · Сова'],
      [490, -150, 'Ремонт спорядження', 'Кому · Майстер']
    ].map(([dt, amount, t, detail]) => ({
      id: uid(),
      team: start.team,
      time: start.time + dt,
      k: 'cash',
      amount,
      balance: (balance += amount),
      t,
      detail,
      sample: true
    }))
    p.log.push(...rows)
    p.log.sort((a, b) => b.time - a.time)
  }
  function demoEntries() {
    const camp = p.log.find((e) => e.code === 'CAMP' && e.time === 43890)
    if (!camp || !p.log.some((e) => e.detail === 'Реєстрація на Маяку')) return
    const missing = sampleDocuments().filter(
      (row) => !p.log.some((e) => e.sample && e.k === 'doc' && e.time === row.time)
    )
    if (!missing.length) return
    p.log.push(
      ...missing.map((e) => ({ ...e, k: 'doc', team: camp.team, id: uid(), via: 'Демо', sample: true }))
    )
    p.log.sort((a, b) => b.time - a.time)
  }
  demoEntries()
  demoPayments()
  seedQuest()
  return p
}
