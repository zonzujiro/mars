function sample() {
  const run = fresh()
  return {
    ...run,
    name: 'Сокіл',
    team: 'ghost',
    hp: 84,
    rad: 16,
    money: 1250,
    suit: 2,
    progress: [1, 0],
    log: [
      ['00:00:00', 'Посилка · доставити до схованки'],
      ['00:00:00', 'Знімок поста знайдено'],
      ['00:00:00', 'Заміри фону · міст']
    ]
  }
}
const $ = (q) => document.querySelector(q),
  key = 'mars-pda-v4-lab-1'
let s = fresh(),
  page = 'Стан',
  panel = 'Зони',
  selected = 'ghost',
  code = '',
  filter = 'Усі',
  timer,
  notice
if (volumeDemo) {
  s = volumeSample()
  page = playground ? 'Стан' : 'Журнал'
} else
  try {
    s = JSON.parse(localStorage.getItem(key)) || sample()
  } catch {
    s = sample()
  }
const esc = (x) =>
  String(x).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const btn = (a, label, cls = '', disabled = false) =>
  '<button data-a="' + a + '" class="' + cls + '" ' + (disabled ? 'disabled' : '') + '>' + label + '</button>'
const row = (a, b) => '<div class="line"><span>' + a + '</span><strong>' + b + '</strong></div>'
const list = (arr, fn) => arr.map(fn).join('')
const card = (x) => '<section class="card">' + x + '</section>'
const grid = (x) => '<div class="grid">' + x + '</div>'
const paths = [
  'M2 12h5l3-8 4 16 3-8h5',
  'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15',
  'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M3 12h18',
  'M5 3h15v18H5zM9 3v18M12 8h5M12 12h5',
  'M4 6h16M4 12h16M4 18h16'
]
const icon = (d) =>
  '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="' +
  d +
  '"/></svg>'
const tabs = ['Стан', 'Мапа', 'Сканер', 'Журнал', 'Ще']
const artUrls = {}
function art(t, panel = 0) {
  if (t !== 'neutral' && tooling[t]) {
    if (!artUrls[t]) {
      artUrls[t] =
        typeof illustrations === 'undefined'
          ? '../v3/illustrations/' + t + '.png'
          : URL.createObjectURL(
              new Blob([Uint8Array.from(atob(illustrations[t]), (c) => c.charCodeAt(0))], {
                type: 'image/png'
              })
            )
    }
    const origin = [18 + 768 * (panel % 2), 16 + 512 * Math.floor(panel / 2)]
    return (
      '<svg aria-hidden="true" class="art print" viewBox="' +
      origin.join(' ') +
      ' 732 480" preserveAspectRatio="xMidYMid slice"><image href="' +
      artUrls[t] +
      '" width="1536" height="1024"/></svg>'
    )
  }
  const [x, y, w, h] = tooling[t].art
  return (
    '<svg class="art" viewBox="' +
    [x, y, w, h].join(' ') +
    '" preserveAspectRatio="xMidYMid slice"><image href="../boards/' +
    t +
    '.png" width="1536" height="1024"/></svg>'
  )
}
function start() {
  return (
    '<div class="welcome"><div class="passPreview">' +
    art(selected) +
    '<div>' +
    icon(factions[selected][9]) +
    '<strong>' +
    factions[selected][0] +
    '</strong></div></div>' +
    '<div class="pickRow">' +
    control('cycle:-1', 'Попередня фракція', '‹') +
    list(teams, (t) =>
      control('pick:' + t, factions[t][0], icon(factions[t][9]), t === selected ? 'picked' : '')
    ) +
    control('cycle:1', 'Наступна фракція', '›') +
    '</div>' +
    '<label>Позивний<input id="call" maxlength="20" placeholder="Наприклад, Сокіл" autocomplete="off"></label>' +
    btn('start', 'Увійти до сектора →', 'primary') +
    mini('Демогра · вигадані дані зберігаються в браузері.') +
    '</div>'
  )
}
function reading(name, n) {
  return (name === 'Здоров’я' ? Math.max(1, Math.round(n)) : Math.min(99, Math.round(n))) + '%'
}
function meter(name, n) {
  return row(name, reading(name, n))
}
function quest(i) {
  const q = quests[i],
    p = s.progress[i]
  return card(
    '<small>' +
      q[1] +
      '　 /　 ' +
      q[2] +
      ' ₴</small><h3>' +
      q[0] +
      '</h3>' +
      materialSection(i) +
      '<p>' +
      (voice[faction][i] ?? q.slice(3).join(' → ')) +
      '</p>' +
      (p < 0 ? art(faction, questArt(i)) : '') +
      (done(i)
        ? '✓ Виконано'
        : p < 0
          ? btn('step:' + i, 'Взяти завдання', 'wide')
          : row('Етап ' + (p + 1) + '/' + (q.length - 3), q[p + 3]) +
            (s.track === i ? '<p>Відстежується</p>' : btn('track:' + i, 'Відстежувати')) +
            (p === q.length - 4
              ? '<p>Здачу підтверджує ' +
                q[1] +
                ' · симулятор → Події</p>' +
                btn('route:' + i, 'До точки здачі', 'wide')
              : btn('route:' + i, 'На мапі →', 'wide')))
  )
}
function scanner() {
  if (code) {
    const heal = Math.min(items[code][1], 100 - s.hp)
    const effect =
      {
        RAD: 'Доза → 0%',
        BIO: 'Захист до кінця викиду',
        BAR: '−5 дози/хв на 10 хв · замінює попередній ефект'
      }[code] ||
      'Здоров’я → ' +
        Math.round(s.hp + heal) +
        '%' +
        (code === 'SCI' ? ' · доза → 0%' : '') +
        (heal < items[code][1] ? ' · надлишок ' + rate(items[code][1] - heal) : '')
    return (
      '<div class="paper">' +
      glyph(items[code][1] ? 'heart' : 'drop') +
      card(
        '<small>ДЕМО · ' +
          code +
          '</small><h3>' +
          items[code][0] +
          '</h3><p>' +
          effect +
          '</p>' +
          (noEffect(code) ? '<p>' + noEffect(code) + '</p>' : btn('apply', 'Застосувати', 'primary')) +
          btn('cancelScan', 'До сканера', 'wide')
      ) +
      '</div>'
    )
  }
  return viewfinder()
}
function screen() {
  if (!s.name) return start()
  if (s.ended) return report()
  if (!s.online) return lost()
  if (s.dead) return deathPage()
  const pages = {
    Стан: dashboard,
    Радіо: player,
    Мапа: mapView,
    Сканер: scanner,
    Гроші: wallet,
    Досягнення: achievements,
    Події: () => historyView(runId),
    Журнал: logbook,
    Спорядження: gear,
    Налаштування: settingsPage,
    Ще: launcher,
    Фракція: factionPass,
    Підсумок: report
  }
  const secondary = !['Стан', 'Мапа', 'Сканер', 'Журнал', 'Ще'].includes(page)
  const title = secondary
    ? '<div class="subhead">' +
      control('go:Ще', 'До модулів', '‹') +
      '<h2>' +
      (page === 'Гроші' ? 'Гаманець' : page) +
      '</h2></div>'
    : ''
  return (
    title + (feedback ? '<div class="receipt" role="status">' + esc(feedback) + '</div>' : '') + pages[page]()
  )
}
