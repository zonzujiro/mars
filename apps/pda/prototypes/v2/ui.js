const $ = (q) => document.querySelector(q),
  key = 'mars-pda-v2-demo-1'
let s = fresh(),
  page = 'Стан',
  panel = 'Зони',
  selected = 'ghost',
  code = '',
  filter = 'Усі',
  timer,
  notice
try {
  s = JSON.parse(localStorage.getItem(key)) || s
} catch {}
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
function art(t) {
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
    art(faction) +
    '<small>СЕКТОР 07　 /　 ТЕСТОВА ГРА</small><h1>Вхід у сектор</h1><label>Позивний<input id="call" maxlength="20" placeholder="Наприклад, Сокіл" autocomplete="off"></label><p>Перепустка фракції · демо</p>' +
    grid(
      list(teams, (t) => btn('pick:' + t, icon(factions[t][9]) + factions[t][0], selected === t ? 'on' : ''))
    ) +
    btn('start', 'Розпочати гру　 →', 'primary') +
    '<p>Вигадані дані зберігаються в цьому браузері.</p>'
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
      '</h3><p>' +
      voice[faction][i] +
      '</p>' +
      (p < 0 ? art(faction) : '') +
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
function status() {
  const i = s.track,
    q = quests[i],
    p = s.progress[i]
  const urgent = s.storm && !sheltered()
  const recovery = base() && s.hp < 100 ? 'Відновлення +5 здоров’я кожні 3 хв.' : ''
  const treatment =
    (s.rad > 0 ? remedy(['RAD', 'SCI']) : '') +
    (s.hp < 100 ? remedy(s.rad > 0 ? ['MED', 'ARMY'] : ['MED', 'ARMY', 'SCI']) : '')
  const objective =
    p >= 0 && !done(i)
      ? '<section><div class="caption">' +
        q[0] +
        ' · Етап ' +
        (p + 1) +
        ' з ' +
        (q.length - 3) +
        '</div>' +
        '<h2>' +
        q[p + 3] +
        '</h2>' +
        btn('route:' + i, 'Показати на мапі →', 'route') +
        '</section>'
      : btn('go:Журнал', done(0) && done(1) ? 'Виконані завдання →' : 'Обрати завдання →', 'route')
  return (
    '<div class="overview">' +
    (urgent ? btn('shelter', 'Знайти укриття', 'primary') + remedy(['BIO']) : '') +
    '<section><div class="caption">Зараз</div><h2>' +
    zoneName() +
    '</h2>' +
    (recovery ? '<p>' + recovery + '</p>' : '') +
    treatment +
    '</section>' +
    objective +
    (s.suit || s.helmet
      ? btn(
          'go:Спорядження',
          (s.suit ? suits[s.suit] + ' · ' + s.suit * 10 + '%' : 'Пси-шолом') + ' ›',
          'kit'
        )
      : '') +
    '</div>'
  )
}
function mapView() {
  const points = [
    ['Бази', 17, 22, 'Адмінка'],
    ['Бази', 75, 18, 'Цитадель'],
    ['Бази', 20, 78, 'Околиці'],
    ['Бази', 76, 81, 'Маяк'],
    ['Укриття', 50, 49, 'Бункер'],
    ['Торговці', 65, 68, 'Торговець']
  ]
  if (s.progress[0] >= 0 && !done(0)) {
    if (s.progress[0] === 2) {
      if (filter === 'Завдання') points.push(['Завдання', 65, 68, 'Торговець'])
    } else
      points.push([
        'Завдання',
        ...[
          [32, 38, 'Пост'],
          [33, 61, 'Схованка']
        ][s.progress[0]]
      ])
  }
  if (s.progress[1] >= 0 && !done(1))
    points.push([
      'Завдання',
      ...[
        [67, 34, 'Міст'],
        [43, 18, 'Кар’єр'],
        [48, 84, 'Вежа'],
        [83, 49, 'Хіміки']
      ][s.progress[1]]
    ])
  const visible = points.filter((p, i) =>
    s.dead
      ? i < 4 && (s.team === 'free' || teams[i] === s.team)
      : filter === 'Усі' || p[0] === filter || (filter === 'Укриття' && p[0] === 'Бази')
  )
  const tools = s.dead
    ? ''
    : '<div class="filters">' +
      list(['Усі', 'Бази', 'Укриття', 'Торговці', 'Завдання'], (t) =>
        btn('filter:' + t, t, t === filter ? 'on' : '')
      ) +
      '</div>'
  return (
    (s.dead ? '' : '<small>' + filter + ' · без GPS</small>') +
    '<div class="map"><svg viewBox="0 0 300 300"><path d="M-3 97Q80 158 126 91T310 123M60 0L120 90 70 230 190 200 305 298M220 0L190 200 148 310" fill="none" stroke="currentColor" stroke-dasharray="5 3" opacity=".5"/></svg>' +
    list(visible, (p) => '<b style="left:' + p[1] + '%;top:' + p[2] + '%">' + p[3] + '</b>') +
    '</div>' +
    (visible.length ? '' : '<p>Немає активних точок</p>') +
    tools +
    (!s.dead && filter === 'Укриття' ? '<p>Від викиду захищають бункер та всі бази.</p>' : '')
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
    return card(
      '<small>ДЕМО · ' +
        code +
        '</small><h3>' +
        items[code][0] +
        '</h3><p>' +
        effect +
        '</p>' +
        (noEffect(code) ? '<p>' + noEffect(code) + '</p>' : btn('apply', 'Застосувати', 'primary')) +
        btn('cancelScan', 'До сканера', 'wide')
    )
  }
  return (
    '<p>Демо · пломба або код знахідки</p>' +
    grid(
      list(Object.keys(items), (k) =>
        btn('scan:' + k, items[k][0] + '<small>' + k + (s.used.includes(k) ? ' ✓' : '') + '</small>')
      )
    ) +
    '<input id="code" placeholder="Код" aria-label="Код пломби або матеріалу">' +
    btn('check', 'Перевірити', 'wide')
  )
}
function wallet() {
  if (pending) return reviewPayment()
  return (
    card(row('На рахунку', s.money + ' ₴') + row('Готівка', s.cash + ' ₴')) +
    '<p>Обмін у торговця · комісія 10 %</p>' +
    grid(btn('exchange:cash', '500 ₴ → рахунок') + btn('exchange:money', '500 ₴ → готівка')) +
    btn('send', 'Переказати Ворону 100 ₴', 'wide') +
    '<h3>Торговець · з рахунку</h3>' +
    list(suits, (v, i) => (i ? btn('buy:' + i, row(v, prices[i] + ' ₴'), 'wide', s.suit === i) : '')) +
    btn('helmet', 'Пси-шолом · 200 ₴', 'wide', s.helmet) +
    btn('portion', 'Порція горілки · 50 ₴', 'wide')
  )
}
function achievements() {
  return list(
    [
      ['Перший крок', s.progress.some((p) => p >= 0)],
      ['Кур’єр', done(0)],
      ['Дослідник', done(1)],
      ['Другий шанс', s.kills > Number(s.dead)],
      ['Споряджений', s.suit],
      ['Медик', s.used.some((k) => items[k][1])]
    ],
    (a) => card((a[1] ? '✓ ' : '– ') + a[0])
  )
}
function screen() {
  if (!s.name) return start()
  if (s.ended) return '<h1>Гру завершено</h1>' + summary() + events() + btn('reset', 'Нова гра', 'primary')
  if (!s.online)
    return (
      '<h1>Немає зв’язку</h1><p>Дані недоступні. Датчик продовжує роботу.</p>' +
      btn('link', 'Підключитися', 'primary')
    )
  if (s.dead) return recovery()
  const pages = {
    Стан: status,
    Мапа: mapView,
    Сканер: scanner,
    Гроші: wallet,
    Досягнення: achievements,
    Події: events,
    Журнал: journal,
    Спорядження: equipment,
    Налаштування: preferences,
    Ще: () =>
      list(['Гроші', 'Спорядження', 'Досягнення', 'Події', 'Фракція', 'Налаштування', 'Підсумок'], (t) =>
        btn('go:' + t, row(t, t === 'Гроші' ? s.money + ' ₴' : '›'), 'wide')
      ) + btn('finish', 'Завершити гру', 'danger wide'),
    Фракція: () =>
      card(row(factions[s.team][0], s.leader ? 'Лідер' : 'Учасник') + row('База', factions[s.team][1])) +
      (s.leader ? btn('recruit', s.recruit ? 'Ворон у складі' : 'Прийняти Ворона', 'wide', s.recruit) : ''),
    Підсумок: summary
  }
  const title = page === 'Журнал' ? factions[faction][4] : page
  return (
    (page === 'Стан' || page === 'Мапа' ? '' : '<h1>' + title + '</h1>') +
    (feedback ? '<div class="receipt" role="status">' + esc(feedback) + '</div>' : '') +
    pages[page]()
  )
}
function events() {
  return list(s.log, (a) => card('<small>' + a[0] + '</small>' + esc(a[1])))
}
function summary() {
  return card(
    row('Час', clock(s.time)) +
      row('Загибелі', s.kills) +
      row('Виконано', [0, 1].filter(done).length + ' / 2') +
      row('Рахунок', s.money + ' ₴') +
      row('Готівка', s.cash + ' ₴')
  )
}
