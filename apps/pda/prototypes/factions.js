const factions = {
  ghost: [
    'Привид',
    'Адмінка',
    'Група «Альфа»',
    'Накази',
    'Зведення',
    'Наказ',
    'Перевірити зв’язок із постом',
    'Пост не відповідає. Знайдіть рацію в черговій кімнаті й перевірте останній сеанс.',
    '#384d3c',
    'M3 20V10L8 4H16L21 10V20L17 17L13 20L9 17L5 20Z M7 10L10 12 M17 10L14 12'
  ],
  chem: [
    'Х.І.М.І.К.',
    'Цитадель',
    'Реєстр обладнання',
    'Завдання',
    'Реєстр',
    'Протокол',
    'Відновити запис зміни',
    'У журналі бракує останнього сеансу. Перевірте рацію в черговій кімнаті.',
    '#4d4934',
    'M8 3H16M10 3V10L3 20H21L14 10V3M7 15H17M11 17H13'
  ],
  bandit: [
    'Бандити',
    'Околиці',
    'Бар Лиса',
    'Муткі',
    'Схованка',
    'Справа',
    'Куди поділася зміна?',
    'У барі кажуть, пост замовк посеред розмови. Глянь, що залишилось у рації в черговій кімнаті.',
    '#66382f',
    'M3 5L21 19M21 5L3 19M4 9V4H9M15 4H20V9M4 15V20H9M15 20H20V15'
  ],
  free: [
    'Вільні',
    'Маяк',
    'Польові нотатки',
    'Завдання',
    'Щоденник',
    'Спостереження',
    'Що сталося на посту?',
    'З Маяка чули уривок передачі. Для експедиції варто звірити його із записом рації в черговій кімнаті.',
    '#4d685e',
    'M5 21H19M8 21L10 10H14L16 21M8 10H16V6L12 3L8 6ZM2 5L6 7M22 5L18 7M2 11L6 9M22 11L18 9'
  ]
}
let faction = Object.hasOwn(factions, location.hash.slice(1)) ? location.hash.slice(1) : 'ghost'
let previewTeam = null
function skin() {
  if (!s.joined || view === 'register') previewTeam = null
  if (role !== 'phone') return
  if (!s.joined || s.team == null) {
    faction = 'neutral'
    document.querySelector('.stage').classList.add(faction)
    return
  }
  const team = previewTeam ?? s.team
  faction = Object.keys(factions)[team]
  const [title, base, unit, tasks, log, type, objective, story, surround, mark] = factions[faction]
  const stage = document.querySelector('.stage'),
    d = stage.querySelector('.device')
  const picker = document.createElement('select')
  picker.id = 'previewTeam'
  picker.setAttribute('aria-label', 'Угруповання для перегляду')
  picker.title = 'Змінює лише вигляд демо'
  teams.forEach((name, i) => picker.add(new Option(name, i, false, i === team)))
  picker.onchange = () => {
    const inputs = [...d.querySelectorAll('input,textarea')].map((el) => [el.id, el.value])
    const scroll = d.querySelector('.liveArea')?.scrollTop || 0
    previewTeam = Number(picker.value)
    draw()
    for (const [id, value] of inputs) if (id && $(id)) $(id).value = value
    const area = document.querySelector('.liveArea')
    if (area) area.scrollTop = scroll
    $('previewTeam').focus({ preventScroll: true })
  }
  if (s.joined && view !== 'register') stage.querySelector('.rotate').append(picker)
  stage.classList.add(faction)
  stage.style.setProperty('--surround', surround)
  d.querySelector('.brand').innerHTML =
    '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"><path d="' +
    mark +
    '"/></svg>' +
    title
  const inner = d.querySelector('.inner')
  if (view === 'quest') {
    d.querySelector('.scene .eyebrow').textContent = type + ' / 07'
    inner.querySelector('h2').textContent = objective
    inner.querySelector('p').textContent = story
  }
  inner.insertAdjacentHTML('afterbegin', '<div class="station">' + base + '<span>' + unit + '</span></div>')
  for (const el of d.querySelectorAll('.dock button')) {
    if (el.dataset.a === 'journal') el.textContent = log
    if (el.dataset.a === 'quest') el.textContent = tasks
  }
  if (view === 'journal') inner.querySelector('h1').textContent = log
}
