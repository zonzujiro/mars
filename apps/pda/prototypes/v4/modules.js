// Secondary PDA screens. Actions use the same run, wallet and item rules as the field HUD.
Object.assign(symbols, {
  wallet: 'M3 7l15-4v4M3 7h18v14H3zM21 12h-7v5h7M17 14h1',
  swap: 'M3 7h17l-4-4M21 17H4l4 4',
  send: 'M2 10L22 2l-8 20-3-9zM11 13L22 2',
  badge: 'M7 14l-2 8 7-4 7 4-2-8M12 2a7 7 0 1 0 .1 0z',
  settings: 'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10M8 4h4v4H8zM14 10h4v4h-4zM7 16h4v4H7z',
  time: 'M12 2a10 10 0 1 0 .1 0M12 6v6l4 3',
  graph: 'M4 21v-7h3v7zM11 21V4h3v17zM18 21V9h3v12z',
  moon: 'M20 15A9 9 0 0 1 9 3a9.5 9.5 0 1 0 11 12Z',
  helmet: 'M3 15v-2a9 9 0 0 1 18 0v2H3M6 15v4l5 3h2l5-3v-4M10 4v5m4-5v5',
  drop: 'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2z',
  person: 'M12 3a4 4 0 1 0 .1 0M4 21v-2a8 6 0 0 1 16 0v2Z',
  lost: 'M4 4l16 16M7 17l10-10-5-5v20l5-5M6 7l3 3',
  check: 'M4 12l5 5L20 6',
  close: 'M5 5l14 14M19 5L5 19',
  play: 'M6 3l14 9-14 9z',
  pause: 'M7 4v16M17 4v16',
  star: 'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z'
})
const moneyText = (x) => x.toLocaleString('uk-UA') + ' ₴'
const badgeIcon = () => icon(factions[s.team][9])
const named = (a, sym, t) => control(a, t, glyph(sym) + '<span>' + t + '</span>', 'named')
const mini = (text) => '<span class="micro">' + text + '</span>'
const lineItem = (a, mark, title, tail = '›') =>
  btn(a, mark + '<span>' + title + '</span><b>' + tail + '</b>', 'itemLine')
const portrait = () =>
  '<div class="identity">' +
  badgeIcon() +
  '<div>' +
  mini(factions[s.team][0] + ' · ' + (s.leader ? 'Лідер' : 'Учасник')) +
  '<strong>' +
  esc(s.name) +
  '</strong></div></div>'
let subIndex = 0,
  shopIndex = 1,
  account = 'money'
