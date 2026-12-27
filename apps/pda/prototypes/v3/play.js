let pinching = false
const activeOrders = () => Array.from(quests.keys()).filter((i) => s.progress[i] >= 0 && !done(i))
function pager(action, index, count) {
  if (count < 2) return ''
  return (
    '<div class="pager">' +
    control(action + ':-1', 'Попереднє завдання', '‹') +
    '<span>' +
    (action === 'follow' ? 'Активні' : 'Завдання') +
    ' · ' +
    (index + 1) +
    ' / ' +
    count +
    '</span>' +
    control(action + ':1', 'Наступне завдання', '›') +
    '</div>'
  )
}
function questPager() {
  const ids = activeOrders()
  return pager('follow', ids.indexOf(s.track), ids.length)
}
function gestureHelp() {
  return '<div class="guide"><b>Жести · миша або дотик</b><p>↔ Картка місії — змінити ціль<br>↔ Журнал — гортати розділи<br>↔ Нижня панель — змінити екран<br>↓ Верхня панель — сповіщення<br>↕ Шторка — розгорнути чи закрити</p><p>Мапа · два пальці або колесо<br>Клавіатура · ← → та Esc</p></div>'
}
function quickDemo() {
  return (
    '<p>Демо без збереження</p>' +
    grid(
      btn('live:next', 'Крок місії', '', !mission().active || s.dead || !s.online || s.ended) +
        btn('live:alarm', 'Тривога', '', !!s.storm || s.dead || s.ended) +
        btn('live:wallet', 'Гаманець', '', s.dead || !s.online || s.ended) +
        btn('live:gear', 'Спорядження', '', s.dead || !s.online || s.ended)
    ) +
    '<p></p>'
  )
}
function playAction(a, v) {
  if (a === 'live') {
    if (s.dead || s.ended || (!s.online && v !== 'alarm')) return true
    document.body.classList.remove('open')
    if (v === 'next') {
      const msg = dispatch('step', String(s.track))
      go('Стан')
      if (msg) flash(msg)
    } else if (v === 'alarm' && !s.storm) {
      dispatch('storm')
      if (!timer) act('run')
      go('Стан')
    } else go(v === 'wallet' ? 'Гроші' : 'Спорядження')
    return true
  }
  if (a === 'follow' || a === 'browse') {
    const ids = activeOrders(),
      shift = (index, n) => (index + Number(v) + n) % n
    if (a === 'follow' && ids.length) s.track = ids[shift(ids.indexOf(s.track), ids.length)]
    if (a === 'browse') {
      orderIndex = shift(orderIndex, quests.length)
      $('#drawer').scrollTop = 0
    }
    return true
  }
  return false
}
if (playground) {
  document.documentElement.setAttribute('data-playground', '')
  document.title = 'М.А.Р.С. · Інтерактивний полігон'
  let gesture,
    blockUntil = 0
  const fingers = new Map(),
    motion = () => !matchMedia('(prefers-reduced-motion: reduce)').matches
  const distance = () => {
    const [a, b] = fingers.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  let startDistance, startZoom
  const horizontal = (el, d) => {
    if (el.closest('.passPreview')) return ['cycle', d]
    if (mode !== 'play') return
    if (el.closest('.carousel')) return ['nextSuit', d]
    if (sheet) return sheet === 'order' ? ['browse', d] : null
    if (surface) return ['surface', ((surface - 1 + d + 4) % 4) + 1]
    if (el.closest('.passCard')) return ['account']
    if (el.closest('.target,.pager') && activeOrders().length > 1) return ['follow', d]
    if (el.closest('nav')) {
      return ['go', tabs[(Math.max(0, tabs.indexOf(page)) + d + tabs.length) % tabs.length]]
    }
    if (page === 'Журнал') {
      const sections = ['Завдання', 'Знахідки', 'Нотатки', 'Події']
      const dest = sections[sections.indexOf(section) + d]
      if (dest) return ['section', dest]
      if (d > 0) return
    }
    if (!['Мапа', 'Журнал', 'Стан'].includes(page)) return d < 0 ? ['go', 'Стан'] : null
    const next = ['Мапа', 'Стан', 'Журнал'][['Мапа', 'Стан', 'Журнал'].indexOf(page) + d]
    if (next) return ['go', next]
  }
  function perform(action, d) {
    if (!action) return
    const msg = dispatch(action[0], String(action[1] ?? ''))
    render()
    if (msg) flash(msg)
    const el = sheet
      ? $('#drawer .pageBody')
      : surface
        ? $('#system')
        : action[0] === 'follow'
          ? $('.target')
          : $('article')
    if (el && motion())
      el.animate(
        [
          { opacity: 0.55, transform: 'translateX(' + d * 34 + 'px)' },
          { opacity: 1, transform: 'none' }
        ],
        { duration: 200, easing: 'ease-out' }
      )
  }
  function clearDrag() {
    if (gesture?.panel) gesture.panel.style.removeProperty('translate')
    gesture = null
  }
  rigView.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    const el = e.target
    if (el.closest('.plane')) {
      fingers.set(e.pointerId, e)
      if (fingers.size === 2) {
        pinching = true
        drag = null
        startDistance = distance() || 1
        startZoom = zoom
      }
      return
    }
    if (!e.isPrimary || el.closest('input,textarea,.terrain,.scanbody,select,.track')) return
    if (sheet && !el.closest('#drawer')) return
    const handle = el.closest('.pull')
    const panel = handle
      ? $('#drawer')
      : el.closest('.target,.passCard,.carousel,.passPreview') ||
        (sheet ? $('#drawer .pageBody') : surface ? $('#system') : $('article .pageBody'))
    gesture = {
      id: e.pointerId,
      el,
      x: e.clientX,
      y: e.clientY,
      handle,
      panel,
      from: page,
      layer: surface,
      drawer: sheet
    }
  })
  window.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) {
      fingers.set(e.pointerId, e)
      if (pinching && fingers.size === 2) {
        zoom = Math.max(1, Math.min(3, (startZoom * distance()) / startDistance))
        transformPlane()
        ignoreUntil = performance.now() + 300
      }
      return
    }
    const g = gesture
    if (!g || g.id !== e.pointerId) return
    const x = e.clientX - g.x,
      y = e.clientY - g.y
    if (Math.hypot(x, y) < 9) return
    if (!g.axis) {
      g.axis = Math.abs(x) > Math.abs(y) * 1.35 ? 'x' : 'y'
      rigView.setPointerCapture(e.pointerId)
    }
    if (g.panel && motion()) {
      if (g.axis === 'x' && horizontal(g.el, x < 0 ? 1 : -1))
        g.panel.style.translate = Math.max(-70, Math.min(70, x * 0.45)) + 'px 0'
      if (g.axis === 'y' && g.handle) g.panel.style.translate = '0 ' + Math.max(-30, y * 0.65) + 'px'
    }
  })
  function finishVerticalGesture(g, y) {
    if (g.axis === 'y' && Math.abs(y) > 46) {
      if (g.handle) {
        if (y > 0 || !expanded) perform([y > 0 ? 'dismiss' : 'expand'], 0)
      } else if (!sheet && mode === 'play') {
        if (y > 0 && (g.el.closest('#top') || (surface === 2 && !$('#system').scrollTop)))
          perform(['surface', 3], 0)
        if (y < 0 && surface === 1) perform(['surface', 2], 0)
        if (y < 0 && surface === 3 && g.el.closest('#system>.line')) perform(['surface', 0], 0)
      }
    }
  }
  function end(e) {
    if (fingers.delete(e.pointerId) && !fingers.size) pinching = false
    const g = gesture
    if (!g || g.id !== e.pointerId) return
    clearDrag()
    if (e.type === 'pointercancel' || !g.axis) return
    blockUntil = performance.now() + 260
    if (page !== g.from || sheet !== g.drawer || surface !== g.layer) return
    const x = e.clientX - g.x,
      y = e.clientY - g.y,
      d = x < 0 ? 1 : -1
    if (g.axis === 'x' && Math.abs(x) > 46) perform(horizontal(g.el, d), d)
    finishVerticalGesture(g, y)
  }
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
  rigView.addEventListener(
    'click',
    (e) => {
      if (e.detail && performance.now() < blockUntil) {
        e.preventDefault()
        e.stopImmediatePropagation()
      }
    },
    true
  )
  rigView.addEventListener(
    'pointerdown',
    () => {
      blockUntil = 0
    },
    true
  )
  rigView.addEventListener(
    'wheel',
    (e) => {
      if (!e.target.closest('.plane') || e.ctrlKey) return
      e.preventDefault()
      perform(['zoom', e.deltaY < 0 ? 1 : -1], 0)
    },
    { passive: false }
  )
  document.addEventListener('keydown', (e) => {
    if (
      !['ArrowLeft', 'ArrowRight'].includes(e.key) ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      e.target.closest('textarea,input,select,aside,#choices')
    )
      return
    const d = e.key === 'ArrowLeft' ? -1 : 1
    e.preventDefault()
    perform(
      horizontal(
        sheet
          ? $('#drawer .carousel') || $('#drawer')
          : surface
            ? $('#system')
            : $('.target,.passCard') || $('article'),
        d
      ),
      d
    )
  })
}
