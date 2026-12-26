// All phone surfaces use the same run. Only the demo shell has local UI state.
let variant = 0,
  surface = 0,
  sheet = '',
  swiped = false,
  expanded = false,
  privateMode = true
const designs = ['Прилад', 'Віджети', 'Щоденник']
const surfaces = ['КПК', 'Блокування', 'Домівка', 'Сповіщення', 'Плеєр']
const modules = ['Маршрут', 'Завдання', 'Гаманець', 'Спорядження', 'Радіо', 'Події']
const defaults = { ghost: [1, 0, 3, 4], chem: [1, 3, 0, 5], free: [1, 0, 4, 5], bandit: [1, 2, 3, 4] }
const widgets = () => s.layout || defaults[faction] || defaults.ghost

function mission() {
  const i = s.track,
    q = quests[i],
    p = s.progress[i]
  return {
    i,
    q,
    p,
    active: p >= 0 && !done(i),
    title: q[0],
    step: q[p + 3],
    stage: p + 1 + ' / ' + (q.length - 3)
  }
}
function controls() {
  return (
    '<div class="line"><small>M.A.R.S.　 /　 V3</small>' +
    btn('designs', '×', 'closeChoices') +
    '</div><h1>Майстерня КПК</h1>' +
    '<small>ГОЛОВНИЙ ЕКРАН</small>' +
    list(designs, (t, i) =>
      btn(
        'design:' + i,
        '<span>' + ['A', 'B', 'C'][i] + '</span>' + t,
        (variant === i ? 'on ' : '') + 'choice'
      )
    ) +
    '<small>ЕКРАНИ ТЕЛЕФОНА · ДЕМО</small>' +
    list(surfaces, (t, i) =>
      btn(
        'surface:' + i,
        icon(
          [
            paths[0],
            'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
            'M3 11l9-8 9 8v10h-6v-7H9v7H3z',
            paths[3],
            'M5 4l15 8-15 8z'
          ][i]
        ) + t,
        'choice ' + (surface === i ? 'on' : '')
      )
    ) +
    (playground
      ? gestureHelp()
      : '<p>Гортай вліво або вправо між мапою, станом і журналом. Потягни згори для сповіщень.</p>') +
    btn('sample', 'Відновити приклад', 'wide') +
    '<p>Синтетичні дані · ' +
    (timer ? 'Час іде' : 'Час на паузі') +
    '</p>'
  )
}
function actions() {
  const urgent = s.storm && !sheltered()
  const risk = rates()
  return (
    (urgent ? btn('shelter', 'Знайти укриття', 'primary') : '') +
    (risk.poison || s.hp < 25 || urgent || risk.damage || risk.radiation
      ? btn('sheet:health', 'Захист і лікування →', 'wide')
      : '')
  )
}
function task() {
  const m = mission()
  if (!m.active) return btn('go:Журнал', 'До завдань →', 'wide')
  return (
    btn(
      'sheet:task',
      '<small>' + m.title + '　·　' + m.stage + '</small><strong>' + m.step + '</strong>',
      'headline'
    ) + btn('route:' + m.i, 'Показати на мапі →', 'wide')
  )
}
function dashboard() {
  const place = s.zone === 0 && s.storm && !sheltered() ? 'Просто неба' : zoneName()
  let body = ''
  if (!variant) {
    body = consoleView(place)
  } else if (variant === 1) {
    body =
      row('<h2>' + place + '</h2>', btn('sheet:edit', 'Змінити', 'textlink')) +
      actions() +
      '<div class="widgets">' +
      widgetGrid() +
      '</div>'
  } else {
    body =
      '<div class="book"><small>' +
      factions[faction][4] +
      '　 /　 ' +
      clock(s.time).slice(0, 5) +
      '</small><h2>' +
      place +
      '</h2>' +
      actions() +
      task() +
      btn(
        'sheet:entry',
        art(faction) + '<small>Польова картка · ' + factions[faction][1] + ' ›</small>',
        'photo'
      ) +
      btn('notes', '+ Записати спостереження', 'wide') +
      list(s.notes.slice(0, 2), (n) => '<p>' + esc(n) + '</p>') +
      '<h3>Останні події</h3>' +
      list(s.log.slice(0, 3), (a) => '<p>' + a[0].slice(3) + '　' + esc(a[1]) + '</p>') +
      '</div>'
  }
  return '<div class="dashboard d' + variant + '">' + body + '</div>'
}
function widgetGrid() {
  const order = widgets()
  const wide = (i) => i === 1 || i === 5
  let half = false
  return list(order, (i, index) => {
    const full = wide(i) || (!half && (index === order.length - 1 || wide(order[index + 1])))
    half = !full && !half
    return tile(i, full)
  })
}
function tile(i, full) {
  const m = mission()
  const target = [
    m.active ? 'route:' + m.i : 'go:Мапа',
    'sheet:task',
    'go:Гроші',
    'go:Спорядження',
    'sheet:radio',
    'go:Події'
  ][i]
  return btn(
    target,
    (i === 1 && m.active ? art(faction, questArt(m.i)) : i === 4 ? art(faction, 3) : '') +
      '<small>' +
      icon(
        [
          paths[1],
          paths[3],
          'M3 6h18v14H3zM3 6l14-3v3M21 11h-7v4h7',
          'M4 5l8-3 8 3v7q0 6-8 10-8-4-8-10z',
          'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
          paths[0]
        ][i]
      ) +
      modules[i] +
      '</small><strong>' +
      [
        m.active ? 'На мапі →' : 'Схема →',
        m.active ? m.step : 'Обрати →',
        s.money + ' ₴',
        suits[s.suit],
        audio.paused ? 'Слухати ›' : 'В ефірі',
        esc(s.log[0]?.[1] || '—')
      ][i] +
      '</strong>',
    (full ? 'tile long' : 'tile') + ' module' + i
  )
}
function drawer() {
  const m = mission()
  let body = moreSheet()
  if (sheet === 'layers') body = layerList()
  if (sheet === 'point') body = pointDetails()
  if (sheet === 'order')
    body = (playground ? pager('browse', orderIndex, quests.length) : '') + quest(orderIndex)
  if (sheet === 'type')
    body =
      '<label>Код пломби або знахідки<input id="code" placeholder="MED" autocomplete="off"></label>' +
      btn('check', 'Перевірити', 'primary')
  if (sheet === 'task') body = m.active ? quest(m.i) + btn('go:Журнал', 'Усі завдання', 'wide') : task()
  if (sheet === 'radio') body = player()
  if (sheet === 'entry')
    body =
      art(faction) +
      '<h2>' +
      factions[faction][1] +
      '</h2><p>' +
      factions[faction][2] +
      ' · ' +
      factions[faction][0] +
      '</p>' +
      btn('go:Мапа', 'Переглянути мапу', 'wide')
  if (sheet === 'health') {
    const r = rates()
    body =
      '<h2>Стан датчика</h2>' +
      row('Здоров’я', reading('Здоров’я', s.hp) + ' · −' + rate(r.damage) + '/хв') +
      row('Доза', reading('Доза', s.rad) + ' · +' + rate(r.dose) + '/хв') +
      '<p>' +
      suits[s.suit] +
      ' · захист від плям і аномалій ' +
      s.suit * 10 +
      '%</p>' +
      (base() ? '<p>Відновлення +5 здоров’я за 3 хв.</p>' : '') +
      remedy(['BIO']) +
      remedy(['RAD', 'SCI']) +
      remedy(['MED', 'ARMY']) +
      btn('go:Сканер', 'Сканер', 'primary')
  }
  if (sheet === 'edit')
    body =
      '<h2>Мої віджети</h2><p>Стрілка переміщує віджет на початок.</p>' +
      list(
        [...widgets(), ...modules.map((_, i) => i).filter((i) => !widgets().includes(i))],
        (i) =>
          '<div class="editrow"><b>' +
          modules[i] +
          '</b>' +
          (widgets().includes(i) ? btn('first:' + i, '↑', '', widgets()[0] === i) : '') +
          btn(
            'widget:' + i,
            widgets().includes(i) ? 'Сховати' : 'Додати',
            '',
            widgets().includes(i) && widgets().length === 1
          ) +
          '</div>'
      ) +
      btn('default', 'Як у фракції', 'wide') +
      btn('dismiss', 'Готово', 'primary')
  return (
    '<div class="pull">' +
    btn('expand', expanded ? 'Згорнути' : 'Розгорнути') +
    btn('dismiss', 'Закрити') +
    '</div><div class="pageBody">' +
    body +
    '</div>'
  )
}
function dayTime() {
  return clock((14 * 3600 + 32 * 60 + s.time) % 86400).slice(0, 5)
}
function live() {
  const m = mission()
  const message = !s.online
    ? 'Датчик від’єднано'
    : s.dead
      ? respawn()
        ? 'Відродження · ' + clock(30 - s.elapsed).slice(3)
        : 'Загибель · до бази'
      : warning() || zoneName()
  return (
    '<div class="live"><small>М.А.Р.С.　·　' +
    (s.online ? 'Заряд ' + (s.battery ?? 92) + '%' : 'OFF') +
    '</small><strong>' +
    message +
    '</strong>' +
    (s.online && !s.dead
      ? '<p>Здоров’я ' +
        reading('Здоров’я', s.hp) +
        '　 Доза ' +
        reading('Доза', s.rad) +
        '</p>' +
        (m.active && (!privateMode || surface === 2) ? '<p>' + m.step + '</p>' : '') +
        grid(
          btn(
            s.storm && !sheltered() ? 'shortcut:safe' : 'shortcut:map',
            s.storm && !sheltered() ? 'Укриття' : 'Мапа'
          ) + btn('shortcut:scan', 'Сканер')
        )
      : btn('surface:0', 'До КПК')) +
    '</div>'
  )
}
function systemPanel() {
  if (!s.name || s.ended) return ''
  const head =
    '<div class="wall">' +
    art(faction) +
    '</div><div class="line">' +
    btn('surface:0', '‹ КПК') +
    '<b>' +
    surfaces[surface] +
    '</b>' +
    btn('surface:' + (surface === 3 ? 1 : 3), surface === 3 ? 'Замок' : 'Події') +
    '</div>'
  const time = '<div class="ostime">' + dayTime() + '</div>'
  const privacy = btn('privacy', privateMode ? 'Показати деталі' : 'Сховати деталі', 'privacy')
  if (surface === 1)
    return (
      head +
      time +
      live() +
      (!audio.paused || audio.currentTime ? player() : '') +
      privacy +
      btn('surface:2', 'Відкрити домівку ↑', 'unlock')
    )
  if (surface === 2)
    return (
      head +
      time +
      live() +
      (s.dead || !s.online ? '' : '<div class="widgets">' + widgetGrid() + '</div>') +
      btn('surface:1', 'Блокування', 'unlock')
    )
  if (surface === 3)
    return (
      head +
      live() +
      privacy +
      list((s.online ? s.log : []).slice(0, 12), (a) =>
        btn(
          'shortcut:log',
          '<small>' + a[0] + ' · М.А.Р.С.</small>' + (privateMode ? 'Нова подія' : esc(a[1])),
          'notice'
        )
      )
    )
  return head + player() + live()
}
// Generated radio test signal, no recordings or event material.
function radioClip() {
  const hz = 12000,
    n = hz * 24,
    buf = new ArrayBuffer(44 + 2 * n),
    view = new DataView(buf)
  const str = (offset, x) => [...x].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)))
  const put = (o, x) => view.setUint32(o, x, true)
  str(0, 'RIFF')
  put(4, 36 + 2 * n)
  str(8, 'WAVEfmt ')
  put(16, 16)
  put(20, 65537)
  put(24, hz)
  put(28, hz * 2)
  put(32, 1048578)
  str(36, 'data')
  put(40, n * 2)
  for (let i = 0; i < n; i++) {
    const t = i / hz,
      j = Math.floor(t * 4),
      env = Math.sin(Math.PI * (t * 4 - j)) ** 2
    const f = [440, 550, 660, 0, 0, 330, 0, 0][j % 8]
    view.setInt16(44 + 2 * i, env * 3100 * Math.sin(2 * Math.PI * f * t) + 220 * (Math.random() - 0.5), true)
  }
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }))
}
const audio = new Audio(radioClip())
function player() {
  return radioPanel()
}
audio.ontimeupdate = () => {
  for (const el of document.querySelectorAll('.track input')) {
    el.value = audio.currentTime
    el.parentElement.style.setProperty('--played', (audio.currentTime / 24) * 100 + '%')
  }
  for (const el of document.querySelectorAll('.elapsed'))
    el.textContent = clock(Math.floor(audio.currentTime)).slice(3)
}
document.addEventListener('input', (e) => {
  if (e.target.matches('.track input')) audio.currentTime = Number(e.target.value)
})
audio.onended = () => render()
function resetLab() {
  audio.pause()
  audio.currentTime = 0
  surface = 0
  sheet = ''
  privateMode = true
  filter = 'Усі'
}
function paintLab(active, switched) {
  if (!s.name || s.ended) {
    surface = 0
    sheet = ''
  }
  if (!active && surface === 4) {
    surface = 1
    privateMode = true
  }
  if (!active && !audio.paused) audio.pause()
  if (switched && s.dead) surface = 0
  document.body.dataset.surface = surface
  refresh($('#choices'), controls())
  refresh($('#system'), surface ? systemPanel() : '')
  $('#system').hidden = !surface
  $('#drawer').hidden = !sheet
  $('article').inert = !!sheet || !!surface
  $('nav').inert = !!sheet || !!surface
  $('.glass').inert = !!surface
  if (sheet) {
    $('#drawer').classList.toggle('tall', expanded)
    refresh($('#drawer'), drawer())
  } else refresh($('#drawer'), '')
  for (const b of document.querySelectorAll('.choice'))
    b.setAttribute('aria-pressed', String(b.classList.contains('on')))
}
function labAction(a, v) {
  const i = Number(v)
  if (playground && playAction(a, v)) return true
  if (a === 'designs') {
    document.body.classList.toggle('choose')
    return true
  }
  if (a === 'toggle') {
    document.body.classList.remove('choose')
    return false
  }
  if (a === 'sample') {
    if (volumeDemo) {
      location.reload()
      return true
    }
    if (confirm('Відновити тестову сесію? Поточна гра v3 буде замінена.')) {
      pause()
      resetLab()
      preview = null
      draft = ''
      s = sample()
      go('Стан')
      document.body.classList.remove('choose', 'open')
    }
    return true
  }
  if (a === 'design' || a === 'surface') {
    document.body.classList.remove('choose', 'open')
    sheet = ''
    if (a === 'design') {
      variant = i
      go('Стан')
    } else if (!s.name || s.ended) {
      flash('Спочатку розпочніть гру')
      return true
    } else {
      if (i === 1 || i === 3) privateMode = true
      surface = i
      $('#system').scrollTop = 0
    }
    return true
  }
  return panelAction(a, v, i)
}
function panelAction(a, v, i) {
  if (a === 'privacy') {
    privateMode = !privateMode
    return true
  }
  if (a === 'expand') {
    expanded = !expanded
    return true
  }
  if (a === 'dismiss') {
    sheet = ''
    return true
  }
  if (a === 'listen') {
    if (!s.online || s.dead) {
      flash('КПК недоступний')
      return true
    }
    if (audio.paused) audio.play().catch(() => flash('Відтворення недоступне'))
    else audio.pause()
    return true
  }
  if (a === 'seek') {
    audio.currentTime = Math.max(0, Math.min(24, audio.currentTime + i))
    return true
  }
  if (a === 'shortcut') {
    go({ scan: 'Сканер', safe: 'Мапа', map: 'Мапа', log: 'Події' }[v])
    if (v === 'safe') filter = 'Укриття'
    return true
  }
  return widgetAction(a, v, i)
}
function widgetAction(a, v, i) {
  if (!s.name || s.ended || s.dead || !s.online) return false
  if (a === 'sheet') {
    surface = 0
    sheet = v
    expanded = false
    $('#drawer').scrollTop = 0
    return true
  }
  if (a === 'notes') {
    go('Журнал')
    section = 'Нотатки'
    return true
  }
  if (a === 'first') {
    s.layout = [i, ...widgets().filter((n) => n !== i)]
    return true
  }
  if (a === 'widget') {
    s.layout = widgets().includes(i) ? widgets().filter((n) => n !== i) : [...widgets(), i]
    return true
  }
  if (a === 'default') {
    delete s.layout
    return true
  }
  return false
}
let touch
const rigView = $('.rig')
rigView.addEventListener(
  'touchstart',
  (e) => {
    if (playground) return
    swiped = false
    if (e.touches.length !== 1 || e.target.closest('input,textarea,.terrain,.reel,.scanbody')) {
      touch = null
      return
    }
    const t = e.touches[0]
    touch = {
      x: t.clientX,
      y: t.clientY,
      handle: e.target.closest('.pull'),
      carousel: e.target.closest('.carousel,.passCard,.passPreview'),
      top: e.target.closest('#top'),
      scroll: $('#system').scrollTop
    }
  },
  { passive: true }
)
function swipeCommand(first, dx, dy) {
  let action
  if (first.carousel && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    action = [
      first.carousel.matches('.passCard')
        ? 'account'
        : first.carousel.matches('.passPreview')
          ? 'cycle'
          : 'nextSuit',
      dx < 0 ? '1' : '-1'
    ]
  } else if (mode === 'start') return
  else if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6 && !surface && !sheet) {
    const order = ['Мапа', 'Стан', 'Журнал'],
      at = order.indexOf(page),
      dest = order[at + (dx < 0 ? 1 : -1)]
    if (at >= 0 && dest) action = ['go', dest]
  } else if (Math.abs(dy) > 55 && Math.abs(dy) > Math.abs(dx) * 1.5) {
    function verticalSwipe() {
      if (sheet && first.handle) action = [dy > 0 ? 'dismiss' : 'expand']
      else if (!sheet && surface === 1 && dy < 0) action = ['surface', '2']
      else if (!sheet && dy > 0 && (first.top || (surface === 2 && !first.scroll))) action = ['surface', '3']
    }
    verticalSwipe()
  }
  return action
}
rigView.addEventListener(
  'touchend',
  (e) => {
    if (!touch || e.touches.length || (mode !== 'play' && mode !== 'start')) return
    const t = e.changedTouches[0],
      dx = t.clientX - touch.x,
      dy = t.clientY - touch.y,
      first = touch
    touch = null
    const action = swipeCommand(first, dx, dy)
    if (action) {
      if (e.cancelable) e.preventDefault()
      else {
        swiped = true
        setTimeout(() => (swiped = false), 220)
      }
      act(...action)
      render()
      if (action[0] === 'go' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        $('article').animate(
          [
            { transform: 'translateX(' + (dx < 0 ? 25 : -25) + '%)', opacity: 0.3 },
            { transform: 'none', opacity: 1 }
          ],
          { duration: 190, easing: 'ease-out' }
        )
    }
  },
  { passive: false }
)
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return
  if (sheet) sheet = ''
  else if (surface) surface = 0
  document.body.classList.remove('open', 'choose')
  render()
})
