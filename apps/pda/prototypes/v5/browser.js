import { createPlayback, stopPlayers, player } from './audio.js'
import { bindCamera } from './camera.js'
import { b, title } from './views/controls.js'

function labelSheet(modal, kind, manual, $) {
  const exit = modal.querySelector('.close')
  if (kind === 'confirm') exit.textContent = 'Скасувати'
  exit.setAttribute('aria-label', kind === 'confirm' ? 'Скасувати' : 'Закрити')
  modal.setAttribute(
    'aria-label',
    manual ? 'Ввести код' : modal.querySelector('h2,h1,.entityPreview strong')?.textContent || 'КПК'
  )
  modal.oninput = manual ? null : () => modal.querySelector('#msg')?.remove()
  if (manual) {
    modal.querySelector('.sheetHead').insertAdjacentHTML('beforeend', '<span id="msg" role="status"></span>')
    $('#manualCode').oninput = () => {
      $('#msg').textContent = ''
    }
  }
}
export function bindBrowser({ $, screen, modal, pilot, read, dispatch }) {
  const connectPlayers = createPlayback()
  if (pilot)
    document.addEventListener('pilot-award', (event) => {
      if (!modal.open && typeof event.detail === 'string') toast(event.detail)
    })
  if (pilot)
    document.addEventListener('pilot-recording', (event) => {
      const root = event.target
      if (!root.matches('#pilotPanel .fieldRecording') || !/^(blob:|data:audio\/)/.test(event.detail)) return
      root.innerHTML = player()
      root.querySelector('audio').src = event.detail
      connectPlayers(toast)
    })
  const interactions = {}
  const { camera, stopCamera, takePortrait } = bindCamera({ $, presentSheet, close, dispatch })
  const action = (cmd) => dispatch('action', cmd)
  const goBack = () => dispatch('back')

  const { toast } = makeToast({ $, modal })

  const { moveNotices } = bindWidgetDrag({ interactions, modal, $, dispatch })
  screen.tabIndex = -1

  const { refocus } = makeRefocus({ modal, screen })
  let origin, oldScroll
  const shade = $('#shade')
  function block(on) {
    for (const el of document.querySelectorAll('#bar,article,nav,aside,body>header')) el.inert = on
    shade.hidden = !on
  }
  function close() {
    cancelRetirement()
    stopCamera()
    if (!modal.open) return
    interactions.dragWidget = null
    stopPlayers(modal)
    interactions.noticeMotion?.cancel()
    interactions.noticeMotion = interactions.noticeTouch = null
    modal.close()
    modal.innerHTML = ''
    block(false)
    $('#phone').style.removeProperty('--entry-rail')
    modal.style.transform = ''
    interactions.drag = null
    if (origin?.isConnected) origin.focus({ preventScroll: true })
    screen.scrollTop = oldScroll
    queueMicrotask(syncHistory)
  }

  const { actionSheet, detailSheet, inputSheet, confirmSheet } = sheetCommands({ presentSheet })
  function presentSheet(kind, html, full = false) {
    const manual = kind === 'manual',
      overlay = kind === 'notifications'
    full = full || manual || kind === 'qr' || kind === 'camera'
    stopPlayers(screen)
    close()
    origin = document.activeElement
    oldScroll = screen.scrollTop
    $('output').hidden = true
    if (manual) $('#phone').style.setProperty('--entry-rail', $('#case').offsetHeight + 'px')
    modal.dataset.flow = kind
    modal.className = overlay ? 'notificationOverlay' : manual ? 'fullpage codeEntry' : full ? 'fullpage' : ''
    modal.innerHTML =
      '<div class="sheetHead">' +
      (full || overlay
        ? ''
        : '<button class="handle" aria-label="Змінити висоту" data-do="expand"></button>') +
      b('close', full ? '‹ Назад' : '×', 'close') +
      '</div><div class="sheetBody">' +
      html +
      '</div>'
    labelSheet(modal, kind, manual, $)
    for (const a of screen.querySelectorAll('audio')) a.pause()
    connectPlayers(toast)
    block(true)
    modal.show()
    if (!manual) modal.querySelector('.close').focus({ preventScroll: true })
    queueMicrotask(syncHistory)
  }

  bindModalGestures({ modal, interactions, action, shade })

  const { syncHistory, dismiss } = bindHistory({ modal, read, pilot, action, goBack })
  window.visualViewport?.addEventListener('resize', () => {
    if (visualViewport.scale === 1) document.body.style.setProperty('--view', visualViewport.height + 'px')
    if (modal.open && !modal.classList.contains('codeEntry'))
      document.activeElement.scrollIntoView({ block: 'nearest' })
  })

  const { cancelRetirement, holding, onRelease } = bindRetirementCancel()
  const { field, readAmount, exportData, demoScanner } = browserFields({ pilot, $ })
  document.onvisibilitychange = () => {
    if (document.hidden && $('#capture')) {
      stopCamera()
      if ($('#portrait')) $('#capture').remove()
      else close()
    }
  }
  return Object.freeze({
    connectPlayers,
    storageWarning(failed) {
      const warning = $('#storageWarning')
      if (failed && !warning) {
        const node = document.createElement('div')
        node.id = 'storageWarning'
        node.setAttribute('role', 'alert')
        node.textContent = 'Зміни не збережено. Перевірте доступ і вільне місце.'
        $('#bar').after(node)
      } else if (!failed) warning?.remove()
    },
    actionSheet,
    detailSheet,
    inputSheet,
    confirmSheet,
    presentSheet,
    close,
    toast,
    moveNotices,
    syncHistory,
    dismiss,
    refocus,
    camera,
    takePortrait,
    field,
    readAmount,
    exportData,
    demoScanner,
    hideLab() {
      document.body.classList.remove('lab')
    },
    applyLayoutMode(tactical) {
      document.body.classList.toggle('tactical', tactical)
      document.body.classList.toggle('instruments', tactical)
    },
    finishDrag() {
      const active = !!interactions.dragWidget
      interactions.dragWidget = null
      return active
    },
    isCurrentMotion: (motion) => motion === interactions.noticeMotion,
    cancelRetirement,
    holding,
    onRelease
  })
}

