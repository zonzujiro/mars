export type Sample = { at: number; r: number; heading?: number }
const mean = (a: number[]) => a.reduce((sum, x) => sum + x, 0) / a.length

// Fit received power against heading. Centering removes the unknown baseline,
// leaving two coefficients for the north and east components.
export function signal(samples: Sample[], now: number) {
  const bins = Array.from({ length: 12 }, () => [] as number[])
  const current: number[] = [],
    previous: number[] = []
  for (const { at, r, heading } of samples) {
    const age = now - at
    if (age < 0 || age >= 45000) continue
    if (age < 3000) current.push(r)
    if (age >= 6000 && age < 11000) previous.push(r)
    if (heading !== undefined && Number.isFinite(heading))
      bins[((Math.round(heading / 30) % 12) + 12) % 12]?.push(r)
  }
  const delta = current.length > 1 && previous.length > 1 ? mean(current) - mean(previous) : 0
  const trend = delta > 3 ? 'Сильніше' : delta < -3 ? 'Слабше' : 'Без змін'
  const points = bins.flatMap((values, i) =>
    values.length ? [{ x: Math.cos((i * Math.PI) / 6), y: Math.sin((i * Math.PI) / 6), r: mean(values) }] : []
  )
  const coverage = points.length
  let bearing: number | undefined
  if (coverage >= 10) {
    const cx = mean(points.map((p) => p.x)),
      cy = mean(points.map((p) => p.y)),
      cr = mean(points.map((p) => p.r))
    const centered = points.map((p) => ({ x: p.x - cx, y: p.y - cy, r: p.r - cr }))
    const dot = (a: 'x' | 'y', b: 'x' | 'y' | 'r') => centered.reduce((n, p) => n + p[a] * p[b], 0)
    const xx = dot('x', 'x'),
      yy = dot('y', 'y'),
      xy = dot('x', 'y'),
      xr = dot('x', 'r'),
      yr = dot('y', 'r')
    const det = xx * yy - xy * xy
    const north = (xr * yy - yr * xy) / det,
      east = (yr * xx - xr * xy) / det
    const error = Math.sqrt(mean(centered.map((p) => (p.r - p.x * north - p.y * east) ** 2)))
    if (Math.hypot(east, north) >= Math.max(1.8, 0.9 * error))
      bearing = (360 + (Math.atan2(east, north) * 180) / Math.PI) % 360
  }
  return { bearing, coverage, trend }
}
