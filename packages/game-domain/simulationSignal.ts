import { validThresholds } from './emissions.ts'
import { Detector } from './sensor.ts'
import type { FieldState, Zone } from './field.ts'

export class SimulationSignal {
  detector = new Detector()
  frame = ''
  connected = true
  preset(s: FieldState, zone: Zone, now = Date.now()) {
    if (!validThresholds(s.thresholds)) throw Error('Invalid detector thresholds')
    const [aw, am, an, rw, rm, rs, b] = s.thresholds
    const strengths: Partial<Record<Zone, number>> = {
      weak: (aw + am) / 2,
      mid: (am + an) / 2,
      contact: an + 5,
      rad1: (rw + rm) / 2,
      rad2: (rm + rs) / 2,
      rad3: rs + 5,
      core: rs + 5
    }
    const kind = zone.startsWith('base')
      ? 'B|' + (+zone.slice(4) - 2)
      : zone === 'shelter'
        ? 'S|1'
        : zone.startsWith('rad') || zone === 'core'
          ? 'R|1'
          : 'A|1'
    this.connected = true
    this.frame = zone === 'clear' ? '' : kind + '|1|' + (Math.floor(strengths[zone] ?? b + 6) + s.offset)
    this.tick(s, now)
    if (zone === 'contact') this.tick(s, now)
  }
  tick(s: FieldState, now = Date.now()) {
    s.zone = !this.frame
      ? this.detector.clear()
      : this.connected
        ? this.detector.receive(this.frame, now, s)
        : this.detector.expire(now)
  }
}
