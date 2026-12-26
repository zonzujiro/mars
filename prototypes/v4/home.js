// Layout preferences are local to each visual faction. Game state remains ephemeral.
const catalog = {
  recorder: ['Диктофон', 'mic', 'notes', 'Останні'],
  status: ['Персонаж', 'heart', 'sheet:health', 'Захист'],
  hazard: ['Дозиметр', 'dose', 'sheet:health', 'Вплив'],
  balance: ['Гаманець', 'wallet', 'go:Гроші', 'Операції'],
  chart: ['Мапа', 'layers', 'go:Мапа', 'Маршрут'],
  orders: ['Завдання', 'quest', 'go:Журнал'],
  gear: ['Спорядження', 'suit', 'go:Спорядження', 'Захист'],
  air: ['Радіо', 'sound', 'go:Радіо', 'Ефір'],
  team: ['Фракція', 'badge', 'go:Фракція'],
  diary: ['Події', 'time', 'go:Події'],
  notes: ['Нотатки', 'pack', 'notes']
}
const presets = {
  ghost: 'status2 chart1 balance1 recorder2 orders2 air2',
  chem: 'hazard2 status2 recorder2 orders2 chart1 diary1',
  free: 'status2 chart1 air1 recorder2 orders2 notes2',
  bandit: 'balance2 gear1 hazard1 recorder2 orders2 air2'
}
let previewHome = false,
  editing = false,
  working = [],
  currentSides = {},
  layouts = {},
  held,
  grabbing
const layoutKey = 'mars.v4.layouts.1'
try {
  layouts = JSON.parse(localStorage.getItem(layoutKey)) || {}
} catch {}
const factory = () =>
  presets[faction].split(' ').map((x) => ({ id: x.slice(0, -1), size: +x.at(-1), back: false }))
