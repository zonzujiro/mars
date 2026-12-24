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
export function trigger(s: FieldState, seconds = 600, lead = 330) {
  s.duration = seconds
  s.storm = seconds + lead
  s.safe = false
  s.immune = false
  s.outside = false
}
export function configure(s: FieldState, schedule: EventTime[], thresholds: number[]) {
  if (!validSchedule(schedule) || !validThresholds(thresholds)) return false
  s.schedule = [...schedule].sort((a, b) => a.minute - b.minute)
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
export function cycle(s: FieldState) {
  if (s.storm > 0) {
    if (!s.dead && (s.zone.startsWith('base') || s.zone === 'shelter')) {
      const lead = s.storm - s.duration - 1
      if (!s.safe && lead > 0) s.arrival = Math.min(s.arrival, lead)
      s.safe = true
    }
    if (!--s.storm) completeEmission(s)
  }
  scheduleAt(s)
}
export function scheduleAt(s: FieldState) {
  s.schedule?.forEach(({ minute, seconds }, i) => {
    let lead = minute * 60 - s.time
    if (lead > 0 && lead - 86400 + seconds > 0) lead -= 86400
    if (lead + seconds <= 0) lead += 86400
    const index = lead + s.time < 0 ? -1 - i : lead + s.time >= 86400 ? s.schedule!.length + i : i
    if (lead > 330 || s.done.includes(index)) return
    s.done = [...s.done, index]
    if (!s.storm) {
      trigger(s, seconds, lead)
      s.safe = !s.dead && (s.zone.startsWith('base') || s.zone === 'shelter')
    }
  })
  if (!s.dead && s.storm && s.storm <= s.duration && !s.safe && s.immune) s.outside = true
}
