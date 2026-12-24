import type { FieldState } from './fieldState.ts'

// KPK 1.41. Positive magnitudes per minute, percentages unless otherwise noted.
// Calibrated dBm cutoffs are event settings and remain in FieldState.
export const balance = {
  radiation: {
    dosePerMinute: { rad1: 8, rad2: 20, rad3: 60 },
    ticksPerSecond: { rad1: 10, rad2: 24, rad3: 60 },
    damageBands: [
      { from: 20, loss: 2 },
      { from: 30, loss: 3 },
      { from: 40, loss: 5 },
      { from: 50, loss: 8 },
      { from: 60, loss: 12 },
      { from: 70, loss: 18 },
      { from: 80, loss: 27 },
      { from: 90, loss: 40 }
    ],
    glowDelay: 5,
    wolfReduction: 3,
    unkillReduction: 2,
    drinkRemoval: 5
  },
  anomaly: { weak: 10, mid: 50 },
  emission: { dosePerMinute: 100, ticksPerSecond: 18 },
  homeHealing: 5 / 3
} as const

const r = balance.radiation
export function zoneKey(z: string) {
  return z === 'core' ? 'rad3' : z
}
export function band(z: string) {
  const key = zoneKey(z)
  return key === 'rad1' || key === 'rad2' || key === 'rad3' ? key : null
}
export const harmThreshold = (glow: boolean) => r.damageBands[0].from + (glow ? r.glowDelay : 0)
export function doseHarm(s: Pick<FieldState, 'rad' | 'perks'>) {
  if (s.rad < harmThreshold(s.perks.includes('glow'))) return 0
  let loss = 0
  for (const row of r.damageBands) if (s.rad >= row.from) loss = row.loss
  return (
    loss *
    (1 -
      ((s.perks.includes('wolf') ? r.wolfReduction : 0) +
        (s.perks.includes('unkill') ? r.unkillReduction : 0)) /
        100)
  )
}
export function doseRate(zone: string) {
  const k = band(zone)
  return k ? r.dosePerMinute[k] : 0
}
