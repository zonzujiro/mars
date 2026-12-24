export function bindMap(screen, isTactical, place) {
  let zoom = 1
  let fieldCenter = [0.5, 0.5]
  const mapMoved = (v) => v.scrollLeft !== v.initialLeft || v.scrollTop !== v.initialTop
  function restoreFieldCenter(view) {
    view.scrollTo(
      fieldCenter[0] * view.scrollWidth - view.clientWidth / 2,
      fieldCenter[1] * view.scrollHeight - view.clientHeight / 2
    )
    view.initialLeft = view.scrollLeft
    view.initialTop = view.scrollTop
    view.mapWidth = view.clientWidth
    view.mapHeight = view.clientHeight
  }
  function rememberFieldCenter(view) {
    if (view.clientWidth !== view.mapWidth || view.clientHeight !== view.mapHeight || !mapMoved(view)) return
    fieldCenter = [
      (view.scrollLeft + view.clientWidth / 2) / view.scrollWidth,
      (view.scrollTop + view.clientHeight / 2) / view.scrollHeight
    ]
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
  function cancelHold(){clearTimeout(hold);origin=null}
  screen.addEventListener('pointerdown',e=>{
    cancelHold()
    if(!place || !e.isPrimary || e.button!==0 || !e.target.matches('.land[data-field]'))return
    const land=e.target, rect=land.getBoundingClientRect()
    const x=e.clientX,y=e.clientY
    origin={x,y}
    hold=setTimeout(()=>{
      if(land.isConnected)place(((x-rect.left)*100/rect.width).toFixed(2),((y-rect.top)*100/rect.height).toFixed(2))
      cancelHold()
    },650)
  })
  screen.addEventListener('pointermove',e=>{
    if(origin && Math.hypot(origin.x-e.clientX,origin.y-e.clientY)>8)cancelHold()
  })
  for(const type of ['pointerup','pointercancel','pointerleave']) screen.addEventListener(type,cancelHold)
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
    const u = (v.scrollLeft + cx) / land.offsetWidth,
      w = (v.scrollTop + cy) / land.offsetHeight
    zoom = Math.max(1, Math.min(3, value))
    land.style.setProperty('--scale', zoom)
    land.style.width = land.style.height = zoom * 100 + '%'
    v.scrollTo(u * land.offsetWidth - cx, w * land.offsetHeight - cy)
    if (isTactical()) {
      v.initialLeft = null
      rememberFieldCenter(v)
    }
  }
  return {
    center(position){
      fieldCenter=position||[.5,.5]
      const view=screen.querySelector('.viewport')
      if(view)restoreFieldCenter(view)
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
