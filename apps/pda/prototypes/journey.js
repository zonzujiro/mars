// Standalone player rehearsal. Only synthetic event state is stored locally.
const runKey = 'mars.play.1'
let persistent = true
function rememberRun() {
  try {
    if (!s.joined) {
      localStorage.removeItem(runKey)
      return
    }
    const {
      call,
      team,
      loaded,
      scanned,
      shared,
      finished,
      online,
      saved,
      bio,
      requested,
      approved,
      returned
    } = s
    localStorage.setItem(
      runKey,
      JSON.stringify({
        call,
        team,
        loaded,
        scanned,
        shared,
        finished,
        online,
        saved,
        bio,
        requested,
        approved,
        returned,
        opened: [...s.opened].map((f) => s.files.indexOf(f)),
        completed: [...(s.completed || [])]
      })
    )
  } catch {
    persistent = false
  }
}
function restoreRun() {
  try {
    const r = JSON.parse(localStorage.getItem(runKey))
    if (!r || !Number.isInteger(r.team) || !teams[r.team] || typeof r.call !== 'string' || !r.call.trim())
      return
    s.issued = s.team = r.team
    s.call = r.call.slice(0, 32)
    joinGame()
    for (const k of [
      'loaded',
      'scanned',
      'shared',
      'finished',
      'online',
      'saved',
      'requested',
      'approved',
      'returned'
    ])
      s[k] = r[k] === true
    s.bio = typeof r.bio === 'string' ? r.bio.slice(0, 400) : ''
    s.opened = new Set(visible().filter((f) => r.opened?.includes(s.files.indexOf(f))))
    if (s.finished) s.completed = new Set(r.completed)
    view = s.saved ? 'profile' : s.finished ? 'progress' : s.loaded ? 'quests' : 'install'
  } catch {
    persistent = false
  }
}
function nextHint() {
  if (view === 'editBio' || view === 'character')
    return ['Біографія персонажа', 'Опишіть персонажа без особистих контактів. Збережіть текст на телефоні.']
  if (role === 'site')
    return [
      'Досьє на сайті',
      'Це демонстрація публічної сторінки. Знахідки, завдання та пошта залишилися приватними.',
      'До профілю',
      'phone'
    ]
  if (!s.joined)
    return view === 'manual'
      ? ['Резервний код', 'На перепустці надруковано код ' + codes[s.issued] + '. Введіть його на телефоні.']
      : [
          'Отримайте перепустку',
          'Введіть вигаданий позивний. Зчитування QR автоматично призначить угруповання з перепустки.'
        ]
  if (!s.loaded)
    return [
      'Підготуйте телефон',
      view === 'receive'
        ? 'Поруч є телефон із пакетом. Зчитайте його QR для локальної передачі.'
        : 'Завантажте пакет до виїзду або отримайте його від іншого гравця на місці.'
    ]
  if (s.saved) {
    if (s.approved)
      return [
        'Досьє схвалено',
        'Організатор дозволив публікацію в демо. Перевірте, що бачать інші гравці.',
        'Переглянути сайт',
        'site'
      ]
    if (s.returned)
      return ['Потрібні зміни', 'Доповніть біографію і подайте досьє ще раз.', 'Змінити біографію', 'editBio']
    if (s.requested)
      return [
        'Очікування рішення',
        'Лише для демо. Зімітуйте відповідь організатора. Жодних даних на сайт не надіслано.'
      ]
    return [
      'Історію збережено',
      'Гру пройдено. Можна завершити тут або добровільно подати досьє на публікацію з профілю.',
      view !== 'profile' ? 'До профілю' : '',
      'profile'
    ]
  }
  if (s.finished) {
    if (!s.online)
      return [
        'Повернення з гри',
        'Прогрес на телефоні. Зімітуйте повернення інтернету, коли будете готові зберегти історію.',
        'З’явився інтернет',
        'reconnect'
      ]
    if (view === 'code')
      return ['Підтвердіть вхід', 'Введіть тестовий код 123456. Справжній лист не надсилається.']
    if (['login', 'choose', 'character'].includes(view))
      return [
        'Збережіть історію',
        'Увійдіть у тестовий акаунт. За бажанням додайте біографію. Публікація завжди окрема.'
      ]
    return ['Інтернет доступний', 'Збережіть прогрес у приватному профілі.', 'Зберегти онлайн', 'login']
  }
  return fieldHint()
}
function fieldHint() {
  if (view === 'finish')
    return [
      'Завершення гри',
      'Перевірте рішення. Після завершення сканер закриється, а журнал залишиться доступним.'
    ]
  if (view === 'handoff')
    return [
      'Передайте знахідку',
      'Покажіть напарнику QR для всіх матеріалів рації. Особисті дані не передаються.'
    ]
  if (view === 'scan')
    return [
      'Радіомітка R-07',
      'Ви в черговій кімнаті. Зчитайте мітку на корпусі рації. Камера в демо не потрібна.'
    ]
  if (!s.opened.has(s.files[0]))
    return [
      'Прочитайте вступ',
      'Відкрийте «Інструктаж» і прочитайте «Вступ до гри».',
      view === 'briefing' ? 'Прочитати вступ' : 'До інструктажу',
      view === 'briefing' ? 'open-0' : 'briefing'
    ]
  if (!s.scanned)
    return view === 'quest'
      ? [
          'Знайдіть рацію',
          'Уявіть, що знайшли рацію на місці гри. Відкрийте сканер у нижній або бічній панелі.',
          'До сканера',
          'scan'
        ]
      : [
          'Пост замовк',
          'Відкрийте завдання «Зникла зміна» і перевірте, куди вирушати.',
          'До завдання',
          'quest'
        ]
  const next = questFiles('shift').find((f) => !s.opened.has(f))
  if (next)
    return [
      'Вивчіть знахідки',
      'Зчитана мітка відкрила доступ до файлів. Відкрийте «' +
        next[1] +
        '». Порівняйте матеріали із завданням.',
      next[1],
      'open-' + s.files.indexOf(next)
    ]
  if (!s.opened.has(s.files[3]))
    return [
      'Невідомий зв’язок',
      'Перевірте відео з камери. Воно є у журналі, але його зв’язок із завданням не встановлено.',
      'Переглянути запис',
      'open-3'
    ]
  return [
    s.shared ? 'Знахідку передано' : 'Обмін із напарником',
    s.shared
      ? 'Напарник отримав матеріали. Можете ще переглянути журнал або завершити гру.'
      : 'Обмін необов’язковий. Передайте знахідку через QR або переходьте до завершення.',
    s.shared ? 'Завершити гру' : 'Передати через QR',
    s.shared ? 'finish' : 'handoff'
  ]
}
function appendRouteLinks(demoButton) {
  if (view === 'profile' && s.saved && !s.bio && !s.requested && !s.returned)
    document
      .querySelector('#app [data-a=request]')
      ?.insertAdjacentHTML('beforebegin', demoButton('Додати біографію', 'character'))
  if (role === 'site')
    document.querySelector('.dossier')?.insertAdjacentHTML('beforeend', demoButton('До профілю', 'phone'))
  if (s.loaded && view === 'entry' && index === 0)
    document.querySelector('.pageBody')?.insertAdjacentHTML('beforeend', demoButton('Зникла зміна', 'quest'))
  if (s.loaded && view === 'journal' && s.shared)
    document
      .querySelector('.records h1')
      ?.insertAdjacentHTML('afterend', '<p>Матеріали R-07 передано напарнику.</p>')
}
function renderProgressOrders() {
  if (view === 'progress') {
    const login = document.querySelector('#app [data-a=login]')
    if (login && !s.online) {
      login.dataset.a = 'reconnect'
      login.textContent = 'Демо · З’явився інтернет'
    }
    document.querySelector('.pageBody h1')?.insertAdjacentHTML(
      'afterend',
      '<ul class="outcomes">' +
        knownOrders()
          .map((id) => '<li>' + questLabel[id] + ' · ' + orderStatus(id) + '</li>')
          .join('') +
        '</ul>'
    )
  }
}
function mountRouteControls(route) {
  if (view === 'manual' && $('passcode')) $('passcode').placeholder = codes[s.issued]
  if ($('issuedPass'))
    $('issuedPass').onchange = (e) => {
      s.issued = Number(e.target.value)
      draw()
    }
  const picker = document.querySelector('#app #previewTeam')
  if (picker) {
    const label = document.createElement('label')
    label.textContent = 'Фракція · Перегляд у демо'
    label.append(picker)
    route.querySelector('section').before(label)
  }
  if (role === 'phone') {
    const utility = document.querySelector('.utility')
    if (!utility.querySelector('.showGuide'))
      utility.insertAdjacentHTML('afterbegin', '<button class="showGuide">Підказка ↓</button>')
    utility.querySelector('.showGuide').onclick = () => route.scrollIntoView()
    route.insertAdjacentHTML('beforeend', '<button class="returnGame">До телефону ↑</button>')
    route.querySelector('.returnGame').onclick = () => window.scrollTo(0, 0)
  }
}
function renderRoute() {
  rememberRun()
  const route = $('route')
  const [title, hint, label, action] = nextHint()
  const stage = s.saved ? 5 : s.finished ? 4 : s.scanned ? 3 : s.loaded ? 2 : s.joined ? 1 : 0
  const steps = ['Перепустка', 'Пакет гри', 'На місці', 'Знахідки', 'Підсумки', 'Персонаж']
  const reached = [s.joined, s.loaded, s.loaded, s.scanned, s.finished, s.saved]
  const demoButton = (text, key) => '<button data-a="' + key + '">' + esc(text) + '</button>'
  const passes = !s.joined
    ? '<label>Демо-перепустка організатора<select id="issuedPass">' +
      teams
        .map(
          (t, i) => '<option value="' + i + '" ' + (s.issued === i ? 'selected' : '') + '>' + t + '</option>'
        )
        .join('') +
      '</select></label>'
    : ''
  route.innerHTML =
    '<div class="journeyKicker">M.A.R.S.  /  ДЕМО ГРАВЦЯ</div><h1>Тиша в ефірі</h1><ol>' +
    steps
      .map(
        (name, i) =>
          '<li class="' +
          (i === stage ? 'now' : i < stage && reached[i] ? 'past' : '') +
          '">' +
          (i < stage && reached[i] ? '✓ ' : '') +
          name +
          '</li>'
      )
      .join('') +
    '</ol><section><small>' +
    steps[stage] +
    ' · ' +
    (s.online ? 'Онлайн' : s.loaded ? 'Офлайн' : 'Підготовка') +
    '</small><h2>' +
    esc(title) +
    '</h2><p>' +
    esc(hint) +
    '</p>' +
    passes +
    (label ? demoButton(label, action) : '') +
    (s.scanned && !s.finished && action !== 'finish' && !['finish', 'handoff'].includes(view)
      ? demoButton('До завершення', 'finish')
      : '') +
    (s.requested && !s.approved && !s.returned
      ? demoButton('Демо · Схвалено', 'approve') + demoButton('Демо · На доопрацювання', 'reject')
      : '') +
    '</section><footer>Усі QR, передача, мережа й сайт імітуються. ' +
    (persistent
      ? 'Дані демо залишаються в цьому браузері. «Нова сесія» стирає їх.'
      : 'Сховище недоступне. Прогрес діє до перезавантаження.') +
    '</footer>'
  mountRouteControls(route)
  renderProgressOrders()
  appendRouteLinks(demoButton)
}
document.addEventListener(
  'click',
  (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a
    if (a === 'reconnect') {
      e.stopImmediatePropagation()
      s.online = true
      view = 'progress'
      draw()
      window.scrollTo(0, 0)
    }
  },
  true
)
document.body.classList.add('journey')
document.title = 'Тиша в ефірі · Шлях гравця'
restoreRun()
draw()
runSequence('boot', () => {})
