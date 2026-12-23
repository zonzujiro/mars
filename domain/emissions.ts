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
export function cycle(s: FieldState) {
  if (s.storm > 0) {
    if (!s.dead && (s.zone.startsWith('base') || s.zone === 'shelter')) {
      const lead = s.storm - s.duration - 1
      if (!s.safe && lead > 0) s.arrival = Math.min(s.arrival, lead)
      s.safe = true
    }
    if (!--s.storm) {
      if (!s.dead) {
        s.survived++
        if (s.outside) s.drugSurvivals++
      }
      s.safe = false
      s.immune = false
      s.outside = false
    }
  }
  s.schedule?.forEach(({ minute, seconds }, i) => {
    const lead = minute * 60 - s.time
    if (lead > 330 || s.done.includes(i)) return
    s.done = [...s.done, i]
    if (!s.storm && lead + seconds > 0) {
      trigger(s, seconds, lead)
      s.safe = !s.dead && (s.zone.startsWith('base') || s.zone === 'shelter')
    }
  })
  if (!s.dead && s.storm && s.storm <= s.duration && !s.safe && s.immune) s.outside = true
}