const layout = () => (editing ? working : layouts[faction] || factory())
const flipped = (w) => (editing ? w.back : (currentSides[faction + w.id] ?? w.back))
const faceName = (w) => catalog[w.id][flipped(w) ? 3 : 0]
function statBar(label, n) {
  return (
    '<div class="readout">' +
    (faction === 'free'
      ? '<svg viewBox="0 0 96 36"><path d="M6 33Q48 -24 90 33" stroke="currentColor" fill="none" stroke-width="2"/><path d="M46 33L48 3L50 33Z" fill="var(--tint)" transform="rotate(' +
        (n * 1.2 - 60) +
        ' 48 49)"/></svg>'
      : '') +
    '<span>' +
    label +
    '</span><b>' +
    reading(label, n) +
    '</b><i style="--n:' +
    n +
    '%"></i></div>'
  )
}
function faceContent(w) {
  const back = flipped(w),
    r = rates(),
    m = mission(),
    small = w.size === 1,
    large = w.size === 3
  const info = (main, sub = '') => '<strong>' + main + '</strong><span>' + sub + '</span>'
  const protection = info(s.suit * 10 + '%', suits[s.suit] + ' · ' + (s.helmet ? 'Пси-шолом' : 'Без шолома'))
  const at = rate(r.dose) + '%/хв'
  return vitalsAndGear()
  function vitalsAndGear() {
    switch (w.id) {
      case 'status':
        return back
          ? protection +
              (!small
                ? '<span>' +
                  (s.bio ? 'Анабіотик · ' : '') +
                  (s.drink ? 'Діє порція · ' : '') +
                  'Шкода −' +
                  rate(r.damage) +
                  '/хв</span>'
                : '')
          : '<div class="readings">' +
              statBar('Здоров’я', s.hp) +
              statBar('Доза', s.rad) +
              '</div>' +
              (small ? '' : '<span>' + suits[s.suit] + ' · ' + s.suit * 10 + '%</span>')
      case 'hazard':
        return back
          ? info('−' + rate(r.damage) + '/хв', sheltered() ? 'В укритті' : 'Шкода здоров’ю')
          : (!small
              ? '<div class="detector" aria-hidden="true"><i style="width:' +
                Math.min(r.dose * 2, 100) +
                '%"></i></div>'
              : '') +
              info(
                '+' + at,
                r.emission
                  ? 'Викид'
                  : r.poison
                    ? 'Опромінення'
                    : s.storm
                      ? sheltered()
                        ? 'Захищено'
                        : 'До укриття'
                      : s.zone === 0
                        ? 'Без загроз'
                        : zoneName()
              )
      case 'gear':
        return back ? protection : info(suits[s.suit], s.helmet ? 'Пси-шолом' : 'Без шолома')
      default:
        return accountAndMap()
    }
  }
  function accountAndMap() {
    switch (w.id) {
      case 'balance':
        return back
          ? '<div class="transactions">' +
              (list(
                (s.ledger || []).filter((t) => t.money).slice(0, large ? 5 : small ? 2 : 3),
                (t) =>
                  '<span><em>' +
                  esc(t.title) +
                  '</em><b>' +
                  (t.money > 0 ? '+' : '') +
                  moneyText(t.money) +
                  '</b></span>'
              ) || 'Ще немає операцій') +
              '</div>'
          : info(moneyText(s.money), 'На рахунку')
      case 'chart':
        return back
          ? info(
              m.active ? points('Завдання').find((t) => t[4] === s.track)?.[0] || m.title : 'Без цілі',
              m.active ? m.step : 'Відкрити мапу'
            )
          : info('Сектор 07', 'Без GPS')
      case 'air':
        return back
          ? info('00:24', 'Тестовий сигнал')
          : info(audio.paused ? 'Пауза' : 'В ефірі', small ? '' : 'Польова частота')
      default:
        return teamAndJournal()
    }
  }
  function teamAndJournal() {
    switch (w.id) {
      case 'team':
        return info(factions[s.team][0], esc(s.name))
      case 'diary':
        return info(esc(s.log[0]?.[1] || 'Без подій'), s.log[0]?.[0] || '')
      case 'recorder':
        return recorderFace(back, small)
      case 'notes':
        return info(esc(myNotes().find((n) => n.text)?.text || 'Нова нотатка'))
    }
  }
}
function ordersView() {
  const ids = activeOrders().sort((a, b) => (b === s.track) - (a === s.track))
  return (
    '<div class="missions">' +
    btn('go:Журнал', 'Завдання <span>Усі ›</span>', 'allJobs') +
    list(ids, (i) => {
      const q = quests[i],
        p = s.progress[i]
      return (
        '<div class="job ' +
        (i === s.track ? 'marked' : '') +
        '">' +
        btn(
          'order:' + i,
          art(faction, questArt(i)) +
            '<span><small>' +
            (i === s.track ? 'Ціль · ' : '') +
            q[0] +
            ' · ' +
            (p + 1) +
            '/' +
            (q.length - 3) +
            '</small><b>' +
            q[p + 3] +
            '</b></span>',
          'jobInfo'
        ) +
        control('route:' + i, 'На мапі · ' + q[0], icon(paths[1]), 'jobMap') +
        '</div>'
      )
    }).trim() +
    (!ids.length ? btn('go:Журнал', 'Обрати завдання ›', 'allJobs') : '') +
    '</div>'
  )
}
function face(w) {
  if (w.id === 'orders') return ordersView()
  const [title, sym, to, reverse] = catalog[w.id],
    back = flipped(w),
    id = w.id
  const picture =
    ['status', 'gear'].includes(id) && w.size !== 1
      ? armor(s.suit, s.helmet)
      : id === 'air'
        ? art(faction, 3)
        : ['balance', 'team'].includes(id)
          ? art(faction)
          : ''
  const flipIcon = icon('M3 11a9 9 0 0 1 15-6l3 3M21 3v5h-5M21 13a9 9 0 0 1-15 6l-3-3M3 21v-5h5')
  return (
    '<div class="face ' +
    id +
    (back ? ' reverse' : '') +
    '">' +
    (!back ? picture : '') +
    btn(
      id === 'chart' && back && mission().active ? 'route:' + s.track : to,
      '<span class="faceTitle">' +
        glyph(sym) +
        faceName(w) +
        '</span><span class="values">' +
        faceContent(w) +
        '</span>',
      'openFace'
    ) +
    (reverse ? control('turn:' + id, 'Перевернути · ' + title, flipIcon, 'turn') : '') +
    (id === 'recorder' && !back ? micButton() : '') +
    (id === 'air' && !back
      ? control(
          'listen',
          audio.paused ? 'Слухати' : 'Пауза',
          glyph(audio.paused ? 'play' : 'pause'),
          'inlineAudio'
        )
      : '') +
    '</div>'
  )
}
const sizeName = ['', '1×1', '2×1', '2×2']
function manager(w, i) {
  const id = w.id,
    [name, sym, , reverse] = catalog[id]
  return (
    '<div class="manage" data-kind="' +
    id +
    '"><div class="manageLine">' +
    control('grip:' + id, 'Перетягнути · ' + name, icon('M6 6h12M6 12h12M6 18h12'), 'grip') +
    '<b>' +
    glyph(sym) +
    name +
    '</b>' +
    control('remove:' + id, 'Прибрати · ' + name, '×') +
    '</div>' +
    '<div class="manageLine">' +
    (id === 'orders'
      ? '<span>Список</span>'
      : control('size:' + id, 'Розмір · ' + name + ' ' + sizeName[w.size], sizeName[w.size])) +
    (reverse ? btn('turn:' + id, w.back ? 'Зворот' : 'Лицьовий') : '') +
    btn('up:' + id, '↑', '', i === 0) +
    btn('down:' + id, '↓', '', i === working.length - 1) +
    '</div></div>'
  )
}
function galleryHome() {
  return (
    '<h2>Віджети</h2>' +
    list(
      Object.keys(catalog).filter((id) => !working.some((w) => w.id === id)),
      (id) => btn('add:' + id, glyph(catalog[id][1]) + catalog[id][0] + ' +', 'wide')
    ) +
    (!Object.keys(catalog).some((id) => !working.some((w) => w.id === id)) ? '<p>Усі віджети додано</p>' : '')
  )
}
function homeView() {
  const bar =
    editing && previewHome
      ? btn('previewHome', '‹ Редагувати') + btn('saveHome', 'Готово')
      : editing
        ? btn('cancelHome', 'Скасувати') + btn('galleryHome', '+ Віджет') + btn('saveHome', 'Готово')
        : '<b>' +
          icon(factions[faction][9]) +
          factions[faction][0] +
          ' · ' +
          (preview ? 'Демо' : esc(s.name)) +
          '</b>' +
          btn('customize', glyph('settings') + 'Змінити')
  return (
    '<div class="workbench"><div class="homeBar">' +
    bar +
    '</div>' +
    actions() +
    (editing && !previewHome
      ? '<div class="arrange">' +
        btn('previewHome', 'Переглянути макет ›', 'previewLayout') +
        list(working, manager) +
        btn('restoreHome', 'Як у фракції', 'wide') +
        '</div>'
      : '<div class="deck" ' +
        (editing ? 'inert' : '') +
        '>' +
        list(
          layout(),
          (w) => '<div class="slot sz' + w.size + '" data-kind="' + w.id + '">' + face(w) + '</div>'
        ) +
        '</div>' +
        (!layout().length ? btn('customize', 'Додати віджети', 'wide') : '')) +
    '</div>'
  )
}
function moveWidget(a, b) {
  if (a < 0 || b < 0 || b >= working.length || a === b) return
  working.splice(b, 0, working.splice(a, 1)[0])
}
function homeAction(a, v) {
  if (a === 'customize') {
    if (!s.online || s.dead || s.ended) return true
    document.body.classList.remove('choose', 'open')
    go('Стан')
    previewHome = false
    working = layout().map((w) => ({ ...w }))
    editing = true
    return true
  }
  if (a === 'turn' && !editing) {
    const w = layout().find((t) => t.id === v)
    if (w) {
      const slot = area.querySelector('[data-kind="' + v + '"]')
      if (slot && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const before = slot.firstElementChild.cloneNode(true),
          rect = slot.getBoundingClientRect()
        before.inert = true
        Object.assign(before.style, {
          position: 'fixed',
          pointerEvents: 'none',
          left: rect.left + 'px',
          top: rect.top + 'px',
          width: rect.width + 'px',
          height: rect.height + 'px',
          zIndex: 12
        })
        const layer = document.createElement('div')
        layer.className = 'workbench'
        layer.append(before)
        $('#phone').append(layer)
        const out = {
          ghost: 'perspective(650px) rotateY(-88deg)',
          free: 'perspective(600px) rotateX(85deg)',
          chem: 'scaleY(.06)',
          bandit: 'translateX(15%) skew(8deg)'
        }[faction]
        before
          .animate([{ transform: 'none' }, { transform: out, opacity: 0 }], {
            duration: 115,
            easing: 'ease-in'
          })
          .finished.finally(() => layer.remove())
      }
      currentSides[faction + v] = !flipped(w)
    }
    return true
  }
  return editHome(a, v)
}
function editHome(a, v) {
  if (!editing) return false
  const i = working.findIndex((t) => t.id === v),
    w = working[i]
  switch (a) {
    case 'previewHome':
      previewHome = !previewHome
      area.scrollTop = 0
      break
    case 'cancelHome':
      editing = false
      break
    case 'saveHome':
      layouts[faction] = working
      editing = false
      for (const id of Object.keys(catalog)) delete currentSides[faction + id]
      try {
        localStorage.setItem(layoutKey, JSON.stringify(layouts))
      } catch {
        flash('Макет діє до закриття')
      }
      break
    case 'restoreHome':
      working = factory()
      break
    case 'galleryHome':
      sheet = 'gallery'
      expanded = true
      $('#drawer').scrollTop = 0
      break
    case 'add':
      if (!w) working.push({ id: v, size: v === 'orders' ? 2 : 1, back: false })
      sheet = ''
      break
    case 'remove':
      working.splice(i, 1)
      break
    case 'turn':
      w.back = !w.back
      break
    case 'size':
      w.size = (w.size % 3) + 1
      break
    case 'up':
      moveWidget(i, i - 1)
      break
    case 'down':
      moveWidget(i, i + 1)
      break
    case 'grip':
      break
    default:
      return false
  }
  return true
}
function afterHome(action) {
  const [a, id] = action.split(':')
  const el = document.querySelector('article [data-kind="' + CSS.escape(id || '') + '"]')
  if (a === 'turn' && el && !editing && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const transform = {
      ghost: 'perspective(650px) rotateY(88deg)',
      chem: 'scaleY(.06)',
      bandit: 'translateX(-15%) skew(-8deg)',
      free: 'perspective(600px) rotateX(-85deg)'
    }[faction]
    el.animate(
      [
        { transform, opacity: 0 },
        { transform: 'none', opacity: 1 }
      ],
      { duration: 145, delay: 110, fill: 'backwards', easing: 'ease-out' }
    )
  }
  if (['add', 'up', 'down'].includes(a)) el?.scrollIntoView({ block: 'nearest' })
  if (['cancelHome', 'saveHome', 'restoreHome'].includes(a)) $('article').scrollTop = 0
}
const area = $('article')
area.addEventListener('contextmenu', (e) => {
  if (e.target.closest('.workbench')) e.preventDefault()
})
area.addEventListener('pointerdown', (e) => {
  if (e.button || !e.isPrimary || !e.target.closest('.workbench')) return
  const grip = e.target.closest('.grip')
  if (grip) {
    grabbing = { from: working.findIndex((w) => w.id === grip.dataset.a.split(':')[1]), id: e.pointerId }
    grip.setPointerCapture(e.pointerId)
    return
  }
  if (editing || e.target.closest('.micButton')) return
  held = {
    x: e.clientX,
    y: e.clientY,
    timer: setTimeout(() => {
      if (!held || page !== 'Стан' || surface || sheet) return
      swiped = true
      const id = e.target.closest('.slot')?.dataset.kind
      homeAction('customize')
      render()
      if (id) afterHome('add:' + id)
    }, 550)
  }
})
function stopHold() {
  clearTimeout(held?.timer)
  held = null
}
window.addEventListener('pointermove', (e) => {
  if (held && Math.hypot(e.clientX - held.x, e.clientY - held.y) > 8) stopHold()
  if (!grabbing) return
  const box = area.getBoundingClientRect()
  if (e.clientY > box.bottom - 40) area.scrollTop += 12
  if (e.clientY < box.top + 85) area.scrollTop -= 12
  const to = document.elementFromPoint(e.clientX, e.clientY)?.closest('.manage')
  for (const el of area.querySelectorAll('.manage')) el.classList.toggle('landing', el === to)
  grabbing.to = to ? working.findIndex((w) => w.id === to.dataset.kind) : -1
})
for (const type of ['pointercancel', 'pointerup'])
  window.addEventListener(type, (e) => {
    stopHold()
    if (swiped) setTimeout(() => (swiped = false), 100)
    if (!grabbing) return
    if (type === 'pointerup' && grabbing.to >= 0) moveWidget(grabbing.from, grabbing.to)
    grabbing = null
    area.querySelector('.landing')?.classList.remove('landing')
    render()
  })
