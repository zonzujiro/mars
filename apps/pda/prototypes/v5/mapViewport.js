import { gridScale, square, lengthOfPath, rotate } from './mapGeometry.js'

export function bindMap(screen, isTactical, place, move) {
  const state = {
    grid: false,
    compass: false,
    heading: undefined,
    seen: 0,
    correction: 0,
    adjusting: false,
    measuring: false,
    route: [],
    angle: 0,
    scale: gridScale(),
    zoom: 1,
    fieldCenter: [0.5, 0.5]
  }

  const { clamp, point, coords } = mapCoordinates({ state })

  const { path } = pathRenderer({ state })
  // Keep the entire rotated terrain within the range of the fixed sight.

  function aim(view) {
    const land = view.querySelector('.land')
    const [x, y] = rotate([view.scrollLeft - land.cx, view.scrollTop - land.cy], -state.angle)
    return [x / land.offsetWidth + 0.5, y / land.offsetHeight + 0.5].map(clamp)
  }
  const { refresh, layout } = mapLayout({ state, path, aim })

  const { syncCompass } = bindCompass({ state, screen, refresh })

  const mapMoved = (v) => v.scrollLeft !== v.initialLeft || v.scrollTop !== v.initialTop
  // Half a viewport of space around the terrain lets even the edges reach the sight.

  const { restoreFieldCenter, scrollToPoint, rememberFieldCenter, mapResize } = mapCenter({
    state,
    aim,
    layout,
    refresh,
    mapMoved
  })
  const { configure } = mapSettings({ screen, state, aim, restoreFieldCenter, syncCompass, layout })

  bindMapPointers({
    screen,
    place,
    isMeasuring: () => state.measuring,
    point,
    getRoute: () => state.route,
    coords,
    path,
    setCenter: (position) => (state.fieldCenter = position),
    restoreFieldCenter,
    move
  })

  const { scaleMap } = bindScale({ screen, state, coords, aim, layout, scrollToPoint, rememberFieldCenter })
  return {
    bindPinChoices(modal, action) {
      let drag
      function done() {
        if (drag) drag.button.style.translate = ''
        drag = null
      }
      modal.addEventListener('pointerdown', (e) => {
        const button = e.target.closest('.pinChoices button')
        const land = screen.querySelector('.land[data-field]')
        if (!button || !land || e.button || !e.isPrimary || button.dataset.do.split(':').length !== 5) return
        drag = { button, land, x: e.clientX, y: e.clientY, id: e.pointerId }
        button.setPointerCapture(e.pointerId)
      })
      modal.addEventListener('pointermove', (e) => {
        if (drag?.id !== e.pointerId) return
        const x = e.clientX - drag.x,
          y = e.clientY - drag.y
        if (!drag.started && Math.hypot(x, y) < 8) return
        drag.started = true
        drag.button.style.translate = x + 'px ' + y + 'px'
      })
      modal.addEventListener('pointerup', (e) => {
        if (drag?.id !== e.pointerId) return
        const { button, land, started } = drag
        done()
        if (!started) return
        button.addEventListener('click', (ev) => ev.stopImmediatePropagation(), { once: true, capture: true })
        const r = land.closest('.viewport').getBoundingClientRect()
        const x = e.clientX,
          y = e.clientY
        if (
          x >= r.left &&
          x <= r.right &&
          y >= r.top &&
          y < Math.min(r.bottom, modal.getBoundingClientRect().top)
        ) {
          action('pilot:pin:' + button.dataset.do.split(':')[2] + ':' + point(land, x, y).join(':'))
        } else modal.close()
      })
      modal.addEventListener('pointercancel', done)
      modal.addEventListener('close', done)
    },
    configure,
    syncCompass,
    aim,
    center(position) {
      state.fieldCenter = position || [0.5, 0.5]
      const view = screen.querySelector('.viewport')
      if (view) restoreFieldCenter(view)
    },
    get zoom() {
      return state.zoom
    },
    mapResize,
    restoreFieldCenter,
    rememberFieldCenter,
    scaleMap
  }
}

