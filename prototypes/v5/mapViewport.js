export function bindMap(screen, isTactical, place) {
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
    view.scrollTo(fieldCenter[0] * land.offsetWidth, fieldCenter[1] * land.offsetHeight)
    view.initialLeft = view.scrollLeft
    view.initialTop = view.scrollTop
    view.mapWidth = view.clientWidth
    view.mapHeight = view.clientHeight
  }
  function rememberFieldCenter(view) {
    if (view.clientWidth !== view.mapWidth || view.clientHeight !== view.mapHeight || !mapMoved(view)) return
    fieldCenter = aim(view)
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
  screen.addEventListener('touchend', event => {
    if (heldTouch && event.cancelable) event.preventDefault()
    heldTouch = false
  }, { passive: false, capture: true })
  function cancelHold() {
    clearTimeout(hold)
    origin = null
  }
  screen.addEventListener('pointerdown', (e) => {
    cancelHold()
    heldTouch = false
    const land = e.target.closest('.land')
    if (!place || !e.isPrimary || e.button !== 0 || !land || e.target.closest('button')) return
    const rect = land.getBoundingClientRect()
    const x = e.clientX,
      y = e.clientY
    origin = { x, y }
    hold = setTimeout(() => {
      if (land.isConnected) {
        heldTouch = e.pointerType === 'touch'
        place(
          (((x - rect.left) * 100) / rect.width).toFixed(2),
          (((y - rect.top) * 100) / rect.height).toFixed(2)
        )
      }
      cancelHold()
    }, 650)
  })
  screen.addEventListener('pointermove', (e) => {
    if (origin && Math.hypot(origin.x - e.clientX, origin.y - e.clientY) > 8) cancelHold()
  })
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) screen.addEventListener(type, cancelHold)
  let drag
  screen.addEventListener('pointerdown', (e) => {
    const view = e.target.closest('.viewport')
    if (!view || e.pointerType !== 'mouse' || e.button) return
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
    v.scrollTo(u * land.offsetWidth - dx, w * land.offsetHeight - dy)
    if (isTactical()) {
      v.initialLeft = null
      rememberFieldCenter(v)
    }
  }
  return {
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
