import { twoFaces } from './views/history.js'
import { layout } from './views/layout.js'

function blocksShortcut(e, modal) {
  return (
    e.defaultPrevented ||
    e.repeat ||
    e.isComposing ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    modal.open ||
    e.target.isContentEditable ||
    e.target.closest('input,textarea,select,aside,header,[role="textbox"]') ||
    document.querySelector('[role="dialog"]:not([hidden]),[aria-modal="true"]:not(dialog):not([hidden])') ||
    document.body.matches('.sectorDead,.retiredPilot,.lab,.sim')
  )
}
export function bindGestures({ read, screen, modal, $, dock, readModel, action, go, dismiss, demoScanner }) {
  let sound
  let start,
    press,
    skip = false,
    slide
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#pilotPanel,#pilotStrip')) {
      start = null
      return
    }
    skip = false
    const row = e.target.closest('[data-swipe]')
    if (row && e.isPrimary && e.button === 0) {
      slide = { row, id: e.pointerId, x: e.clientX, y: e.clientY }
      start = null
      return
    }
    if (!e.target.closest('section') || modal.open || e.target.closest('.viewport,input,textarea,select'))
      return
    start = [
      e.clientX,
      e.clientY,
      e.target.closest('#bar,.tile,nav,.feed,.ticket')?.className || e.target.closest('#bar,nav')?.tagName,
      e.target.closest('[data-tile]')?.dataset.tile,
      e.target.closest('#bar,nav')?.id
    ]
    if (e.target.closest('.tile,.status,.assignment'))
      press = setTimeout(() => {
        skip = true
        action('edit')
      }, 650)
  })
  document.onpointermove = (e) => {
    if (slide && slide.id === e.pointerId) {
      const { row, x, y } = slide,
        dx = e.clientX - x
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - y) * 1.5) {
        row.setPointerCapture(e.pointerId)
        row.style.transform = 'translateX(' + dx + 'px)'
        row.style.opacity = Math.max(0.25, 1 - Math.abs(dx) / row.offsetWidth)
      }
    }
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10) clearTimeout(press)
  }
  document.onpointercancel = () => {
    if (slide) {
      slide.row.style.transform = ''
      slide.row.style.opacity = ''
      slide = null
    }
    start = null
    clearTimeout(press)
  }
  function finishSlide(e) {
    const { row, x, y } = slide,
      dx = Math.abs(e.clientX - x)
    document.onpointercancel(e)
    if (dx > 10) skip = true
    if (dx > 56 && dx > Math.abs(e.clientY - y) * 1.5) action('ack:' + row.dataset.swipe)
    return
  }
  document.onpointerup = (e) => {
    const { p, page, trail, tactical } = read()
    if (slide && slide.id === e.pointerId) return finishSlide(e)
    clearTimeout(press)
    if (!start) return
    const dx = e.clientX - start[0],
      dy = e.clientY - start[1],
      [, , area, key, bar] = start
    start = null
    function handleSwipe() {
      if (skip || modal.open || p.dead || p.ended || p.closed || !p.started) return
      if (bar === 'bar' && dy > 55 && dy > Math.abs(dx) * 1.5) {
        skip = true
        return action('notices')
      }
      const nav = dock(tactical)
      if (area === 'NAV' && dy < -55 && -dy > Math.abs(dx) * 1.5) {
        skip = true
        return go('Модулі')
      }
      if (
        Math.abs(dx) > 60 &&
        Math.abs(dx) > Math.abs(dy) * 2 &&
        !modal.open &&
        !p.dead &&
        !p.ended &&
        !p.closed
      ) {
        skip = true
        function navigateSwipe() {
          if (key && key !== 'goal') {
            const size = layout(readModel()).sizes[key]
            return !twoFaces(readModel(), key, size) || size === 3 ? undefined : action('flip:' + key)
          }
          if (area === 'NAV')
            return go(nav[(Math.max(0, nav.indexOf(page)) + (dx < 0 ? 1 : nav.length - 1)) % nav.length])
          if (page === 'Стан' && dx > 0 && !key && document.body.matches('.liveSector:not(.playing)'))
            return go('Профіль')
          if (page === 'Сканер' && demoScanner() && e.target.closest('article'))
            return action(dx < 0 ? 'nextCode' : 'prevCode')
          if (!nav.includes(page)) {
            if (dx > 0 && trail.length) dismiss()
            return
          }
          go(nav[(Math.max(0, nav.indexOf(page)) + (dx < 0 ? 1 : nav.length - 1)) % nav.length])
        }
        return navigateSwipe()
      }
    }
    return handleSwipe()
  }
  document.onclick = (e) => {
    if (skip && e.detail) {
      skip = false
      return
    }
    const cmd = e.target.closest('[data-do]')?.dataset.do
    if (!cmd) return
    if (read().p.sound && window.AudioContext) {
      sound ??= new AudioContext()
      const o = sound.createOscillator(),
        g = sound.createGain()
      g.gain.value = 0.025
      o.connect(g).connect(sound.destination)
      o.start()
      o.stop(sound.currentTime + 0.035)
    }
    action(cmd)
  }

  bindKeyboard({ modal, read, dock, $, go, action, dismiss })
}

function bindKeyboard({ modal, read, dock, $, go, action, dismiss }) {
  function switchDock(e, modal, read, dock, $, go) {
    if (blocksShortcut(e, modal)) return
    const { p, tactical } = read()
    if (!p.started || p.dead || p.closed || p.ended) return
    const pages = dock(tactical)
    const index = pages.indexOf($('nav .active')?.dataset.do?.slice(3))
    if (index < 0 || !$('nav').offsetWidth) return
    e.preventDefault()
    return go(pages[(index + (e.code === 'KeyQ' ? -1 : 1) + pages.length) % pages.length])
  }
  document.onkeydown = (e) => {
    if (e.target.closest('.scenarioPicker')) return
    if (e.code === 'KeyQ' || e.code === 'KeyE') {
      return switchDock(e, modal, read, dock, $, go)
    }
    if (e.key === 'Enter' && e.target.matches('.moneyForm input')) {
      e.preventDefault()
      if (e.target.id === 'price') $('#reason').focus()
      else e.target.blur()
      return
    }
    if (e.key === 'Enter' && e.target.id === 'manualCode') {
      e.preventDefault()
      return action('submitCode')
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      dismiss()
    }
    if (e.key === 'Tab' && modal.open) {
      const nodes = [...modal.querySelectorAll('button,input,select,textarea,a[href]')].filter(
        (el) => el.offsetWidth && !el.disabled
      )
      if (document.activeElement === (e.shiftKey ? nodes[0] : nodes.at(-1))) {
        e.preventDefault()
        ;(e.shiftKey ? nodes.at(-1) : nodes[0]).focus()
      }
    }
  }
}