function bindMapPointers({
  screen,
  place,
  isMeasuring,
  point,
  getRoute,
  coords,
  path,
  setCenter,
  restoreFieldCenter,
  move
}) {
  let hold, origin, tap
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
    tap =
      land && e.isPrimary && !e.button && !e.target.closest('button,.personalPin,[data-vertex]')
        ? { x: e.clientX, y: e.clientY }
        : null
    if (!place || isMeasuring() || !e.isPrimary || e.button !== 0 || !land || e.target.closest('button'))
      return

    const x = e.clientX,
      y = e.clientY
    origin = { x, y }
    hold = setTimeout(() => {
      if (land.isConnected) {
        tap = null
        heldTouch = e.pointerType === 'touch'
        place(...point(land, x, y))
      }
      cancelHold()
    }, 650)
  })
  screen.addEventListener('pointermove', (e) => {
    if (tap && Math.hypot(tap.x - e.clientX, tap.y - e.clientY) > 7) tap = null
    if (origin && Math.hypot(origin.x - e.clientX, origin.y - e.clientY) > 8) cancelHold()
  })
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) screen.addEventListener(type, cancelHold)
  let vertex
  screen.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('[data-vertex]')
    if (!handle || !isMeasuring() || !e.isPrimary || e.button) return
    const i = Number(handle.dataset.vertex)
    vertex = { handle, i, before: getRoute()[i], id: e.pointerId }
    handle.setPointerCapture(e.pointerId)
  })
  screen.addEventListener('pointermove', (e) => {
    if (vertex?.id !== e.pointerId) return
    const land = vertex.handle.closest('.land')
    getRoute()[vertex.i] = coords(land, e.clientX, e.clientY)
    path(land.parentElement)
  })
  for (const type of ['pointerup', 'pointercancel'])
    screen.addEventListener(type, (e) => {
      if (vertex?.id !== e.pointerId) return
      if (type === 'pointercancel') {
        getRoute()[vertex.i] = vertex.before
        path(vertex.handle.closest('.viewport'))
      }
      vertex = null
    })
  screen.addEventListener('click', (e) => {
    const land = e.target.closest('.land[data-field]')
    if (!tap || !land || heldTouch || e.target.closest('button,[data-vertex]')) return
    tap = null
    const location = coords(land, e.clientX, e.clientY)
    if (isMeasuring()) {
      getRoute().push(location)
      path(land.parentElement)
    } else {
      setCenter(location)
      restoreFieldCenter(land.parentElement)
    }
  })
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
    if (vertex || pinDrag || !view || e.pointerType !== 'mouse' || e.button) return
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
}

