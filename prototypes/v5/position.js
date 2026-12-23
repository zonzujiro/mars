export function project(coords, timestamp, now, bounds) {
  if (now - timestamp >= 20000 || now < timestamp || !Number.isFinite(timestamp)) return 'Дані GPS застаріли'
  if (!Number.isFinite(coords.accuracy) || coords.accuracy > 60) return 'Низька точність GPS'
  if (!bounds) return 'Мапу не відкалібровано'
  const [west, south, east, north] = bounds
  const point = [(coords.longitude - west) / (east - west), (north - coords.latitude) / (north - south)]
  return point.every((n) => n >= 0 && n <= 1) ? point : 'За межами мапи'
}
