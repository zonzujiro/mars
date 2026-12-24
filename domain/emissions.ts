import { balance } from './balance.ts'
import type { EventTime, FieldState } from './fieldState.ts'
export { timing, defaultThresholds, type EventTime } from './fieldState.ts'
export function validSchedule(data: unknown): data is EventTime[] {
  return (
    Array.isArray(data) &&
    data.every(
      (m) =>
        Number.isInteger(m?.minute) &&
        m.minute >= 0 &&
        m.minute < 1440 &&
        Number.isSafeInteger(m.seconds) &&
        m.seconds >= 60 &&
        m.seconds % 60 === 0
    )
  )
}
export function validThresholds(values: unknown): values is number[] {
  return Array.isArray(values) && values.length === 7 && values.every(Number.isSafeInteger)
}
export function midnight(now: number) {
  const d = new Date(now)
  return d.setHours(0, 0, 0, 0)
}
export function trigger(
  s: FieldState,
  seconds = 600,
  lead = balance.warning.seconds + balance.warning.extraSeconds
) {
  s.duration = seconds
  s.storm = seconds + lead
  s.safe = false
  s.immune = false
  s.outside = false
}
export function configure(s: FieldState, schedule: EventTime[], thresholds: number[]) {
  if (!validSchedule(schedule) || !validThresholds(thresholds)) return false
  s.schedule = [...schedule]
  s.thresholds = [...thresholds]
  s.speed = 1
  s.done = []
  return true
}
export function completeEmission(s: FieldState) {
  if (!s.dead) {
    s.survived++
    if (s.outside) s.drugSurvivals++
  }
  s.storm = 0
  s.safe = false
  s.immune = false
  s.outside = false
}
export function nextEmission(s: Pick<FieldState, 'schedule' | 'done' | 'time'>) {
  return s.schedule
    ?.filter((row, i) => !s.done.includes(i) && row.minute * 60 + row.seconds > s.time)
    .sort((a, b) => a.minute - b.minute)[0]
}
export function cycle(s: FieldState) {
  // KPK processes due rows before closing an existing cycle. A newly
  // scheduled countdown already uses the current second.
  const running = s.storm > 0
  scheduleAt(s)
  const sheltered = s.zone.startsWith('base') || s.zone === 'shelter'
  const safe = sheltered || s.safe
  if (running && !--s.storm) completeEmission(s)
  if (s.storm && !s.dead) {
    if (sheltered) {
      const lead = s.storm - s.duration
      if (!s.wasSafe && lead > 0) s.arrival = Math.min(s.arrival, lead)
      s.safe = true
    }
    if (s.storm <= s.duration && !s.safe && s.immune) s.outside = true
  }
  s.wasSafe = safe
}
function scheduleAt(s: FieldState) {
  s.schedule?.forEach(({ minute, seconds }, i) => {
    const lead = minute * 60 - s.time
    if (
      lead + seconds <= 0 ||
      lead > balance.warning.seconds + balance.warning.extraSeconds ||
      s.done.includes(i)
    )
      return
    s.done = [...s.done, i]
    if (!s.storm) trigger(s, seconds, lead)
  })
}
