import { startOffset, scheduleMinute, seconds } from './identity.ts'
import { validThresholds } from './emissions.ts'
import type { FieldState, Zone } from './field.ts'
type Settings = Pick<FieldState, 'offset' | 'thresholds' | 'schedule'>
export function sensorConfig(s: Settings, d: Date) {
  const now = seconds(d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds())
  const entries = []
  for (const m of s.schedule ?? []) {
    const start = startOffset(scheduleMinute(m.minute), seconds(m.seconds), now)
    if (start <= 10800) entries.push({ start, seconds: m.seconds })
  }
  return [
    'C|' + s.thresholds.map((n) => Math.round(n + s.offset)).join('|'),
    'E|' +
      entries
        .slice(0, 8)
        .map((e) => e.start + ',' + e.seconds)
        .join(';')
  ]
}
export class Detector {
  last: number | null = null
  fresh = false
  near = false
  zone: Zone = 'clear'
  packet = ''
  clear() {
    this.near = false
    return this.loseSignal()
  }
  // KPK 1.42 keeps contact history until another packet breaks the sequence.
  loseSignal() {
    this.fresh = false
    this.last = null
    this.packet = ''
    this.zone = 'clear'
    return this.zone
  }
  expire(now: number) {
    if (this.last !== null && now - this.last > 6000) return this.loseSignal()
    return this.zone
  }
  receive(value: string, now: number, s: Settings) {
    this.fresh = false
    this.expire(now)
    const fields = value.split('|')
    if (fields.length !== 4) {
      this.near = false
      return this.zone
    }
    // A beacon ID is opaque. Only base packets use the level for routing.
    const [type, level, , raw] = fields
    const invalidReading = (raw: string, type: string) =>
      !['A', 'R', 'B', 'S'].includes(type) || !raw.trim() || !Number.isFinite(Number(raw))
    if (!type || !raw || !validThresholds(s.thresholds) || invalidReading(raw, type)) return this.clear()
    const r = Number(raw) - s.offset
    const [aw, am, an, rw, rm, rs, b] = s.thresholds
    this.packet = value.trimEnd()
    this.fresh = true
    this.last = now
    const near = type === 'A' && r >= an
    if (type === 'A')
      this.zone = near ? (this.near ? 'contact' : 'mid') : r >= am ? 'mid' : r >= aw ? 'weak' : 'clear'
    if (type === 'R') this.zone = r >= rs ? 'rad3' : r >= rm ? 'rad2' : r >= rw ? 'rad1' : 'clear'
    const inBaseRange = () =>
      r >= b && Number.isInteger(Number(level)) && Number(level) >= 1 && Number(level) <= 5
    if (type === 'B') this.zone = inBaseRange() ? (('base' + (Number(level) + 2)) as Zone) : 'clear'
    if (type === 'S') this.zone = r >= b ? 'shelter' : 'clear'
    this.near = near
    return this.zone
  }
}
