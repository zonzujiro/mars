// Illustration and thumbnail windows from the 1536 × 1024 concept sheets.
const boardData = {}
const plateUrls = {}
const tooling = {
  neutral: {
    rim: [
      [22, 32, 416, 43],
      [11, 112, 8, 800],
      [442, 112, 8, 800],
      [39, 986, 379, 8]
    ],
    art: [23, 84, 415, 425]
  },
  ghost: {
    rim: [
      [46, 41, 449, 60],
      [32, 120, 15, 765],
      [505, 120, 16, 765],
      [47, 911, 446, 24]
    ],
    art: [66, 264, 416, 306],
    photos: [
      [801, 417, 200, 85],
      [801, 516, 200, 86],
      [800, 654, 201, 78]
    ]
  },
  chem: {
    rim: [
      [43, 37, 464, 72],
      [30, 140, 26, 648],
      [485, 150, 22, 640],
      [65, 963, 420, 20]
    ],
    art: [93, 349, 361, 384],
    photos: [
      [691, 443, 136, 67],
      [683, 530, 151, 57],
      [701, 668, 137, 63]
    ]
  },
  free: {
    rim: [
      [48, 38, 423, 88],
      [30, 150, 26, 640],
      [484, 145, 17, 642],
      [61, 961, 402, 18]
    ],
    art: [82, 254, 380, 341],
    photos: [
      [1094, 483, 191, 55],
      [1091, 550, 191, 58],
      [1097, 694, 196, 60]
    ]
  },
  bandit: {
    rim: [
      [46, 30, 445, 87],
      [40, 143, 17, 640],
      [481, 149, 15, 635],
      [57, 810, 422, 16]
    ],
    art: [85, 284, 378, 255],
    photos: [
      [711, 438, 195, 67],
      [711, 526, 195, 64],
      [711, 683, 195, 75]
    ]
  }
}
function imageWindow(el, [x, y, w, h]) {
  el.style.backgroundSize = 153600 / w + '% ' + 102400 / h + '%'
  el.style.backgroundPosition = (100 * x) / (1536 - w) + '% ' + (100 * y) / (1024 - h) + '%'
}
function fitRim(d, spec) {
  const rim = document.createElement('div')
  rim.className = 'rim'
  rim.setAttribute('aria-hidden', 'true')
  for (const rect of spec.rim) {
    const panel = document.createElement('i')
    imageWindow(panel, rect)
    rim.append(panel)
  }
  if (faction === 'free' && s.call.toUpperCase() !== 'ХОРТ') {
    const tape = document.createElement('b')
    tape.textContent = s.call.toUpperCase() || 'M.A.R.S.'
    rim.firstChild.append(tape)
  }
  d.append(rim)
}
function orderDone(id) {
  return id === 'shift' ? s.scanned : questFiles(id).every((f) => s.opened.has(f))
}
function orderStatus(id) {
  const done = s.completed ? s.completed.has(id) : orderDone(id)
  return done ? '✓ Виконано' : s.finished ? 'Не завершено' : '● Активне'
}
function orderList(inner, spec) {
  inner.className += ' orderList'
  inner.innerHTML = '<h1>' + factions[faction][3] + '</h1>'
  for (const id of knownOrders()) {
    const row = document.createElement('button')
    row.dataset.a = id === 'shift' ? 'quest' : 'briefing'
    row.className = 'orderCard'
    row.innerHTML = '<i></i><span><small>' + orderStatus(id) + '</small><b>' + questLabel[id] + '</b></span>›'
    const recent = questFiles(id).filter((f) => s.opened.has(f))
    if (recent.length) {
      const hint = document.createElement('em')
      hint.textContent = 'Відкрито · ' + recent.map((f) => f[1]).join(', ')
      row.querySelector('span').append(hint)
    }
    if (id === 'shift') imageWindow(row.firstChild, spec.art)
    else {
      row.firstChild.style.backgroundImage = 'none'
      row.firstChild.innerHTML =
        '<svg viewBox="0 0 48 36" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 2H29L36 9V34H12ZM29 2V9H36M17 14H31M17 20H31M17 26H25"/></svg>'
    }
    inner.append(row)
  }
}
function orderFiles(inner, id, spec) {
  const files = questFiles(id)
  const block = document.createElement('section')
  block.className = 'orderFiles'
  for (const opened of [true, false]) {
    const rows = files.filter((f) => s.opened.has(f) === opened)
    if (!opened && !rows.length) continue
    const group = document.createElement('section')
    group.className = opened ? 'opened' : 'unopened'
    group.innerHTML = '<h2>' + (opened ? 'Відкриті матеріали' : 'Знайдено · ще не відкрито') + '</h2>'
    if (!rows.length)
      group.insertAdjacentHTML('beforeend', '<p>Ви ще не відкривали матеріалів цього завдання.</p>')
    for (const f of rows) {
      const btn = document.createElement('button')
      btn.dataset.a = 'open-' + s.files.indexOf(f)
      const type = { IMG: 'Зображення', TXT: 'Текст', AUD: 'Аудіо', VID: 'Відео' }[f[0]] || f[0]
      btn.innerHTML = '<span><small>' + esc(type) + '</small><b>' + esc(f[1]) + '</b></span>›'
      const photo = spec.photos[['IMG', 'AUD', 'VID'].indexOf(f[0])]
      if (photo && !f[4]) {
        const thumb = document.createElement('i')
        imageWindow(thumb, photo)
        btn.prepend(thumb)
      }
      group.append(btn)
    }
    block.append(group)
  }
  inner.append(block)
}
function showRecords(inner, spec) {
  if (['journal', 'found'].includes(view)) {
    const entries = [...inner.querySelectorAll('button.item')]
    const rest = [...inner.querySelectorAll('button:not(.item)')]
    const header = view === 'journal' ? 'Польовий архів' : 'Рація · R-07'
    const list = document.createElement('section')
    list.className = 'records'
    list.innerHTML = '<h1>' + esc(header) + '</h1>'
    const scans = new Map(),
      initial = new Map()
    populateRecords(entries, scans, initial, spec)

    for (const groups of [scans, initial]) {
      if (groups === initial && !groups.size) continue
      const section = document.createElement('section')
      section.className = groups === scans ? 'scanLibrary' : 'startLibrary'
      section.innerHTML =
        '<h2>' + (groups === scans ? 'Матеріали з QR-міток' : 'Матеріали на старті') + '</h2>'
      if (!groups.size) {
        section.innerHTML +=
          '<p>' +
          (s.finished
            ? 'Під час гри міток не зчитано.'
            : 'Поки що порожньо. Перепустка реєструє гравця. Щоб отримати матеріали, зчитайте ігрову мітку.') +
          '</p>'
        if (!s.finished) section.insertAdjacentHTML('beforeend', go('Зчитати ігрову мітку · Демо', 'unlock'))
      }
      for (const [title, rows] of groups) {
        const label = document.createElement('h3')
        label.textContent = title
        section.append(label, ...rows)
      }
      list.append(section)
    }
    const status = inner.querySelector('[role=status]')
    inner.replaceChildren(list, ...rest)
    if (status) inner.prepend(status)
  }
}
function populateRecords(entries, scans, initial, spec) {
  for (const row of entries) {
    const f = s.files[Number(row.dataset.a.slice(5))]
    const groups = f[2] === 'qr' ? scans : initial
    const title = linkFor(f) || (f[2] === 'start' ? 'Вступ' : 'Зв’язок невідомий')
    if (!groups.has(title)) groups.set(title, [])
    groups.get(title).push(row)
    row.querySelector('small').textContent =
      ({ IMG: 'Зображення', AUD: 'Аудіо', VID: 'Відео', TXT: 'Текст' }[f[0]] || f[0]) +
      ' · ' +
      (s.opened.has(f) ? 'Відкрито' : 'Нове')
    const icon = row.querySelector('.icon')
    const mark = {
      IMG: 'M3 3H21V21H3ZM3 17L9 10L14 15L17 12L21 16',
      AUD: 'M2 10V14M6 6V18M10 2V22M14 8V16M18 5V19M22 10V14',
      VID: 'M2 5H15V19H2ZM15 10L22 6V18L15 14Z',
      TXT: 'M4 2H15L20 7V22H4ZM8 11H16M8 15H16M8 19H13'
    }
    icon.innerHTML =
      '<svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="' +
      (mark[f[0]] || mark.TXT) +
      '"/></svg>'
    const idx = ['IMG', 'AUD', 'VID'].indexOf(f[0])
    if (idx >= 0 && f[2] === 'qr' && !f[4]) {
      const photo = document.createElement('i')
      photo.className = 'evidence'
      imageWindow(photo, spec.photos[idx])
      row.prepend(photo)
    }
    row.setAttribute('aria-label', f[1] + ' · ' + title + ' · ' + row.querySelector('small').textContent)
  }
}
function mountTerminal(d, inner) {
  const spec = tooling[faction],
    stage = d.closest('.stage')
  if (boardData[faction]) {
    if (!plateUrls[faction]) {
      const bytes = Uint8Array.from(atob(boardData[faction]), (c) => c.charCodeAt(0))
      plateUrls[faction] = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
    }
    stage.style.setProperty('--plate', 'url(' + plateUrls[faction] + ')')
  }
  d.classList.add('rig')
  fitRim(d, spec)
  const dock = d.querySelector('.dock'),
    grid = d.querySelector('.bodyGrid'),
    top = d.querySelector('.top')
  const lcd = document.createElement('section')
  lcd.className = 'glass'
  d.prepend(lcd)
  lcd.append(top, grid)
  grid.querySelector('.panorama').remove()
  grid.className = 'liveArea'
  inner.className = 'pageBody'
  if (faction === 'neutral') top.remove()
  else {
    const title = factions[faction][0].toUpperCase()
    top.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="' +
      factions[faction][9] +
      '"/></svg><span>' +
      title +
      '</span><strong>' +
      esc(s.joined ? s.call.toUpperCase() : 'ДЕМО') +
      '</strong><time class="pdaTime"></time>'
  }
  function setupTerminalControls() {
    if (!s.loaded) {
      inner.classList.add('onboard')
      if (view === 'register' && s.team == null) {
        inner.querySelector('.eyebrow').outerHTML = '<h1>Вхід у сектор</h1>'
        inner.querySelector('label').firstChild.textContent = 'Позивний'
        inner.querySelector('input').placeholder = ''
        inner.querySelector('p').remove()
        inner.querySelector('[data-a=readPass]').innerHTML =
          '<svg width="28" height="28" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3" fill="none" aria-hidden="true"><path d="M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"/></svg> Сканувати QR'
        inner.querySelector('.space')?.remove()
      }
      inner.insertAdjacentHTML('afterbegin', '<div class="missionArt"></div>')
    }
    pdaClock()
    if (dock) {
      const labels = { quest: factions[faction][3], scan: 'Сканер', journal: 'Журнал', modules: 'Модулі' }
      for (const key of dock.children) {
        const label = labels[key.dataset.a] || key.textContent
        key.setAttribute('aria-label', label)
        key.title = label
        key.lastChild.textContent = label
        if (key.dataset.a === 'quest') {
          key.dataset.a = 'quests'
          key.classList.toggle('on', ['quest', 'quests', 'briefing'].includes(view))
        }
        if (['found', 'entry'].includes(view) && key.dataset.a === 'journal') key.classList.add('on')
      }
    }
  }
  setupTerminalControls()
  function showOrders() {
    if (view === 'quests') orderList(inner, spec)
    if (view === 'briefing') {
      inner.classList.add('orderDetail')
      inner.innerHTML =
        '<div class="orders"><h1>Інструктаж</h1><p>Ознайомтеся з повідомленням перед виходом.</p></div>'
      orderFiles(inner, 'brief', spec)
    }
    if (view === 'quest') {
      const story = inner.querySelector('p').textContent
      inner.innerHTML =
        '<div class="missionArt"></div><div class="orders"><h1>Зникла зміна</h1><div class="objective">' +
        (s.scanned ? '☑' : '☐') +
        ' Знайти рацію</div><div class="objective">' +
        (s.scanned ? '☑' : '☐') +
        ' Зчитати мітку рації</div></div>'
      imageWindow(inner.querySelector('.missionArt'), spec.art)
      const detail = document.createElement('p')
      detail.className = 'brief'
      detail.textContent = story
      inner.querySelector('.orders').append(detail)
      inner.classList.add('orderDetail')
      orderFiles(inner, 'shift', spec)
    }
  }
  showOrders()
  showRecords(inner, spec)
  function position() {
    const land = stage.classList.contains('land') && innerWidth >= 560
    d.classList.toggle('horizontal', land)
    const rim = d.querySelector('.rim')
    rim.style.width = (land ? d.clientHeight : d.clientWidth) + 'px'
    rim.style.height = (land ? d.clientWidth : d.clientHeight) + 'px'
    d.classList.toggle('smallPanel', lcd.clientHeight < 320)
    d.classList.toggle('tight', lcd.clientHeight < 540 || lcd.clientWidth < 285)
    d.classList.toggle('micro', lcd.clientHeight < 280)
    const art = inner.querySelector('.missionArt')
    if (art) {
      const [x, y, w, h] = spec.art
      const contain = faction === 'chem'
      const scale = (contain ? Math.min : Math.max)(art.clientWidth / w, art.clientHeight / h)
      const photo = art.firstElementChild
      const width = contain ? w * scale : art.clientWidth,
        height = contain ? h * scale : art.clientHeight
      const focalX = ['ghost', 'bandit', 'free'].includes(faction) ? 0.75 : 0.5
      const focalY = faction === 'neutral' ? 0 : faction === 'bandit' ? 0.15 : 0.35
      photo.style.width = width + 'px'
      photo.style.height = height + 'px'
      photo.style.backgroundSize = 1536 * scale + 'px ' + 1024 * scale + 'px'
      photo.style.backgroundPosition =
        (width - w * scale) * focalX - x * scale + 'px ' + ((height - h * scale) * focalY - y * scale) + 'px'
    }
  }
  const art = inner.querySelector('.missionArt')
  if (art) art.append(document.createElement('div'))
  d.syncOrientation = position
  position()
  fitObserver = new ResizeObserver(position)
  fitObserver.observe(d)
  fitObserver.observe(stage)
  fitObserver.observe(lcd)
  if (art) fitObserver.observe(art)
}