function sheetCommands({ presentSheet }) {
  function actionSheet(html) {
    presentSheet('actions', html)
  }
  function detailSheet(html, full = false) {
    presentSheet('detail', html, full)
  }
  function inputSheet(html, full = false) {
    presentSheet('input', html, full)
  }
  function confirmSheet(heading, context, action, label, danger = false, art = '') {
    presentSheet(
      'confirm',
      '<div class="reviewFlow' +
        (danger ? ' consequential' : '') +
        '">' +
        art +
        title(heading) +
        context +
        b(action, label, 'primary') +
        '</div>'
    )
  }
  return { actionSheet, detailSheet, inputSheet, confirmSheet }
}
function bindHistory({ modal, read, pilot, action, goBack }) {
  history.scrollRestoration = 'manual'
  const inPanel = () => document.body.matches('.lab,.sim')
  let returning = false
  function syncHistory() {
    if (returning) return
    const nested = modal.open || inPanel() || read().trail.length || pilot?.opened()
    if (nested && !history.state?.pda) history.pushState({ pda: true }, '')
    else if (!nested && history.state?.pda) {
      returning = true
      history.back()
    }
  }
  function dismiss() {
    const sheet = document.querySelector('#pilotPanel dialog[open]')
    const record = document.querySelector('#pilotPanel [data-record][open]')
    if (sheet) sheet.dispatchEvent(new Event('cancel', { cancelable: true }))
    else if (record) record.open = false
    else if (modal.open) action('close')
    else if (pilot?.opened()) pilot.back()
    else if (inPanel()) document.body.classList.remove('lab', 'sim')
    else if (read().trail.length) goBack()
    queueMicrotask(syncHistory)
  }
  window.onpopstate = () => {
    if (returning) {
      returning = false
      syncHistory()
    } else dismiss()
  }
  return { syncHistory, dismiss }
}
function browserFields({ pilot, $ }) {
  function readAmount(id) {
    const raw = field(id)
    return /^[0-9]+$/.test(raw) ? Number(raw) : NaN
  }
  const demoScanner = () =>
    pilot?.simulating || (!matchMedia('(display-mode: standalone)').matches && !navigator.standalone)
  function field(id) {
    return $('#' + id)?.value.trim() || ''
  }
  function exportData(data, name) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    a.download = 'MARS-' + name + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  return { field, readAmount, exportData, demoScanner }
}

