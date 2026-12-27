// Offline ADM0 polygon, including Crimea. See README.md for attribution.
import boundaryURL from './ukraine.json?url'
const outside = 'Поза Україною · можливий спуфінг'
const spoofIcon =
  '<svg role="img" aria-label="' +
  outside +
  '" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><path d="M12 6v5m0 3v.2"/></svg>'

function inUkraine(boundary, { latitude: y, longitude: x }) {
  let inside = false
  for (const ring of boundary.coordinates) {
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = ring[i - 1],
        [c, d] = ring[i]
      if (b > y !== d > y && x < a + ((y - b) * (c - a)) / (d - b)) inside = !inside
    }
  }
  return inside
}

import { project, mappedZone, distanceMetres } from './position.js'
export function locationCheck(screen, map = () => null) {
  let position = null
  const key = 'mars.v5.checkUkraine'
  let enabled = false,
    watch = null,
    timer,
    version = 0,
    label = 'Без GPS',
    boundary,
    loading = false
  try {
    enabled = localStorage.getItem(key) === 'on'
  } catch {}
  function zone() {
    return mappedZone(map())
  }
  function show(text) {
    label = text
    const land = screen.querySelector('.land')
    land?.querySelector('.fix')?.remove()
    if (text !== 'Моя позиція') position = null
    if (land && position) {
      const dot = document.createElement('span')
      dot.className = 'fix'
      dot.style.cssText =
        'position:absolute;pointer-events:none;border:3px solid white;background:#167deb;width:16px;height:16px;border-radius:50%;transform:translate(-50%,-50%);left:' +
        position[0] * 100 +
        '%;top:' +
        position[1] * 100 +
        '%'
      land.append(dot)
    }
    land?.querySelector('.zoneFix')?.remove()
    const point = !position && zone()
    if (land && point) {
      const circle = document.createElement('span')
      circle.className = 'zoneFix'
      circle.style.left = point.x + '%'
      circle.style.top = point.y + '%'
      land.append(circle)
      text = (map()?.simulated ? 'Тренування' : 'Зона датчика') + ' · орієнтовно · ' + point.name
    }
    const el = screen.querySelector('.locationState')
    if (!el) return
    if (text === outside) el.innerHTML = spoofIcon
    else el.textContent = text
    el.classList.toggle('outside', text === outside)
  }
  function stop() {
    version++
    clearTimeout(timer)
    if (watch !== null) navigator.geolocation.clearWatch(watch)
    watch = null
    show('Без GPS')
  }
  async function sync() {
    if (!enabled || document.hidden || !screen.querySelector('.locationState')) return stop()
    if (!navigator.geolocation) return show('GPS недоступний')
    if (watch !== null) return show(label)
    if (!map() && !boundary) {
      if (loading) return show(label)
      loading = true
      show('Перевірка…')
      try {
        const response = await fetch(boundaryURL)
        if (!response.ok) throw Error()
        boundary = await response.json()
      } catch {
        if (enabled) show('Межі недоступні')
        return
      } finally {
        loading = false
      }
      return sync()
    }
    const token = ++version
    show('Пошук GPS…')
    watch = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) => {
        if (token !== version) return
        clearTimeout(timer)
        if (map()) {
          const now = Date.now(),
            result = project(coords, timestamp, now, map().bounds)
          if (typeof result === 'string') return show(result)
          position = result
          show('Моя позиція')
          timer = setTimeout(() => show('Дані GPS застаріли'), 20000 - (now - timestamp))
          return
        }
        const remaining = 60000 - (Date.now() - timestamp)
        if (
          !(remaining > 0) ||
          !Number.isFinite(coords.latitude) ||
          !Number.isFinite(coords.longitude) ||
          Math.abs(coords.latitude) > 90 ||
          Math.abs(coords.longitude) > 180
        )
          return show('Без даних GPS')
        show(inUkraine(boundary, coords) ? 'GPS · Україна' : outside)
        timer = setTimeout(() => show('Дані GPS застаріли'), remaining)
      },
      (error) => {
        if (token !== version) return
        clearTimeout(timer)
        show(error.code === 1 ? 'GPS · доступ заборонено' : 'Без даних GPS')
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    )
  }
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('pagehide', stop)
  window.addEventListener('pageshow', sync)
  return {
    sync,
    get position() {
      const z = zone()
      return position || (z ? [z.x / 100, z.y / 100] : null)
    },
    distance(marker) {
      const metres = distanceMetres(map()?.bounds, this.position, marker)
      return metres === null ? '' : (position ? 'GPS' : 'За зоною') + ' · ≈ ' + metres + ' м'
    },
    option: () =>
      '<button class="row skinSwitch" data-do="checkUkraine" aria-pressed="' +
      enabled +
      '">Перевіряти GPS<span aria-hidden="true"></span></button>' +
      '<p>Перевірка на пристрої, поки відкрито мапу. Координати поза Україною можуть свідчити про спуфінг або похибку. Мапа гри умовна.</p>' +
      '<small>Межі © OpenStreetMap contributors · ODbL · geoBoundaries</small>',
    toggle() {
      enabled = !enabled
      try {
        localStorage.setItem(key, enabled ? 'on' : 'off')
      } catch {}
      sync()
    }
  }
}
