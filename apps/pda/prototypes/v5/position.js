export function project(coords, timestamp, now, bounds) {
  if (now - timestamp >= 20000 || now < timestamp || !Number.isFinite(timestamp)) return 'Дані GPS застаріли'
  if (!Number.isFinite(coords.accuracy) || coords.accuracy < 0 || coords.accuracy > 60)
    return 'Низька точність GPS'
  if (!bounds) return 'Мапу не відкалібровано'
  const [west, south, east, north] = bounds
  const point = [(coords.longitude - west) / (east - west), (north - coords.latitude) / (north - south)]
  return point.every((n) => n >= 0 && n <= 1) ? point : 'За межами мапи'
}

export function mappedZone(data) {
  if (!data?.zone) return null
  const points = data.markers.filter((m) => m.zone === data.zone)
  return points.length === 1 ? points[0] : null
}

// Convert two normalized points back to geographic coordinates for distance.
export function distanceMetres(bounds, origin, marker) {
  if (!bounds || !origin || !marker) return null
  const [west, south, east, north] = bounds
  if (!(west < east && south < north && south >= -90 && north <= 90 && west >= -180 && east <= 180))
    return null
  const rad = Math.PI / 180
  const a = (north - origin[1] * (north - south)) * rad
  const b = (north - (marker.y / 100) * (north - south)) * rad
  const dx = (marker.x / 100 - origin[0]) * (east - west) * rad
  const h = Math.sin((b - a) / 2) ** 2 + Math.cos(a) * Math.cos(b) * Math.sin(dx / 2) ** 2
  return Math.round(12742000 * Math.asin(Math.sqrt(Math.min(1, h))))
}