function makeToast({ $, modal }) {
  let timeout
  function toast(t) {
    const x = $('output')
    if (modal.open) {
      let msg = $('#msg')
      if (!msg) {
        msg = document.createElement('p')
        msg.id = 'msg'
        msg.setAttribute('role', 'alert')
        $('.sheetBody').prepend(msg)
        $('.sheetBody').scrollTop = 0
      }
      msg.textContent = t
      return
    }
    x.hidden = false
    x.textContent = t
    clearTimeout(timeout)
    timeout = setTimeout(() => (x.hidden = true), 2600)
  }
  return { toast }
}
function bindWidgetDrag({ interactions, modal, $, dispatch }) {
  function moveNotices(out) {
    interactions.noticeMotion?.cancel()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const top = 'translateY(-' + (modal.offsetTop + modal.offsetHeight + 8) + 'px)'
    interactions.noticeMotion = modal.animate(
      { transform: out ? ['none', top] : [top, 'none'] },
      { duration: out ? 190 : 260, easing: out ? 'ease-in' : 'cubic-bezier(.2,.75,.2,1)' }
    )
    return interactions.noticeMotion
  }
  modal.addEventListener('pointerdown', (e) => {
    const grip = e.target.closest('.grip')
    if (!grip) return
    modal.setPointerCapture(e.pointerId)
    interactions.dragWidget = grip.closest('[data-order]')
    interactions.dragWidget.classList.add('held')
  })
  modal.addEventListener('pointermove', (e) => {
    if (!interactions.dragWidget) return
    const box = $('.sheetBody'),
      r = box.getBoundingClientRect()
    if (e.clientY < r.top + 55) box.scrollTop -= 12
    if (e.clientY > r.bottom - 55) box.scrollTop += 12
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-order]')
    if (over && over !== interactions.dragWidget)
      over[
        over.getBoundingClientRect().top > interactions.dragWidget.getBoundingClientRect().top
          ? 'after'
          : 'before'
      ](interactions.dragWidget)
  })
  modal.addEventListener('pointerup', (e) => dispatch('drop', e.type))
  modal.addEventListener('pointercancel', (e) => dispatch('drop', e.type))
  return { moveNotices }
}
function makeRefocus({ modal, screen }) {
  function refocus(cmd) {
    if (!cmd) return
    const target = [...document.querySelectorAll('#phone [data-do]')].find(
      (el) => el.dataset.do === cmd && !modal.contains(el)
    )
    ;(target || screen).focus({ preventScroll: true })
  }
  return { refocus }
}
function bindModalGestures({ modal, interactions, action, shade }) {
  const glass = modal.parentElement
  glass.addEventListener(
    'touchstart',
    (e) => {
      interactions.noticeTouch = null
      if (!modal.open || !modal.classList.contains('notificationOverlay') || e.touches.length !== 1) return
      const body = e.target.closest('.sheetBody')
      if (body && body.scrollTop + body.clientHeight < body.scrollHeight - 1) return
      interactions.noticeTouch = e.touches[0]
    },
    { passive: true }
  )
  glass.addEventListener('touchcancel', () => (interactions.noticeTouch = null))
  glass.addEventListener(
    'touchend',
    (e) => {
      if (!interactions.noticeTouch) return
      const end = e.changedTouches[0],
        dy = interactions.noticeTouch.clientY - end.clientY,
        dx = Math.abs(end.clientX - interactions.noticeTouch.clientX)
      interactions.noticeTouch = null
      if (dy > 52 && dy > dx * 1.5) {
        if (e.cancelable) e.preventDefault()
        action('close')
      }
    },
    { passive: false }
  )
  shade.onclick = () => action('close')
  modal.onpointerdown = (e) => {
    if (!e.target.closest('.handle')) return
    interactions.drag = e.clientY
    e.target.setPointerCapture(e.pointerId)
  }
  modal.onpointermove = (e) => {
    if (interactions.drag != null)
      modal.style.transform = 'translateY(' + Math.max(0, e.clientY - interactions.drag) + 'px)'
  }
  modal.onpointercancel = () => {
    interactions.drag = null
    modal.style.transform = ''
  }
  modal.onpointerup = (e) => {
    if (interactions.drag == null) return
    const dy = e.clientY - interactions.drag
    modal.onpointercancel()
    if (Math.abs(dy) < 12) return
    e.target.addEventListener('click', (ev) => ev.stopPropagation(), { once: true })
    if (dy > 55) action('close')
    else if (dy < 0) modal.classList.add('expanded')
  }
}
function bindRetirementCancel() {
  let holdCancel
  function cancelRetirement() {
    holdCancel?.()
    holdCancel = null
  }
  window.addEventListener('blur', cancelRetirement)
  document.addEventListener('visibilitychange', cancelRetirement)

  return {
    cancelRetirement,
    holding: () => !!holdCancel,
    onRelease: (cancel) => {
      holdCancel = cancel
    }
  }
}
