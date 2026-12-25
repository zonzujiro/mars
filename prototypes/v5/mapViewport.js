export function bindMap(screen, isTactical, place, move) {
  let grid = false,
    compass = false,
    heading,
    seen = 0,
    bounds
  function point(land, x, y) {
    const r = land.getBoundingClientRect()
    return [(x - r.left) / r.width, (y - r.top) / r.height].map((n) =>
      (Math.max(0, Math.min(1, n)) * 100).toFixed(3)
    )
  }
  function layout(v) {
    const lines = v.querySelector('.mapGrid')
    if (!lines) return
    lines.style.display = grid ? 'block' : 'none'
    refresh(v)
  }
  function refresh(v) {
    const label = v?.parentElement.querySelector('.mapReadout')
    if (!label) return
    const bits = []
    if (grid) {
      const [w, s, e, n] = bounds || []
      const cols = bounds ? ((e - w) * 111195 * Math.cos(((n + s) * Math.PI) / 360)) / 50 : 10
      const rows = bounds ? ((n - s) * 111195) / 50 : 15
      const [x, y] = aim(v)
      v.style.setProperty('--cells', 100 / cols + '% ' + 100 / rows + '%')
      let col = Math.min(Math.ceil(cols) - 1, Math.floor(x * cols)),
        name = ''
      const letters = 'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЮЯ'
      while (col >= 0) {
        name = letters[col % letters.length] + name
        col = Math.floor(col / letters.length) - 1
      }
      bits.push(
        name +
          String(Math.min(Math.ceil(rows), Math.floor(y * rows) + 1)).padStart(2, '0') +
          (bounds ? ' · 50 м' : ' · умовна')
      )
    }
    if (compass) bits.push(Date.now() - seen < 3000 ? 'Курс ' + heading + '°' : 'Компас · немає даних')
    label.hidden = !bits.length
    label.textContent = bits.join(' · ')
  }
  const orientation = (e) => {
    const value = e.webkitCompassHeading ?? (e.absolute && e.alpha !== null ? 360 - e.alpha : NaN)
    if (Number.isFinite(value)) {
      heading = Math.round(value + (window.screen.orientation?.angle || 0) + 360) % 360
      seen = Date.now()
    }
  }
  let compassTimer
  async function configure(cmd, data) {
    const view = screen.querySelector('.viewport')
    if (!view) return
    if (cmd === 'gridMap') {
      grid = !grid
      bounds = data?.bounds
    }
    if (cmd === 'compassMap') {
      compass = !compass
      if (compass) {
        try {
          await window.DeviceOrientationEvent?.requestPermission?.()
        } catch {}
      }
      for (const t of ['deviceorientation', 'deviceorientationabsolute'])
        window[compass ? 'addEventListener' : 'removeEventListener'](t, orientation)
      clearInterval(compassTimer)
      if (compass) compassTimer = setInterval(() => refresh(screen.querySelector('.viewport')), 400)
    }
    layout(view)
  }

  let zoom = 1
  let fieldCenter = [0.5, 0.5]
  const mapMoved = (v) => v.scrollLeft !== v.initialLeft || v.scrollTop !== v.initialTop
  // Half a viewport of space around the terrain lets even the edges reach the sight.
  function aim(view) {
    const land = view.querySelector('.land')
    return [view.scrollLeft / land.offsetWidth, view.scrollTop / land.offsetHeight].map((n) =>
      Math.min(1, Math.max(0, n))
    )
  }
  function restoreFieldCenter(view) {
    const land = view.querySelector('.land')
    const [x, y] = fieldCenter
    layout(view)
    view.scrollTo(x * land.offsetWidth, y * land.offsetHeight)
    refresh(view)
    view.initialLeft = view.scrollLeft
    view.initialTop = view.scrollTop
    view.mapWidth = view.clientWidth
    view.mapHeight = view.clientHeight
  }
  function rememberFieldCenter(view) {
    if (view.clientWidth !== view.mapWidth || view.clientHeight !== view.mapHeight || !mapMoved(view)) return
    fieldCenter = aim(view)
    refresh(view)
    view.initialLeft = view.scrollLeft
    view.initialTop = view.scrollTop
  }
  const mapResize = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      if (
        target.isConnected &&
        (target.clientWidth !== target.mapWidth || target.clientHeight !== target.mapHeight)
      )
        restoreFieldCenter(target)
    }
  })
  let hold, origin
  // Releasing a long touch can synthesize a click on the newly opened backdrop.
  let heldTouch = false
  screen.addEventListener(
    'touchend',
    (event) => {
      if (heldTouch && event.cancelable) event.preventDefault()
      heldTouch = false
    },
    { passive: false, capture: true }
  )
  function cancelHold() {
    clearTimeout(hold)
    origin = null
  }
  screen.addEventListener('pointerdown', (e) => {
    cancelHold()
    heldTouch = false
    const land = e.target.closest('.land')
    if (!place || !e.isPrimary || e.button !== 0 || !land || e.target.closest('button')) return

    const x = e.clientX,
      y = e.clientY
    origin = { x, y }
    hold = setTimeout(() => {
      if (land.isConnected) {
        heldTouch = e.pointerType === 'touch'
        place(...point(land, x, y))
      }
      cancelHold()
    }, 650)
  })
  screen.addEventListener('pointermove', (e) => {
    if (origin && Math.hypot(origin.x - e.clientX, origin.y - e.clientY) > 8) cancelHold()
  })
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) screen.addEventListener(type, cancelHold)
  let pinDrag
  screen.addEventListener('pointerdown', (e) => {
    const pin = e.target.closest('.personalPin[data-pin]')
    if (!move || !pin?.dataset.pin || !e.isPrimary || e.button) return
    pinDrag = { pin, left: pin.style.left, top: pin.style.top, id: e.pointerId, x: e.clientX, y: e.clientY }
  })
  screen.addEventListener('pointermove', (e) => {
    if (pinDrag?.id !== e.pointerId) return
    const { pin, x, y } = pinDrag
    if (!pinDrag.moved && Math.hypot(e.clientX - x, e.clientY - y) < 7) return
    pinDrag.moved = true
    pin.setPointerCapture(e.pointerId)
    const [u, v] = point(pin.closest('.land'), e.clientX, e.clientY)
    pin.style.left = u + '%'
    pin.style.top = v + '%'
  })
  for (const t of ['pointerup', 'pointercancel'])
    screen.addEventListener(t, (e) => {
      if (pinDrag?.id !== e.pointerId) return
      const { pin, moved, left, top } = pinDrag
      pinDrag = null
      if (!moved) return
      if (t === 'pointerup') move(pin.dataset.pin, ...point(pin.closest('.land'), e.clientX, e.clientY))
      else {
        pin.style.left = left
        pin.style.top = top
      }
    })
  let drag
  screen.addEventListener('pointerdown', (e) => {
    const view = e.target.closest('.viewport')
    if (pinDrag || !view || e.pointerType !== 'mouse' || e.button) return
    drag = { view, x: e.clientX, y: e.clientY, left: view.scrollLeft, top: view.scrollTop }
  })
  screen.addEventListener('pointermove', (e) => {
    if (!drag || !(e.buttons & 1)) return
    const { view, x, y, left, top } = drag
    if (Math.hypot(x - e.clientX, y - e.clientY) < 5 && !view.hasPointerCapture(e.pointerId)) return
    view.setPointerCapture(e.pointerId)
    view.scrollTo(left + x - e.clientX, top + y - e.clientY)
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    screen.addEventListener(type, () => {
      drag = null
    })
  let pinch
  const gap = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
  screen.addEventListener('touchstart', (e) => {
    pinch = e.target.closest('.viewport') && e.touches.length === 2 ? zoom / gap(e.touches) : 0
  })
  screen.addEventListener(
    'touchmove',
    (e) => {
      if (!pinch || e.touches.length !== 2) return
      e.preventDefault()
      const [a, b] = e.touches
      scaleMap(pinch * gap(e.touches), (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
    },
    { passive: false }
  )
  screen.addEventListener(
    'wheel',
    (e) => {
      if (!e.target.closest('.viewport')) return
      e.preventDefault()
      scaleMap(zoom - Math.sign(e.deltaY) * 0.2, e.clientX, e.clientY)
    },
    { passive: false }
  )
  function scaleMap(value, x, y) {
    const v = screen.querySelector('.viewport'),
      land = v?.querySelector('.land')
    if (!v) return
    const r = v.getBoundingClientRect()
    const cx = x == null ? v.clientWidth / 2 : ((x - r.left) * v.clientWidth) / r.width
    const cy = y == null ? v.clientHeight / 2 : ((y - r.top) * v.clientHeight) / r.height
    const dx = cx - v.clientWidth / 2,
      dy = cy - v.clientHeight / 2
    const u = (v.scrollLeft + dx) / land.offsetWidth,
      w = (v.scrollTop + dy) / land.offsetHeight
    zoom = Math.max(1, Math.min(3, value))
    land.style.setProperty('--scale', zoom)
    land.style.width = land.style.height = zoom * 100 + '%'
    layout(v)
    v.scrollTo(u * land.offsetWidth - dx, w * land.offsetHeight - dy)
    if (isTactical()) {
      v.initialLeft = null
      rememberFieldCenter(v)
    }
  }
  return {
    configure,
    aim,
    center(position) {
      fieldCenter = position || [0.5, 0.5]
      const view = screen.querySelector('.viewport')
      if (view) restoreFieldCenter(view)
    },
    get zoom() {
      return zoom
    },
    mapResize,
    restoreFieldCenter,
    rememberFieldCenter,
    scaleMap
  }
}