function mapCoordinates({ state }) {
  const clamp = (n) => Math.max(0, Math.min(1, n))
  function coords(land, x, y) {
    const v = land.parentElement
    const rect = v.getBoundingClientRect()
    const r = land.getBoundingClientRect()
    const [dx, dy] = rotate(
      [
        ((x - r.left - r.width / 2) * v.clientWidth) / rect.width,
        ((y - r.top - r.height / 2) * v.clientHeight) / rect.height
      ],
      -state.angle
    )
    return [0.5 + dx / land.offsetWidth, 0.5 + dy / land.offsetHeight].map(clamp)
  }
  function point(land, x, y) {
    return coords(land, x, y).map((n) => (n * 100).toFixed(3))
  }
  return { clamp, point, coords }
}
function pathRenderer({ state }) {
  function path(view) {
    const box = view.parentElement.querySelector('.mapMeasure')
    if (!box) return
    box.hidden = !state.measuring
    const land = view.querySelector('.land')
    let layer = land.querySelector('.mapPath')
    if (!state.measuring) {
      layer?.remove()
      return
    }
    if (!layer) {
      layer = document.createElement('span')
      layer.className = 'mapPath'
      layer.innerHTML =
        '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline vector-effect="non-scaling-stroke"/></svg>'
      land.append(layer)
    }
    layer
      .querySelector('polyline')
      .setAttribute('points', state.route.map(([x, y]) => [100 * x, 100 * y].join(',')).join(' '))
    const handles = layer.querySelectorAll('i')
    handles.forEach((handle, i) => {
      if (i >= state.route.length) handle.remove()
    })
    state.route.forEach(([x, y], i) => {
      const handle = handles[i] || document.createElement('i')
      handle.dataset.vertex = String(i)
      handle.style.left = x * 100 + '%'
      handle.style.top = y * 100 + '%'
      if (!handles[i]) layer.append(handle)
    })
    box.querySelector('[role=status]').textContent =
      state.route.length < 2
        ? state.route.length
          ? 'Ще точку'
          : 'Торкніться мапи'
        : lengthOfPath(state.scale, state.route)
    box.querySelector('[data-do=undoMeasure]').disabled = !state.route.length
  }
  return { path }
}
function mapLayout({ state, path, aim }) {
  function rotateLand(v) {
    const land = v.querySelector('.land')
    const x = land.offsetWidth / 2,
      y = land.offsetHeight / 2
    const [dx, dy] = rotate([x, 0], state.angle),
      [ex, ey] = rotate([0, y], state.angle)
    land.cx = Math.max(x, Math.abs(dx) + Math.abs(ex))
    land.cy = Math.max(y, Math.abs(dy) + Math.abs(ey))
    land.style.margin = state.angle
      ? 'calc(50cqh + ' + (land.cy - y) + 'px) calc(50cqw + ' + (land.cx - x) + 'px)'
      : ''
    land.style.rotate = state.angle + 'deg'
    land.style.setProperty('--upright', -state.angle + 'deg')
    const north = v.parentElement.querySelector('.northMap')
    if (north) {
      north.hidden = !state.angle
      north.firstElementChild.style.rotate = state.angle + 'deg'
    }
  }
  function layout(v) {
    const lines = v.querySelector('.mapGrid')
    if (!lines) return
    if (v.parentElement.querySelector('.cancelPick')) {
      state.measuring = false
      state.route = []
    }
    lines.style.display = state.grid ? 'block' : 'none'
    rotateLand(v)
    path(v)
    refresh(v)
  }
  function refresh(v) {
    const label = v?.parentElement.querySelector('.mapReadout')
    if (!label) return
    const bits = []
    if (state.grid) {
      v.style.setProperty('--cells', 100 / state.scale.cols + '% ' + 100 / state.scale.rows + '%')
      bits.push(square(state.scale, aim(v)) + (state.scale.metres ? ' · 50 м' : ' · умовна'))
    }
    const dial = v.parentElement.querySelector('.compassDial')
    if (dial) {
      const ready = Date.now() - state.seen < 3000
      dial.hidden = !state.compass
      const course = (state.heading - state.correction + 360) % 360
      dial.firstElementChild.style.rotate = ready ? -course + 'deg' : ''
      dial.firstElementChild.hidden = !ready
      v.parentElement.querySelector('.setNorth').hidden = !state.compass || !state.adjusting || !ready
      if (state.compass) bits.push(ready ? 'Курс ' + course + '°' : 'Немає даних')
    }
    label.hidden = !bits.length
    label.textContent = bits.join(' · ')
  }
  return { refresh, layout }
}
function bindCompass({ state, screen, refresh }) {
  const orientation = (e) => {
    const value = e.webkitCompassHeading ?? (e.absolute && e.alpha !== null ? 360 - e.alpha : NaN)
    if (Number.isFinite(value)) {
      state.heading = Math.round(value + (window.screen.orientation?.angle || 0) + 360) % 360
      state.seen = Date.now()
    }
  }
  let compassTimer
  function syncCompass() {
    const active = state.compass && !!screen.querySelector('.compassDial') && !document.hidden
    for (const t of ['deviceorientation', 'deviceorientationabsolute'])
      window[active ? 'addEventListener' : 'removeEventListener'](t, orientation)
    if (!active) {
      clearInterval(compassTimer)
      compassTimer = null
      state.seen = 0
    } else if (!compassTimer) {
      compassTimer = setInterval(() => refresh(screen.querySelector('.viewport')), 400)
    }
  }
  document.addEventListener('visibilitychange', syncCompass)
  return { syncCompass }
}
function mapSettings({ screen, state, aim, restoreFieldCenter, syncCompass, layout }) {
  async function configure(cmd, data) {
    const view = screen.querySelector('.viewport')
    if (!view) return
    state.scale = gridScale(data?.bounds, data?.gridMetres)
    if (cmd === 'gridMap') state.grid = !state.grid
    if (cmd === 'measureMap') {
      state.measuring = !state.measuring
      state.route = []
    }
    if (cmd === 'undoMeasure') state.route.pop()
    if (cmd === 'addMeasure') state.route.push(aim(view))
    if (cmd === 'northMap') {
      state.fieldCenter = aim(view)
      state.angle = 0
      restoreFieldCenter(view)
    }
    if (cmd === 'adjustCompass') state.adjusting = !state.adjusting
    if (cmd === 'setNorth' && Date.now() - state.seen < 3000) {
      state.correction = state.heading
      state.adjusting = false
    }
    if (cmd === 'compassMap') {
      state.compass = !state.compass
      state.adjusting = false
      if (state.compass) {
        try {
          await window.DeviceOrientationEvent?.requestPermission?.()
        } catch {}
      }
      syncCompass()
    }
    layout(view)
  }
  return { configure }
}
function mapCenter({ state, aim, layout, refresh, mapMoved }) {
  function scrollToPoint(view, [x, y], dx = 0, dy = 0) {
    const land = view.querySelector('.land')
    const [u, w] = rotate([(x - 0.5) * land.offsetWidth, (y - 0.5) * land.offsetHeight], state.angle)
    view.scrollTo(land.cx + u - dx, land.cy + w - dy)
  }
  function restoreFieldCenter(view) {
    const land = view.querySelector('.land')
    const [x, y] = state.fieldCenter
    layout(view)
    scrollToPoint(view, [x, y])
    refresh(view)
    view.initialLeft = view.scrollLeft
    view.initialTop = view.scrollTop
    view.mapWidth = view.clientWidth
    view.mapHeight = view.clientHeight
  }
  function rememberFieldCenter(view) {
    if (view.clientWidth !== view.mapWidth || view.clientHeight !== view.mapHeight || !mapMoved(view)) return
    state.fieldCenter = aim(view)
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
  return { restoreFieldCenter, scrollToPoint, rememberFieldCenter, mapResize }
}
function bindScale({ screen, state, coords, aim, layout, scrollToPoint, rememberFieldCenter }) {
  let pinch
  const gap = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
  const bearing = ([a, b]) => (Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX) * 180) / Math.PI
  screen.addEventListener('touchstart', (e) => {
    const land = e.target.closest('.viewport')?.querySelector('.land')
    const [a, b] = e.touches
    pinch =
      land && e.touches.length === 2 && gap(e.touches) > 0
        ? {
            ratio: state.zoom / gap(e.touches),
            start: bearing(e.touches),
            initial: state.angle,
            rotate: land.hasAttribute('data-field'),
            anchor: coords(land, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
          }
        : null
  })
  screen.addEventListener(
    'touchmove',
    (e) => {
      if (!pinch || e.touches.length !== 2) return
      e.preventDefault()
      const [a, b] = e.touches
      const delta = ((bearing(e.touches) - pinch.start + 540) % 360) - 180
      if (pinch.rotate) state.angle = (pinch.initial + (Math.abs(delta) < 4 ? 0 : delta)) % 360
      scaleMap(
        pinch.ratio * gap(e.touches),
        (a.clientX + b.clientX) / 2,
        (a.clientY + b.clientY) / 2,
        pinch.anchor
      )
    },
    { passive: false }
  )
  screen.addEventListener(
    'wheel',
    (e) => {
      if (!e.target.closest('.viewport')) return
      e.preventDefault()
      scaleMap(state.zoom - Math.sign(e.deltaY) * 0.2, e.clientX, e.clientY)
    },
    { passive: false }
  )
  function scaleMap(value, x, y, anchor) {
    const v = screen.querySelector('.viewport'),
      land = v?.querySelector('.land')
    if (!v) return
    const r = v.getBoundingClientRect()
    const cx = x == null ? v.clientWidth / 2 : ((x - r.left) * v.clientWidth) / r.width
    const cy = y == null ? v.clientHeight / 2 : ((y - r.top) * v.clientHeight) / r.height
    const dx = cx - v.clientWidth / 2,
      dy = cy - v.clientHeight / 2
    const position = anchor || (x == null ? aim(v) : coords(land, x, y))
    state.zoom = Math.max(1, Math.min(3, value))
    land.style.setProperty('--scale', state.zoom)
    land.style.width = land.style.height = state.zoom * 100 + '%'
    layout(v)
    scrollToPoint(v, position, dx, dy)
    v.initialLeft = null
    rememberFieldCenter(v)
  }
  return { scaleMap }
}
