let preview = null
function simulatorPanel() {
  return panel === 'Сцени'
    ? '<p>Спочатку поставте гру на паузу. Сцени змінюють поточну гру й записуються в журнал.</p>' +
        btn('scene:dose', 'Зона +10 · провести 5 хв', 'wide', !!timer || s.dead) +
        btn('scene:alarm', 'Початок тривоги · 5 хв до викиду', 'wide', !!timer || s.dead || !!s.storm) +
        btn('scene:failure', 'Втрата зв’язку в аномалії · 30 с', 'wide', !!timer || s.dead || !s.online) +
        btn('scene:base', 'Загибель · чужа база', 'wide', !!timer || s.dead)
    : panel === 'Зони'
      ? grid(list(zones, (z, i) => btn('move:' + i, z, i === s.zone ? 'on' : ''))) +
        '<p>Зміна за хвилину без захисту. Впритул — миттєва загибель.</p>'
      : panel === 'Події'
        ? list(quests, (q, i) =>
            btn(
              'step:' + i,
              q[0] +
                ' · ' +
                (done(i)
                  ? 'Виконано'
                  : s.progress[i] < 0
                    ? 'Взяти'
                    : s.progress[i] === q.length - 4
                      ? 'Підтвердити здачу'
                      : q[3 + s.progress[i]]),
              'wide',
              done(i)
            )
          ) +
          btn('storm', 'Тривога → викид через 5 хв', 'wide', !!s.storm) +
          btn('gift', 'Ворон · +300 ₴', 'wide', s.gift) +
          btn('leader', 'Призначити лідером', 'wide', s.leader)
        : grid(btn('battery:12', 'Заряд 12%') + btn('battery:92', 'Заряд 92%')) +
          btn('link', s.online ? 'Від’єднати КПК' : 'Відновити зв’язок', 'wide') +
          btn('hurt', 'Поранення −40', 'wide') +
          btn('finish', 'Завершити гру', 'wide') +
          '<p>Тестовий баланс. Від 50 % дози −5 здоров’я/хв. Захист костюмів 10–40 %. Пси-маяк −10/хв без шолома. Монстр лише попереджає.</p>'
}
function simulator() {
  const locked = !s.name || s.ended
  return (
    (playground
      ? quickDemo()
      : volumeDemo
        ? '<p>Тест · 8 завдань · без збереження</p>'
        : '<a href="?playground" target="_blank" rel="noopener" style="display:block;color:inherit;padding:12px">Інтерактивний полігон ↗</a><a href="?volume" target="_blank" rel="noopener" style="display:block;color:inherit;padding:12px">Тест · 8 завдань ↗</a>') +
    '<div class="themes"><small>ВИГЛЯД КПК · ' +
    (s.name ? 'Гравець — ' + factions[s.team][0] : 'Лише перегляд') +
    '</small>' +
    grid(
      list(teams, (t) => btn('theme:' + t, icon(factions[t][9]) + factions[t][0], t === faction ? 'on' : ''))
    ) +
    (preview ? btn('restore', s.name ? 'Моя фракція' : 'Нейтральний вигляд', 'wide') : '') +
    '</div>' +
    '<div class="tele">' +
    row('Час гри', clock(s.time)) +
    row('Демо · заряд ' + (s.battery ?? 92) + '%', s.online ? '● На зв’язку' : '○ Від’єднано') +
    row(
      'Здоров’я / доза',
      (s.dead ? 0 : Math.max(1, Math.round(s.hp))) + ' / ' + Math.min(s.dead ? 100 : 99, Math.round(s.rad))
    ) +
    '</div>' +
    '<fieldset ' +
    (locked ? 'disabled' : '') +
    '>' +
    grid(
      btn('run', timer ? 'Пауза' : 'Старт') +
        btn('tick:1', '+1 с') +
        btn('tick:30', '+30 с') +
        btn('tick:60', '+1 хв')
    ) +
    '<div class="switch">' +
    list(['Зони', 'Події', 'Сервіс', 'Сцени'], (t) => btn('panel:' + t, t, t === panel ? 'on' : '')) +
    '</div>' +
    simulatorPanel() +
    '</fieldset>' +
    btn('reset', volumeDemo ? 'Скинути тестові дані' : 'Нова гра', 'wide') +
    '<p>Демо · BLE, GPS, QR та грошові операції змодельовано. Час іде лише при запуску таймера у відкритій вкладці.</p>'
  )
}
// Keep keyed controls and inputs mounted during timer updates.
function refresh(el, html) {
  if (el._markup === html) return
  el._markup = html
  const template = document.createElement('template')
  template.innerHTML = html
  function patch(parent, source) {
    const old = [...parent.childNodes],
      limit = source.childNodes.length
    for (const [i, node] of [...source.childNodes].entries()) {
      const prev = old[i]
      if (!prev) {
        parent.append(node)
        continue
      }
      if (prev.isEqualNode(node)) continue
      if (prev.nodeName !== node.nodeName || prev.id !== node.id || prev.dataset?.a !== node.dataset?.a) {
        prev.replaceWith(node)
        continue
      }
      if (node.nodeType === 3) {
        prev.data = node.data
        continue
      }
      for (const attr of prev.getAttributeNames()) if (!node.hasAttribute(attr)) prev.removeAttribute(attr)
      for (const attr of node.getAttributeNames())
        if (prev.getAttribute(attr) !== node.getAttribute(attr))
          prev.setAttribute(attr, node.getAttribute(attr))
      patch(prev, node)
    }
    for (const extra of old.slice(limit)) extra.remove()
  }
  patch(el, template.content)
}
let mode = volumeDemo ? 'play' : ''
function renderWarnings(active, next, compact) {
  const warningText = active
    ? [warning(), s.battery < 20 ? 'Низький заряд' : ''].filter(Boolean).join(' • ')
    : ''
  const alertKey = next === 'dead' ? 'death' : warningText.replace(/\d\d:\d\d/g, '')
  if (alertKey !== lastWarning) {
    $('#speak').textContent = next === 'dead' ? 'Ти загинув' : warningText
    if (alertKey) {
      signal()
      sheet = ''
    }
  }
  lastWarning = alertKey
  refresh($('#hud'), active && !compact ? instrument() : '')
  refresh($('#alarm'), warningText)
  $('#alarm').classList.toggle(
    'safe',
    !!s.storm &&
      sheltered() &&
      !rates().damage &&
      !rates().dose &&
      s.zone !== 13 &&
      s.hp >= 25 &&
      !(s.battery < 20)
  )
}
function renderRig(skinTeam) {
  document.body.classList.toggle('night', !!s.night)
  $('#phone').className = 'stage ' + skinTeam
  const rig = $('.rig')
  if (rig.dataset.team !== skinTeam || rig.dataset.name !== s.name) {
    faction = skinTeam
    rig.dataset.team = skinTeam
    rig.dataset.name = s.name
    rig.querySelector('.rim')?.remove()
    if (typeof boards !== 'undefined') {
      if (!plateUrls[skinTeam]) {
        const bytes = Uint8Array.from(atob(boards[skinTeam].split(',')[1]), (c) => c.charCodeAt(0))
        plateUrls[skinTeam] = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
      }
      $('#phone').style.setProperty('--plate', 'url(' + plateUrls[skinTeam] + ')')
    }
    s.call = s.name
    fitRim(rig, tooling[skinTeam])
  }
}
function render() {
  function renderHeader(compact, active, skinTeam) {
    $('#top').classList.toggle('compact', compact)
    refresh(
      $('#top'),
      (compact
        ? compactVitals()
        : s.name || preview
          ? icon(factions[skinTeam][9]) +
            '<span>' +
            factions[skinTeam][0].toUpperCase() +
            '</span><strong>' +
            (preview
              ? '<small class="previewTag">ДЕМО</small>' + esc(s.name.toUpperCase())
              : esc(s.name.toUpperCase())) +
            '</strong>'
          : 'М.А.Р.С. / КПК 03') +
        '<time title="Заряд датчика">' +
        (s.online
          ? (compact ? icon('M2 6H19V18H2ZM22 10V14M5 9H15V15H5Z') : '● ') + (s.battery ?? 92) + '%'
          : 'OFF') +
        '</time>' +
        (active && !compact ? btn('die', 'Мене вбили', 'casualty') : '')
    )
  }
  const active = s.name && !s.ended && s.online && !s.dead
  const skinTeam = preview || s.team
  if (!active || page !== 'Стан' || surface || skinTeam !== faction) editing = false
  const next = !s.name ? 'start' : s.ended ? 'end' : !s.online ? 'offline' : s.dead ? 'dead' : 'play'
  const switched = mode !== next
  if (switched) {
    $('output').hidden = true
    account = 'money'
    resetZoom()
    sheet = ''
    mode = next
    pending = null
    feedback = ''
    code = ''
    if (next === 'play') page = 'Стан'
  }
  renderRig(skinTeam)
  const compact = active
  renderHeader(compact, active, skinTeam)
  const el = $('article')
  renderWarnings(active, next, compact)
  refresh(el, '<div class="pageBody">' + screen() + '</div>')
  refresh(
    $('nav'),
    active
      ? list(tabs, (t, i) =>
          btn(
            'go:' + t,
            icon(i === 0 ? symbols.base : i === 3 ? symbols.quest : paths[i]) +
              ['Дім', 'Мапа', 'Сканер', 'Завдання', 'Модулі'][i],
            t === page || (i === 4 && !tabs.includes(page)) ? 'on' : ''
          )
        )
      : ''
  )
  refresh($('#sim'), simulator())
  paintLab(active, switched)
  paintVisuals()
  for (const control of document.querySelectorAll(
    'nav button,.themes button[data-a^="theme:"],.filters button,.switch button,button[data-a^="pick:"],button[data-a^="section:"]'
  )) {
    control.setAttribute('aria-pressed', String(control.matches('.on,.selected')))
  }
  if (switched) el.scrollTop = 0
  journalTick()
  if (!volumeDemo)
    try {
      localStorage.setItem(key, JSON.stringify(s))
    } catch {
      flash('Прогрес не збережено')
    }
}
function flash(msg) {
  clearTimeout(notice)
  $('output').textContent = msg
  $('output').hidden = false
  notice = setTimeout(() => ($('output').hidden = true), 2300)
}
function pause() {
  clearInterval(timer)
  timer = null
}
function go(p) {
  resetZoom()
  surface = 0
  sheet = ''
  pending = null
  feedback = ''
  if (p === 'Журнал') section = 'Завдання'
  page = p
  code = ''
  $('article').scrollTop = 0
}
function act(a, v, approved = false) {
  const i = Number(v)
  if (s.sound && !audioCtx && window.AudioContext) audioCtx = new AudioContext()
  if (journalAction(a, v)) return
  if (homeAction(a, v) || moduleAction(a, v) || visualAction(a, v) || labAction(a, v)) return
  if (a === 'toggle') {
    document.body.classList.toggle('open')
    if (document.body.classList.contains('open')) $('aside').scrollTop = 0
    return
  }
  if (a === 'theme' || a === 'restore') {
    document.body.classList.remove('choose')
    preview = a === 'theme' && v !== s.team ? v : null
    document.body.classList.remove('open')
    return
  }
  if (a === 'pick') {
    selected = v
    preview = null
    return
  }
  return handleSession(a, v, i, approved)
}
function handleSession(a, v, i, approved) {
  if (a === 'start') {
    const name = $('#call').value.trim()
    if (!name) return 'Введіть позивний'
    preview = null
    s.name = name
    s.team = selected
    record('Датчик підключено')
    go('Стан')
    return
  }
  if (a === 'reset') {
    if (volumeDemo) {
      location.reload()
      return
    }
    if (!confirm('Стерти цю демогру й почати нову?')) return
    pause()
    resetLab()
    draft = ''
    preview = null
    s = fresh()
    go('Стан')
    panel = 'Зони'
    document.body.classList.remove('open')
    return
  }
  return handleSimulation(a, v, i, approved)
}
function handleSimulation(a, v, i, approved) {
  if (!s.name || s.ended) return
  if (a === 'scene') {
    if (timer || s.dead || !confirm('Змінити поточну гру? Сцена може призвести до загибелі персонажа.'))
      return
    if (v === 'dose') {
      move(6)
      advance(300)
      move(0)
    }
    if (v === 'alarm' && !s.storm) {
      s.storm = 900
      record('Тривога')
    }
    if (v === 'failure') {
      s.online = false
      move(2)
      advance(30)
    }
    if (v === 'base') {
      death('Сценарій')
      move(8 + ((teams.indexOf(s.team) + 1) % 4))
    }
    document.body.classList.remove('open')
    panel = 'Зони'
    go('Стан')
    return
  }
  return handleClockAndWorld(a, v, i, approved)
}
function handleClockAndWorld(a, v, i, approved) {
  if (a === 'run') {
    if (timer) pause()
    else
      timer = setInterval(() => {
        advance(1)
        render()
      }, 1000)
    return
  }
  if (a === 'tick') return advance(i)
  if (a === 'move') return move(i)
  if (a === 'battery') {
    s.battery = i
    return
  }
  if (a === 'link') {
    s.online = !s.online
    go('Стан')
    return
  }
  if (a === 'panel') {
    panel = v
    return
  }
  if (a === 'storm' && !s.storm) {
    s.storm = 900
    record('Тривога')
    return
  }
  if (a === 'filter') {
    filter = v
    return
  }
  if (a === 'finish') {
    if (confirm('Завершити гру й переглянути підсумок?')) {
      pause()
      s.ended = true
      record('Гру завершено')
      document.body.classList.remove('open')
    }
    return
  }
  return handlePlayer(a, v, i, approved)
}
function handlePlayer(a, v, i, approved) {
  if (s.dead) return 'Спочатку відродіться'
  if (a === 'hurt') {
    s.hp = limit(s.hp - 40)
    if (!s.hp) death('Поранення')
    return
  }
  if (a === 'step') {
    sheet = ''
    if (!s.online && s.progress[i] === quests[i].length - 4) return 'Підключіть КПК для здачі'
    if (!s.online && s.progress[i] < 0) return 'Підключіть КПК для прийняття'
    const previous = s.track,
      error = step(i)
    if (done(i)) {
      const active = (k) => s.progress[k] >= 0 && !done(k)
      const next = s.progress.findIndex((_, k) => active(k))
      s.track = active(previous) ? previous : next < 0 ? i : next
    }
    return error || s.log[0][1]
  }
  return handleOnline(a, v, i, approved)
}
function handleOnline(a, v, i, approved) {
  if (!s.online) return 'Відновіть зв’язок'
  if (!approved && ['buy', 'exchange', 'send', 'portion', 'helmet'].includes(a)) {
    sheet = ''
    page = 'Гроші'
    pending = transaction(a, v)
    feedback = ''
    $('article').scrollTop = 0
    return
  }
  switch (a) {
    case 'confirmPay': {
      if (!pending) return
      const { a: action, v: value } = pending
      pending = null
      feedback = act(action, value, true)
      return
    }
    case 'cancelPay':
      pending = null
      return
    case 'route':
      s.track = i
      go('Мапа')
      filter = 'Завдання'
      return
    case 'shelter':
      go('Мапа')
      filter = 'Укриття'
      return
    case 'section':
      section = v
      feedback = ''
      $('article').scrollTop = 0
      return
    case 'night':
      s.night = !s.night
      return
    case 'sound':
      audioCtx ??= new AudioContext()
      audioCtx.resume()
      s.sound = !s.sound
      if (s.sound) signal()
      return
    case 'play': {
      audioCtx ??= new AudioContext()
      audioCtx.resume()
      for (const delay of [0, 0.35, 0.7]) {
        const osc = audioCtx.createOscillator(),
          gain = audioCtx.createGain()
        gain.gain.value = 0.035
        osc.connect(gain)
        gain.connect(audioCtx.destination)
        osc.start(audioCtx.currentTime + delay)
        osc.stop(audioCtx.currentTime + delay + 0.18)
      }
      return
    }

    default:
      return handleScanner(a, v, i)
  }
}
function handleScanner(a, v, i) {
  switch (a) {
    case 'cancelScan':
      code = ''
      feedback = ''
      return
    case 'treat':
      go('Сканер')
      code = v
      return
    case 'go':
      go(v)
      return
    case 'track':
      s.track = i
      go('Стан')
      return
    case 'die':
      if (confirm('Підтвердити загибель?')) death('Влучання')
      return
    case 'scan':
      feedback = ''
      code = v
      $('article').scrollTop = 0
      return
    case 'check': {
      const entered = $('#code').value.trim().toUpperCase()
      sheet = ''
      $('article').scrollTop = 0
      if (/^FIELD[12]$/.test(entered)) {
        s.received = [...new Set([...(s.received || []), Number(entered.at(-1)) - 1])]
        go('Журнал')
        section = 'Знахідки'
        return
      }
      if (!Object.hasOwn(items, entered)) {
        feedback = 'Невідомий код. Перевірте напис на пломбі.'
        return
      }
      feedback = ''
      code = entered
      return
    }
    case 'apply':
      feedback = use(code) || s.log[0][1]
      code = ''
      $('article').scrollTop = 0
      return

    default:
      return handleEconomy(a, v, i)
  }
}
function handleEconomy(a, v, i) {
  switch (a) {
    case 'exchange': {
      const err = pay(v, 500, 'Обмін на 450 ₴')
      if (err) return err
      s[v === 'cash' ? 'money' : 'cash'] += 450
      break
    }
    case 'send':
      return pay('money', 100, 'Ворону') || 'Переказано 100 ₴'
    case 'buy': {
      const err = pay('money', prices[i], suits[i])
      if (err) return err
      s.suit = i
      break
    }
    case 'helmet': {
      const err = pay('money', 200, 'Пси-шолом')
      if (err) return err
      s.helmet = true
      break
    }
    case 'portion': {
      const err = pay('money', 50, 'Горілка')
      if (err) return err
      s.used = s.used.filter((k) => k !== 'BAR')
      return use('BAR') || 'Ефект на 10 хв'
    }
    case 'gift':
      if (!s.gift) {
        s.gift = true
        s.money += 300
        record('Від Ворона +300 ₴')
      }
      break
    case 'leader':
      s.leader = true
      record('Призначено лідером')
      break
    case 'recruit':
      if (!s.leader || s.recruit) return
      sheet = 'roster'
      s.recruit = true
      record('Ворон у складі')
      break
  }
  return s.log[0][1]
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'note') draft = e.target.value
})
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]')
  if (!b) return
  if (swiped) {
    swiped = false
    return
  }
  $('output').hidden = true
  const msg = dispatch(...b.dataset.a.split(':'))
  render()
  afterHome(b.dataset.a)
  if (msg) flash(msg)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'call') $('[data-a=start]').click()
})
render()
loadJournal()
