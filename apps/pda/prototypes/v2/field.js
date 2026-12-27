let section = 'Завдання',
  pending = null,
  feedback = '',
  audioCtx,
  lastWarning = '',
  draft = ''
function remedy(codes) {
  const k = codes.find((k) => !noEffect(k))
  return k ? btn('treat:' + k, 'Перевірити · ' + items[k][0], 'wide') : ''
}
const voice = {
  ghost: ['Перевірити пост. Доповісти про доставку.', 'Провести розвідку. Передати заміри.'],
  chem: ['Зареєструвати вантаж і доставити зразок.', 'Зняти показники в трьох контрольних точках.'],
  free: ['Забери посилку й залиш її в схованці.', 'Занотуй фон на маршруті для наступної групи.'],
  bandit: ['Забери пакунок. За доставку платять.', 'Перевір, де фонить. Хіміки заплатять за цифри.']
}
const zoneName = () =>
  [
    'Без зовнішньої загрози',
    'Аномалія',
    'Аномалія',
    'Впритул',
    'Радіаційна пляма',
    'Радіаційна пляма',
    'Радіаційна пляма'
  ][s.zone] || zones[s.zone]
const rate = (n) => Number(n.toFixed(1)).toLocaleString('uk')
function compactVitals() {
  const heart = icon('M12 21L3 12C-2 5 7 0 12 6C17 0 26 5 21 12Z')
  const dose =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="2"/><path d="M1 12A11 11 0 0 1 6.5 2.47L10 8.54A4 4 0 0 0 8 12ZM17.5 2.47A11 11 0 0 1 23 12H16A4 4 0 0 0 14 8.54ZM17.5 21.53A11 11 0 0 1 6.5 21.53L10 15.46A4 4 0 0 0 14 15.46Z"/></svg>'
  const stat = (glyph, label, n) =>
    '<b title="' +
    label +
    '">' +
    glyph +
    '<span class="sr">' +
    label +
    ' </span>' +
    reading(label, n) +
    '</b>'
  return stat(heart, 'Здоров’я', s.hp) + stat(dose, 'Доза', s.rad) + btn('die', 'Мене вбили', 'hit')
}
function vitals() {
  return (
    '<div class="gauges"><div>' +
    meter('Здоров’я', s.hp) +
    '</div><div>' +
    meter('Доза', s.rad) +
    '</div></div>' +
    btn('die', 'Мене вбили', 'hit')
  )
}
function warning() {
  const r = rates(),
    lines = []
  if (s.storm)
    lines.push(
      (s.storm > 600 ? 'До викиду ' : 'Викид ') +
        clock(s.storm > 600 ? s.storm - 600 : s.storm).slice(3) +
        (sheltered() ? ' · Ви захищені' : ' · в укриття!')
    )
  if (r.damage)
    lines.push(
      [r.anomaly && 'Аномалія', r.psi && 'Пси', r.poison && 'Опромінення'].filter(Boolean).join(' + ') +
        ' −' +
        rate(r.damage) +
        ' ОЗ/хв'
    )
  if (r.radiation) lines.push('Пляма +' + rate(r.radiation) + '%/хв')
  if (r.emission) lines.push('Викид +50%/хв')
  if (s.zone === 13) lines.push('Монстр поруч')
  if (s.hp < 25) lines.push('Критичний стан')
  return lines.join(' • ')
}
function signal() {
  if (!s.sound || !audioCtx) return
  const osc = audioCtx.createOscillator(),
    gain = audioCtx.createGain()
  osc.frequency.value = 680
  gain.gain.value = 0.045
  osc.connect(gain)
  gain.connect(audioCtx.destination)
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35)
  osc.start()
  osc.stop(audioCtx.currentTime + 0.36)
}
function recovery() {
  const target = s.team === 'free' ? 'будь-яка база' : factions[s.team][1]
  return (
    '<h1>Ти загинув</h1><div class="recovery">' +
    (respawn()
      ? 'Відродження · ' + clock(30 - s.elapsed).slice(3)
      : (base() ? 'Чужа база · ' : '') + 'Відродження · ' + target) +
    '</div>' +
    '<p>' +
    zones[s.zone] +
    ' · ' +
    (respawn() ? 'Не виходь до кінця відліку.' : 'Залишайся на потрібній базі 30 с без перерви.') +
    '</p>' +
    mapView()
  )
}
function journal() {
  const names = ['Завдання', 'Знахідки', 'Нотатки', 'Події']
  return (
    grid(list(names, (t) => btn('section:' + t, t, section === t ? 'on' : ''))) +
    (section === 'Завдання'
      ? '<h3>' + factions[faction][3] + '</h3>' + quest(0) + quest(1)
      : section === 'Події'
        ? events()
        : section === 'Нотатки'
          ? '<label>Польовий запис<input id="note" maxlength="180" value="' +
            esc(draft) +
            '"></label>' +
            btn('note', 'Зберегти запис', 'wide') +
            list(s.notes, (n) => card(esc(n)))
          : archive())
  )
}
const evidence = ['Пост · знімок', 'Міст · радіосигнал']
function archive() {
  const available = [0, 1].filter((i) => s.progress[i] > 0 || s.received?.includes(i))
  return available.length
    ? list(available, (i) =>
        card(
          '<small>' +
            (s.progress[i] > 0 ? 'Знайдено на точці' : 'Копія · без заліку точки') +
            '</small><h3>' +
            evidence[i] +
            '</h3>' +
            (i
              ? '<p>Демо · три короткі сигнали з мосту.</p>' + btn('play', 'Відтворити сигнал', 'wide')
              : '<img class="post" alt="Тестовий знімок поста" src="' +
                (typeof boards === 'undefined' ? '../../public/post.png' : boards.post) +
                '">') +
            btn('share:' + i, 'Показати код матеріалу', 'wide') +
            (s.sharing === i
              ? '<p>Демо-код <b>FIELD' +
                (i + 1) +
                '</b> · введіть у сканері іншої демогри. Передається лише копія.</p>'
              : '')
        )
      )
    : '<p>Відвідай першу точку завдання або введи код матеріалу від іншого гравця.</p>'
}
function equipment() {
  return (
    card(
      row(suits[s.suit], s.suit * 10 + ' %') +
        '<p>Захист від аномалій і плям. Не захищає від викиду чи прямого контакту з аномалією.</p>' +
        row('Пси-шолом', s.helmet ? 'Є' : 'Немає') +
        row('Анабіотик', s.bio ? 'Діє' : 'Немає') +
        row('Горілка', s.drink ? clock(s.drink) : 'Немає')
    ) + btn('go:Гроші', 'До торговця', 'wide')
  )
}
function preferences() {
  return (
    btn('night', s.night ? 'Денний режим' : 'Нічний режим', 'wide') +
    btn('sound', s.sound ? 'Вимкнути звук' : 'Увімкнути звук тривог', 'wide') +
    '<p>Датчик · симуляція. За 50% дози втрачаєш 5 здоров’я за хвилину. 100% дози або 0 здоров’я означають загибель.</p><p>База лікує 5 здоров’я за 3 хв. Бази та укриття захищають від викиду. Відлік іде у відкритій вкладці після запуску симулятора.</p>'
  )
}
function transaction(a, v) {
  const from = a === 'exchange' ? v : 'money'
  const [title, cost, detail] = {
    buy: [
      suits[v],
      prices[v],
      'Заміна без повернення коштів · ' +
        suits[s.suit] +
        ' → ' +
        suits[v] +
        '. Захист від плям та аномалій ' +
        s.suit * 10 +
        '% → ' +
        v * 10 +
        '%.'
    ],
    send: ['Переказ · Ворон', 100, 'Демо · отримувач Ворон отримає 100 ₴.'],
    exchange: [
      'Обмін',
      500,
      'Комісія 50 ₴. Отримаєте 450 ₴ ' + (v === 'cash' ? 'на рахунок' : 'готівкою') + '.'
    ],
    helmet: ['Пси-шолом', 200, 'Захист від пси-маяка.'],
    portion: ['Горілка', 50, 'Одразу випити · −5 дози щохвилини 10 хв. Замінює попередню дію.']
  }[a]
  return { a, v, title, cost, detail, from }
}
function reviewPayment() {
  const { title, cost, detail, from } = pending
  return card(
    '<h3>' +
      title +
      '</h3><p>' +
      detail +
      '</p>' +
      row(from === 'cash' ? 'Готівка' : 'Рахунок', s[from] + ' ₴') +
      row('Списання', '−' + cost + ' ₴') +
      (s[from] < cost
        ? '<p>Недостатньо коштів</p>'
        : row('Залишок', s[from] - cost + ' ₴') +
          btn('confirmPay', 'Підтвердити · ' + cost + ' ₴', 'primary')) +
      btn('cancelPay', 'Скасувати', 'wide')
  )
}