function openPanel(name, i = 0) {
  subIndex = i
  sheet = name
  expanded = false
  $('#drawer').scrollTop = 0
}
function moduleAction(a, v) {
  if (a === 'cycle' && !s.name) {
    selected = teams[(teams.indexOf(selected) + teams.length + Number(v)) % teams.length]
    preview = null
    return true
  }
  if (!s.name || s.ended || !s.online || s.dead) return false
  const i = Number(v)
  switch (a) {
    case 'detail':
      openPanel(v)
      return true
    case 'account':
      account = account === 'cash' ? 'money' : 'cash'
      return true
    case 'shop':
      shopIndex = i || Math.min(4, s.suit + 1)
      openPanel('shop')
      return true
    case 'nextSuit':
      shopIndex = ((shopIndex - 1 + i + 4) % 4) + 1
      return true
    case 'award':
    case 'find':
    case 'receipt':
      if (a === 'find') s.sharing = null
      openPanel(a, i)
      return true
    case 'summaryEnd':
      openPanel('end')
      return true

    case 'share':
      s.sharing = s.sharing === i ? null : i
      $('#drawer').scrollTop = 0
      return true
  }
  return false
}
function launcher() {
  return (
    btn('go:Фракція', portrait() + '<span>›</span>', 'profileLink') +
    '<div class="launchGrid">' +
    list(
      [
        ['Гроші', 'wallet'],
        ['Спорядження', 'suit'],
        ['Радіо', 'sound'],
        ['Досягнення', 'badge'],
        ['Події', 'time'],
        ['Підсумок', 'graph']
      ],
      ([name, sym]) => named('go:' + name, sym, name)
    ) +
    '</div>' +
    lineItem('go:Налаштування', glyph('settings'), 'Налаштування') +
    lineItem('summaryEnd', glyph('close'), 'Завершити гру')
  )
}
function ledger() {
  return (s.ledger || []).map((t, i) => ({ ...t, i })).filter((t) => t[account] !== 0)
}
function wallet() {
  if (pending) return payment()
  const other = account === 'cash' ? 'money' : 'cash'
  const funds = { money: 'На рахунку', cash: 'Готівка' }
  const rows = ledger()
  return (
    btn(
      'account',
      art(faction) +
        '<span class="passHead">' +
        badgeIcon() +
        ' ' +
        factions[s.team][0] +
        '<span>07</span></span>' +
        '<span>' +
        funds[account] +
        '</span><strong>' +
        moneyText(s[account]) +
        '</strong><span class="other">' +
        funds[other] +
        '　' +
        moneyText(s[other]) +
        glyph('swap') +
        '</span>',
      'passCard ' + account
    ) +
    '<div class="quick">' +
    named('detail:exchange', 'swap', 'Обмін') +
    named('send', 'send', 'Ворону') +
    named('shop', 'trade', 'Крамниця') +
    '</div>' +
    '<h3>Рух коштів</h3>' +
    (rows.length
      ? list(rows, (t) =>
          lineItem(
            'receipt:' + t.i,
            glyph(t[account] > 0 ? 'wallet' : 'send'),
            esc(t.title),
            '<em class="' +
              (t[account] > 0 ? 'credit' : '') +
              '">' +
              (t[account] > 0 ? '+' : '') +
              moneyText(t[account]) +
              '</em>'
          )
        )
      : '<p class="quiet">Нові операції з’являться тут.</p>')
  )
}
function payment() {
  const { title, cost, detail, from } = pending
  return (
    '<div class="paper">' +
    glyph('wallet') +
    mini(from === 'cash' ? 'Готівка' : 'З рахунку') +
    '<h2>' +
    title +
    '</h2><strong>−' +
    moneyText(cost) +
    '</strong><p>' +
    detail +
    '</p>' +
    row('Доступно', moneyText(s[from])) +
    (s[from] < cost
      ? '<p>Недостатньо коштів</p>'
      : row('Після оплати', moneyText(s[from] - cost)) + btn('confirmPay', 'Підтвердити оплату', 'primary')) +
    btn('cancelPay', 'Скасувати', 'wide') +
    '</div>'
  )
}
// Capture actual balance changes, including awards and both legs of an exchange.
function dispatch(a, v) {
  const run = s,
    before = [s.money, s.cash],
    purchase = pending
  const message = act(a, v)
  if (run === s && (s.money !== before[0] || s.cash !== before[1])) {
    const title =
      a === 'confirmPay'
        ? purchase.title
        : a === 'gift'
          ? 'Від Ворона'
          : a === 'step'
            ? quests[v][0]
            : 'Операція'
    if (sheet === 'receipt') subIndex++
    ;(s.ledger ??= []).unshift({
      title,
      time: clock(s.time),
      money: s.money - before[0],
      cash: s.cash - before[1],
      balance: s.money,
      pocket: s.cash
    })
    if (a === 'confirmPay') {
      account = purchase.from
      feedback = 'Готово · ' + title
    }
  }
  return message
}
function receipt() {
  const t = s.ledger[subIndex]
  return (
    '<div class="paper">' +
    glyph('check') +
    mini('Квитанція · ' + t.time) +
    '<h2>' +
    esc(t.title) +
    '</h2>' +
    (t.cash ? row('Готівка', moneyText(t.cash)) : '') +
    (t.money ? row('Рахунок', moneyText(t.money)) : '') +
    row('Залишок на рахунку', moneyText(t.balance)) +
    row('Залишок готівки', moneyText(t.pocket)) +
    '</div>'
  )
}
function armor(n, helmet) {
  const fill = ['#424a4b', '#96744b', '#617568', '#698999', '#7b7976'][n]
  const side =
    '<path d="M87 54L48 68 28 112 18 176 40 185 56 148 69 114 63 182 79 194H109V73Z" fill="' +
    fill +
    '"/>' +
    '<path d="M49 69l20 16-8 27-28-10zM28 125l23 10-9 23-21-6zM63 167l47 4v18l-47-5z" fill="#293136"/>' +
    '<path d="M57 72l9-3 13 55-8 18zM70 143h15v28H70zM89 143h15v28H89z" fill="#4a5046"/>' +
    '<path d="M74 63l13-8 15 26-6 8-14-7zM20 173l21 8-4 12-21-9z" fill="#272f31"/>' +
    (n >= 2
      ? '<path d="M77 86h33v51H82l-9-16z" fill="#353f42"/><path d="M81 100h30m-30 8h30m-30 8h30m-29 8h29" stroke="#7c8980" stroke-width="3"/>'
      : '') +
    (n >= 3
      ? '<path d="M46 66l22 14-7 24-29-9z" fill="#9caba7"/><path d="M38 87l24 8" stroke="#e8b75e" stroke-width="5"/>'
      : '') +
    (n === 4
      ? '<path d="M72 62L40 73 19 141 11 178M15 146l27 9" stroke="#bec9cb" stroke-width="8" fill="none"/><circle cx="24" cy="129" r="8" fill="#b79555"/>'
      : '')
  return (
    '<svg class="armor" viewBox="0 0 220 208" role="img" aria-label="' +
    suits[n] +
    '"><g stroke="#101719" stroke-width="2" stroke-linejoin="round">' +
    side +
    '<g transform="translate(220 0) scale(-1 1)">' +
    side +
    '</g>' +
    '<path d="M87 55l23 32 23-32-8-23H95z" fill="#242e2d"/><path d="M110 84v106" stroke="#b3a998" stroke-dasharray="3 3"/>' +
    (helmet
      ? '<path d="M81 40Q78 3 110 4Q142 3 139 40l-9 21-20 12-20-12z" fill="#657978"/><path d="M86 27h48l-4 19-20-4-20 4z" fill="#e0b464"/><circle cx="110" cy="56" r="10" fill="#223235"/>'
      : '<path d="M90 28Q90 6 110 6T130 28L126 51 110 63 94 51Z" fill="none" stroke="#a2b6ac" stroke-dasharray="4 3"/>') +
    '</g></svg>'
  )
}
function gear() {
  const protection = s.suit * 10
  return (
    '<div class="gearview">' +
    art(faction) +
    armor(s.suit, s.helmet) +
    control('detail:helmet', 'Пси-шолом', glyph('helmet'), 'hot headSlot') +
    control('detail:vest', 'Захист костюма', glyph('suit'), 'hot torsoSlot') +
    '</div>' +
    '<div class="gearName"><h2>' +
    suits[s.suit] +
    '</h2>' +
    mini(s.helmet ? 'Пси-шолом встановлено' : 'Без пси-шолома') +
    '</div>' +
    '<div class="resist">' +
    list(
      ['Аномалії', 'Плями'],
      (t) =>
        '<div>' +
        mini(t) +
        '<strong>' +
        protection +
        '%</strong><i style="--pct:' +
        protection +
        '%"></i></div>'
    ) +
    '</div>' +
    (s.bio ? row('Анабіотик', 'Діє') : '') +
    (s.drink ? row('Горілка', clock(s.drink)) : '') +
    lineItem('shop', glyph('trade'), 'До торговця', moneyText(s.money))
  )
}
function shop() {
  const i = shopIndex
  return (
    '<div class="store">' +
    row('Торговець', moneyText(s.money)) +
    '<div class="carousel">' +
    control('nextSuit:-1', 'Попередній костюм', '‹') +
    armor(i, false) +
    control('nextSuit:1', 'Наступний костюм', '›') +
    '</div>' +
    '<h2>' +
    suits[i] +
    '</h2>' +
    mini('Захист　' + s.suit * 10 + '% → ' + i * 10 + '%　 ·　' + i + ' / 4') +
    btn(
      'buy:' + i,
      s.suit === i ? 'Споряджено' : 'Придбати · ' + moneyText(prices[i]),
      'primary',
      s.suit === i
    ) +
    (s.helmet ? row('Пси-шолом', 'Є') : lineItem('helmet', glyph('helmet'), 'Пси-шолом', '200 ₴')) +
    lineItem('portion', glyph('drop'), 'Порція горілки', '50 ₴') +
    '</div>'
  )
}
function awards() {
  return [
    ['Перший крок', 'pack', s.progress.some((p) => p >= 0), 'Взяти перше завдання'],
    ['Кур’єр', 'quest', done(0), 'Доставити посилку й отримати винагороду'],
    ['Дослідник', 'sound', done(1), 'Передати результати замірів'],
    ['Другий шанс', 'heart', s.kills > Number(s.dead), 'Відродитися на базі'],
    ['Споряджений', 'suit', s.suit, 'Отримати костюм'],
    ['Медик', 'drop', s.used.some((k) => items[k][1]), 'Використати аптечку']
  ]
}
function medal(a) {
  return '<span class="medallion ' + (a[2] ? 'earned' : '') + '">' + glyph(a[1]) + '</span>'
}
function achievements() {
  const all = awards()
  return (
    mini('Здобуто ' + all.filter((a) => a[2]).length + ' з ' + all.length) +
    '<div class="awards">' +
    list(all, (a, i) =>
      btn(
        'award:' + i,
        medal(a) + '<span>' + a[0] + '</span><small>' + (a[2] ? 'Здобуто' : 'Закрито') + '</small>'
      )
    ) +
    '</div>'
  )
}
function factionPass() {
  return (
    '<div class="passport">' +
    art(s.team) +
    portrait() +
    row('База', factions[s.team][1]) +
    row('Відродження', s.team === 'free' ? 'Будь-яка база' : factions[s.team][1]) +
    '</div>' +
    (preview ? '<p>Перегляд теми. Перепустка гравця незмінна.</p>' : '') +
    (s.leader
      ? lineItem(
          s.recruit ? 'detail:roster' : 'detail:invite',
          glyph('person'),
          'Ворон',
          s.recruit ? 'У складі' : 'Прийняти ›'
        )
      : '')
  )
}
function settingsPage() {
  const toggle = (a, label, sym, on) =>
    '<button class="itemLine" role="switch" aria-checked="' +
    !!on +
    '" data-a="' +
    a +
    '">' +
    glyph(sym) +
    '<span>' +
    label +
    '</span><i class="toggle"></i></button>'
  return (
    '<div class="sensor">' +
    glyph('sound') +
    '<div>' +
    mini('Датчик · симулятор') +
    '<strong>На зв’язку</strong></div><b>' +
    (s.battery ?? 92) +
    '%</b></div>' +
    toggle('night', 'Нічний режим', 'moon', s.night) +
    toggle('sound', 'Звук тривог', 'sound', s.sound) +
    lineItem('detail:guide', glyph('heart'), 'Польова довідка')
  )
}
function timeline() {
  return (
    '<ol class="timeline">' +
    list(s.log, ([t, msg]) => '<li><time>' + t + '</time><div>' + esc(msg) + '</div></li>') +
    '</ol>'
  )
}
function report() {
  const won = Array.from(quests.keys()).filter(done).length
  return (
    '<div class="report">' +
    mini(s.ended ? 'Гру завершено' : 'Час у секторі') +
    '<strong>' +
    clock(s.time) +
    '</strong>' +
    portrait() +
    '</div>' +
    '<div class="totals">' +
    list(
      [
        ['quest', won + '/' + quests.length, 'Завдання'],
        ['heart', s.kills, 'Загибелі'],
        ['wallet', moneyText(s.money), 'Рахунок'],
        ['swap', moneyText(s.cash), 'Готівка']
      ],
      ([sym, value, t]) => '<div>' + glyph(sym) + '<b>' + value + '</b>' + mini(t) + '</div>'
    ) +
    '</div>' +
    (s.ended
      ? btn('reset', 'Нова гра', 'primary') + historyView(runId)
      : lineItem('go:Досягнення', glyph('badge'), 'Досягнення'))
  )
}
function evidencePage() {
  const found = [0, 1].filter((i) => s.progress[i] > 0 || s.received?.includes(i))
  return found.length
    ? '<div class="gallery">' +
        list(found, (i) =>
          btn(
            'find:' + i,
            (i
              ? wave()
              : '<img alt="" src="' +
                (typeof boards === 'undefined' ? '../../public/post.png' : boards.post) +
                '">') +
              mini(s.progress[i] > 0 ? 'Знайдено на точці' : 'Копія без заліку') +
              '<strong>' +
              evidence[i] +
              '</strong>'
          )
        ) +
        '</div>'
    : '<div class="void">' +
        glyph('photo') +
        '<p>Відвідай першу точку або отримай код знахідки.</p>' +
        btn('go:Сканер', 'Сканер', 'primary') +
        '</div>'
}
function finding(i) {
  const k = 'FIELD' + (i + 1)
  return (
    '<h2>' +
    evidence[i] +
    '</h2>' +
    (s.sharing === i
      ? ''
      : i
        ? wave() + btn('play', 'Відтворити три сигнали', 'primary')
        : '<img class="post" alt="Знімок поста" src="' +
          (typeof boards === 'undefined' ? '../../public/post.png' : boards.post) +
          '">') +
    btn('share:' + i, s.sharing === i ? 'Сховати код' : 'Поділитися копією', 'wide') +
    (s.sharing === i
      ? '<div class="transfer"><svg viewBox="-4 -4 29 29"><path d="' +
        seals[k] +
        '"/></svg><strong>' +
        k +
        '</strong><p>Передається копія без заліку точки.</p></div>'
      : '')
  )
}
function wave() {
  return (
    '<div class="waves">' +
    Array.from(
      { length: 60 },
      (_, i) =>
        '<i style="height:' +
        (12 + Math.round(Math.abs(Math.sin(i * 4) * Math.cos(i * 0.15)) * 88)) +
        '%"></i>'
    ).join('') +
    '</div>'
  )
}
function radioPanel() {
  return (
    '<div class="broadcast">' +
    art(faction, 3) +
    mini('Сектор 07　 /　 Тестовий сигнал') +
    '<h2>Польова частота</h2>' +
    '<label class="track" style="--played:' +
    (audio.currentTime / 24) * 100 +
    '%">' +
    wave() +
    '<input type="range" min="0" max="24" step=".1" value="' +
    audio.currentTime +
    '" aria-label="Позиція запису"></label>' +
    row('<time class="elapsed">' + clock(Math.floor(audio.currentTime)).slice(3) + '</time>', '00:24') +
    '<div class="transport">' +
    btn('seek:-5', '−5 с') +
    control('listen', audio.paused ? 'Слухати' : 'Пауза', glyph(audio.paused ? 'play' : 'pause')) +
    btn('seek:5', '+5 с') +
    '</div></div>'
  )
}
function lost() {
  return (
    '<div class="void">' +
    glyph('lost') +
    '<h2>Немає зв’язку</h2><p>Датчик працює автономно. Показники недоступні.</p>' +
    btn('link', 'Відновити зв’язок', 'primary') +
    '</div>'
  )
}
function deathPage() {
  const title = respawn() ? 'Відродження' : base() ? 'Чужа база' : 'Ти загинув'
  return (
    '<div class="revive">' +
    glyph('heart') +
    '<div><h2>' +
    title +
    '</h2>' +
    mini(
      respawn()
        ? 'Залишайся на базі'
        : s.team === 'free'
          ? 'Будь-яка база · 30 с'
          : factions[s.team][1] + ' · 30 с'
    ) +
    '</div>' +
    (respawn() ? '<strong>' + clock(30 - s.elapsed).slice(3) + '</strong>' : '') +
    '</div>' +
    mapView()
  )
}
function moreSheet() {
  switch (sheet) {
    case 'shop':
      return shop()
    case 'award': {
      const a = awards()[subIndex]
      return (
        '<div class="awardBig">' +
        medal(a) +
        '<h2>' +
        a[0] +
        '</h2>' +
        mini(a[2] ? 'Здобуто' : 'Закрито') +
        '<p>' +
        a[3] +
        '</p></div>'
      )
    }
    case 'find':
      return finding(subIndex)
    case 'receipt':
      return receipt()
    case 'end':
      return (
        '<h2>Завершити гру?</h2><p>Після завершення залишаться результати й журнал подій.</p>' +
        btn('finish', 'Завершити гру', 'danger wide') +
        btn('dismiss', 'Продовжити', 'primary')
      )
    case 'invite':
      return '<h2>Ворон</h2>' + btn('recruit', 'Прийняти · ' + factions[s.team][0], 'primary')
    case 'roster':
      return portrait() + row('Учасник', 'Ворон')
    case 'exchange':
      return (
        '<h2>Обмін · 10%</h2>' +
        lineItem('exchange:cash', glyph('swap'), '500 ₴ готівкою', '450 ₴ на рахунок') +
        lineItem('exchange:money', glyph('swap'), '500 ₴ з рахунку', '450 ₴ готівкою')
      )
    case 'helmet':
      return (
        '<h2>Пси-шолом</h2><p>Захищає від пси-маяка.</p>' +
        (s.helmet ? mini('Споряджено') : btn('helmet', 'Придбати · 200 ₴', 'primary'))
      )
    case 'vest':
      return (
        '<h2>' +
        suits[s.suit] +
        '</h2>' +
        row('Плями й аномалії', s.suit * 10 + '%') +
        '<p>Не діє впритул або проти викиду.</p>' +
        btn('shop', 'Порівняти костюми', 'primary')
      )
    case 'guide':
      return preferences().slice(preferences().indexOf('<p>'))
    default:
      return ''
  }
}
