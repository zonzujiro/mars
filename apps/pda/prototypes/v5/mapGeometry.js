import { distanceMetres } from './position.js'

const letters = 'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧ'

export function gridScale(bounds, gridMetres) {
  const [w, s, e, n] = bounds || []
  if (w >= -180 && e <= 180 && s >= -90 && n <= 90 && w < e && s < n) {
    const cols = ((e - w) * 111195 * Math.cos(((n + s) * Math.PI) / 360)) / 50
    return { cols, rows: ((n - s) * 111195) / 50, bounds, metres: 50 }
  }
  return { cols: letters.length, rows: 44, metres: gridMetres }
}

export function square({ cols, rows }, [x, y]) {
  let col = Math.min(Math.ceil(cols) - 1, Math.floor(x * cols))
  let name = ''
  while (col >= 0) {
    name = letters[col % letters.length] + name
    col = Math.floor(col / letters.length) - 1
  }
  return name + String(Math.min(Math.ceil(rows), Math.floor(y * rows) + 1)).padStart(2, '0')
}

export function lengthOfPath({ cols, rows, bounds, metres }, route) {
  let total = 0
  for (let i = 1; i < route.length; i++) {
    const [a, b] = route[i - 1],
      [x, y] = route[i]
    total += bounds
      ? distanceMetres(bounds, [a, b], { x: x * 100, y: y * 100 })
      : Math.hypot((a - x) * cols, (b - y) * rows) * (metres || 1)
  }
  return metres ? Math.round(total) + ' м' : total.toFixed(1) + ' кл.'
}

export function rotate([x, y], angle) {
  const radians = (angle * Math.PI) / 180
  const c = Math.cos(radians),
    s = Math.sin(radians)
  return [x * c - y * s, x * s + y * c]
}
