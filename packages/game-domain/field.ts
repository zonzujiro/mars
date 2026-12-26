import { object, strings } from '../contracts/input.ts'
export function validProfile(f: unknown): f is import('./fieldState.ts').Profile {
  return (
    object(f) &&
    strings(f['names']) &&
    ['avatar', 'origin', 'photo', 'spec'].every((k) => typeof f[k] === 'string') &&
    (f['weapon'] === undefined || typeof f['weapon'] === 'string')
  )
}
import { balance, doseHarm, doseRate, drinkRate, healingBonus } from './balance.ts'
import { unlock, observe } from './results.ts'
import { counters, vitalChange } from './fieldState.ts'
import { position } from './command.ts'
import { validFeatures } from './mapRevision.ts'
import { accounts } from './operations.ts'
import { reconcileRevival, suits, log, remaining, zones, type FieldState, type Zone } from './fieldState.ts'
export * from './fieldState.ts'
import { completeEmission, cycle, midnight, validThresholds, validSchedule } from './emissions.ts'
import { wear, protection } from './equipment.ts'
import { medicine } from './items.ts'
import { equipment, timing, supplies } from './fieldState.ts'
const initialExtras = () => ({ ...equipment(), ...timing(), ...supplies() })
function invalidSettings(v: FieldState) {
  return (
    !Number.isSafeInteger(v.day) ||
    ![1, 10, 60].includes(v.speed) ||
    !Number.isInteger(v.offset) ||
    v.offset < -35 ||
    v.offset > -17 ||
    (v.schedule !== null && !validSchedule(v.schedule)) ||
    !validThresholds(v.thresholds) ||
    (v.suit !== null &&
      (!v.suit ||
        !Object.hasOwn(suits, v.suit.kind) ||
        !Number.isFinite(v.suit.dur) ||
        v.suit.dur < 0 ||
        v.suit.dur > 100))
  )
}
function invalidCounters(v: FieldState) {
  return (
    ![v.streak, v.mid, v.entries, v.exposure, v.home, v.arrival].every(
      (n) => Number.isSafeInteger(n) && n >= 0
    ) ||
    ![v.own, v.low, v.high, v.contactDeath, v.doseDeath].every((x) => typeof x === 'boolean') ||
    ![
      v.rejectQueue,
      v.rejected,
      v.claims,
      v.worn,
      v.unseen,
      v.completed,
      v.copies,
      v.read,
      v.heard,
      v.outbox,
      v.notes,
      v.perks,
      v.gearHistory
    ].every((a) => Array.isArray(a) && a.every((x) => typeof x === 'string')) ||
    ![
      v.reserve,
      v.vodkaUntil,
      v.sciUntil,
      v.meds,
      v.scientific,
      v.drinks,
      v.survived,
      v.drugSurvivals,
      v.stormDeaths,
      v.duration
    ].every((x) => Number.isSafeInteger(x) && x >= 0) ||
    ![v.removed, v.absorbed].every((n) => Number.isFinite(n) && n >= 0) ||
    ![v.outside, v.immune, v.wasSafe, v.chargeLast].every((b) => typeof b === 'boolean') ||
    !Array.isArray(v.done) ||
    !v.done.every(Number.isSafeInteger)
  )
}
function invalidAccounts(v: FieldState) {
  return (
    !v.till ||
    typeof v.till.day !== 'string' ||
    !Number.isSafeInteger(v.till.total) ||
    !Number.isSafeInteger(v.till.count) ||
    !Array.isArray(v.ledger) ||
    !Array.isArray(v.pendingPayments) ||
    ![...v.ledger, ...v.pendingPayments].every(
      (l) =>
        l &&
        (l.date === undefined || Number.isFinite(l.date)) &&
        [l.op, l.status, l.peer].every((x) => x === undefined || typeof x === 'string') &&
        (l.code === undefined || typeof l.code === 'string') &&
        typeof l.label === 'string' &&
        Number.isFinite(l.time) &&
        Number.isSafeInteger(l.amount)
    )
  )
}
function invalidCommerce(v: FieldState) {
  return (
    !Array.isArray(v.contacts) ||
    !v.contacts.every((id) => typeof id === 'string') ||
    !v.priceLists ||
    typeof v.priceLists !== 'object' ||
    Array.isArray(v.priceLists) ||
    !Object.entries(v.priceLists).every(
      ([shop, rows]) =>
        ['T', 'T1', 'T2'].includes(shop) &&
        Array.isArray(rows) &&
        rows.every(
          (row) => row && typeof row.name === 'string' && Number.isSafeInteger(row.amount) && row.amount > 0
        )
    ) ||
    !Array.isArray(v.bills) ||
    !v.bills.every(
      (b) =>
        b &&
        typeof b.op === 'string' &&
        typeof b.code === 'string' &&
        typeof b.item === 'string' &&
        Number.isSafeInteger(b.amount) &&
        b.amount > 0 &&
        (b.payerCall === undefined || typeof b.payerCall === 'string') &&
        (b.paidBy === undefined || typeof b.paidBy === 'string')
    )
  )
}
function invalidActivity(v: FieldState) {
  return (
    !v.acquired ||
    typeof v.acquired !== 'object' ||
    Array.isArray(v.acquired) ||
    !Object.values(v.acquired).every((t) => Number.isFinite(t) && t >= 0) ||
    !Number.isSafeInteger(v.eventSequence) ||
    (v.pendingEffects !== undefined &&
      (!Array.isArray(v.pendingEffects) ||
        !v.pendingEffects.every(
          (e) =>
            e &&
            typeof e.source === 'string' &&
            typeof e.cause === 'string' &&
            [e.delta, e.minute, e.day].every(Number.isFinite)
        ))) ||
    !Array.isArray(v.activity) ||
    !v.activity.every(
      (e) =>
        e &&
        (e.day === undefined || Number.isSafeInteger(e.day)) &&
        (e.delta === undefined || Number.isFinite(e.delta)) &&
        (e.cause === undefined || typeof e.cause === 'string') &&
        (e.vitals === undefined ||
          (Array.isArray(e.vitals) && e.vitals.every((x) => x === 'hp' || x === 'dose'))) &&
        Number.isFinite(e.time) &&
        [e.id, e.source, e.line].every((x) => typeof x === 'string')
    )
  )
}
function invalidMap(v: FieldState) {
  return (
    typeof v.deputy !== 'string' ||
    !Number.isSafeInteger(v.deputyAt) ||
    !Number.isSafeInteger(v.mapVersion) ||
    !validFeatures(v.mapObjects) ||
    (v.mapDraft !== null && !validFeatures(v.mapDraft)) ||
    !v.cardTimes ||
    typeof v.cardTimes !== 'object' ||
    !Object.values(v.cardTimes).every(Number.isSafeInteger) ||
    !Array.isArray(v.pins) ||
    !v.pins.every(
      (p) =>
        p &&
        typeof p.name === 'string' &&
        typeof p.type === 'string' &&
        position([p.x, p.y]) &&
        (p.label === undefined || typeof p.label === 'string')
    )
  )
}
function invalidRoster(v: FieldState) {
  return (
    ![v.roster, v.orders, v.sentOrders, v.sales].every(
      (rows) => Array.isArray(rows) && rows.every((r) => r && typeof r === 'object')
    ) ||
    !v.roster.every(
      (m) =>
        typeof m.id === 'string' &&
        typeof m.call === 'string' &&
        typeof m.key === 'string' &&
        (!m.last || typeof m.last === 'string')
    ) ||
    !object(v.contactNames) ||
    !Object.values(v.contactNames).every((name) => typeof name === 'string') ||
    ![...v.orders, ...v.sentOrders].every(
      (o) =>
        typeof o.text === 'string' &&
        typeof o.id === 'string' &&
        typeof o.by === 'string' &&
        Number.isFinite(o.at) &&
        (o.pos === undefined || position(o.pos)) &&
        Number.isInteger(o.team) &&
        o.team >= 1 &&
        o.team <= 7 &&
        (o.code === undefined || typeof o.code === 'string')
    ) ||
    !v.sales.every(
      (sale) =>
        typeof sale.buyer === 'string' &&
        typeof sale.item === 'string' &&
        Number.isSafeInteger(sale.amount) &&
        Number.isFinite(sale.at)
    )
  )
}
function invalidMissionState(v: FieldState) {
  return (
    ![v.steps, v.granted, v.accepted].every(
      (o) => o && typeof o === 'object' && !Array.isArray(o) && Object.values(o).every(Number.isSafeInteger)
    ) ||
    ![
      v.dispatchId,
      v.rankCache,
      v.delivery,
      v.tracked,
      v.publicKey,
      v.lastCode,
      v.leader,
      v.trader,
      v.suspendedTrader
    ].every((x) => typeof x === 'string') ||
    v.faction > 7 ||
    ![v.revision, v.configVersion, v.refreshed, v.faction, v.given, v.repairs, v.rolesAt].every(
      (n) => Number.isSafeInteger(n) && n >= 0
    )
  )
}
export function validField(input: unknown): input is FieldState {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false
  const s = input as FieldState
  const invalidFieldIdentity = (s: FieldState) =>
    !s?.id ||
    !Number.isSafeInteger(s.died) ||
    (s.revivalStart != null && !Number.isSafeInteger(s.revivalStart)) ||
    typeof s.id !== 'string' ||
    s.version !== 1 ||
    !zones.includes(s.zone) ||
    typeof s.dead !== 'string' ||
    typeof s.safe !== 'boolean'
  if (invalidFieldIdentity(s)) return false
  const v = { ...initialExtras(), ...counters(), ...accounts(), ...s }
  if (
    invalidMissionState(v) ||
    invalidRoster(v) ||
    invalidMap(v) ||
    invalidActivity(v) ||
    invalidCommerce(v) ||
    invalidAccounts(v) ||
    invalidCounters(v) ||
    invalidSettings(v)
  )
    return false
  const p = s.profile
  return (
    validProfile(p) &&
    [s.used, s.history].every((a) => Array.isArray(a) && a.every((x) => typeof x === 'string')) &&
    [s.hp, s.rad].every((n) => Number.isFinite(n) && n >= 0 && n <= 100) &&
    [s.at, s.time, s.revival, s.deaths, s.rescues, s.revivals, s.earned, s.balance, s.alive, s.storm].every(
      (n) => Number.isSafeInteger(n) && n >= 0
    )
  )
}

export const zoneLabels: Record<Zone, string> = {
  clear: 'Чисто',
  weak: 'Аномалія · слабка',
  mid: 'Аномалія · середня',
  contact: 'Аномалія · впритул',
  rad1: 'Радіація · слабка',
  rad2: 'Радіація · середня',
  rad3: 'Радіація · центр',
  core: 'Радіація · центр',
  shelter: 'Укриття',
  base3: 'Маяк',
  base4: 'Бандити',
  base5: 'Долг',
  base6: 'Воля',
  base7: 'МСОП'
}
export function eligible(team: number, zone: Zone) {
  const base = Number(zone.slice(4))
  return (
    zone.startsWith('base') && (team === 3 ? [3, 5, 6].includes(base) : base === ([0, 5, 6][team] ?? team))
  )
}
export function die(s: FieldState, cause: string) {
  if (s.dead) return
  wear(s, balance.suit.deathWear, 'Смерть')
  s.dead = cause
  if (s.zone === 'contact') s.contactDeath = true
  if (cause === 'Смертельна доза радіації') s.doseDeath = true
  observe(s)
  s.deaths++
  if (cause === 'Викид') s.stormDeaths++
  s.died = s.time
  s.revival = 0
  log(s, cause, 'death')
}
export function rescue(s: FieldState, value: string, event: string, kits: string[]) {
  if (!remaining(s)) return 'Час реанімації минув.'
  const code = value.trim().toUpperCase()
  if (!kits.some((k) => code === 'MARS:' + event + ':MED75:' + k))
    return 'Потрібна армійська аптечка цієї гри.'
  if (s.used.includes(code)) return 'Цю аптечку вже використано.'
  s.used = [...s.used, code]
  medicine(s, 'MED75')
  return ''
}
// Advance a private draft only. A second is the reference unit, including
// its order of exposure, drain, healing and lethal checks.
function revive(s: FieldState) {
  s.dead = ''
  s.hp = 100
  s.rad = 0
  s.revival = 0
  s.revivalStart = null
  s.revivals++
  if (s.own) s.home++
  log(s, 'Відродження · здоров’я 100%, радіація 0%', 'field', undefined, { vitals: ['hp', 'dose'] })
}
// Confirmed contact is a packet event. A later clear packet must not erase a lethal pair.
export function sensorReading(s: FieldState, zone: Zone) {
  s.zone = zone
  if (zone === 'contact' && !s.dead) {
    vitalChange(s, 'hp', zoneLabels.contact, -s.hp)
    s.hp = 0
    die(s, 'Загибель в аномалії')
  }
}
function resolveDeath(s: FieldState, lethal: boolean, damage: number, exposed: boolean, harm: number) {
  if (lethal) {
    s.rad = 100
    s.hp = Math.max(0, s.hp)
    die(s, exposed ? 'Викид' : 'Смертельна доза радіації')
  } else if (s.hp <= 0) {
    s.hp = 0
    die(
      s,
      damage
        ? 'Загибель в аномалії'
        : exposed
          ? 'Викид'
          : harm
            ? 'Смертельна доза радіації'
            : 'Здоров’я вичерпано'
    )
  }
}
function tickRevival(s: FieldState, home: boolean, team: number) {
  reconcileRevival(s)
  if (!s.revival && home && !remaining(s)) {
    s.own = team !== 3 || s.zone === 'base3'
    s.revivalStart = s.time
    s.revival = s.time + balance.recovery.revivalSeconds
    reconcileRevival(s)
    log(s, 'Початок відродження')
  } else if (s.revival && s.time >= s.revival) {
    revive(s)
  }
  return
}
function advanceDay(s: FieldState, day: number) {
  if (day !== s.day) {
    // Sample effects on the interval before resetting local deadlines. An absent
    // effect uses zero, which must never look active just before midnight.
    const shift = (s.day - day) / 1000
    s.time += shift
    s.day = day
    s.done = []
    if (s.dead) s.died += shift
    if (s.revival) {
      reconcileRevival(s)
      s.revival += shift
      s.revivalStart! += shift
    }
    for (const key of ['vodkaUntil', 'sciUntil'] as const) s[key] = Math.max(0, s[key] + shift)
  }
}
function healAtBase(s: FieldState, home: boolean) {
  if (home && s.hp < 100) {
    const healed = Math.min(100 - s.hp, (balance.homeHealing / 60) * (1 + healingBonus(s) / 100))
    vitalChange(s, 'hp', 'Лікування на базі', healed)
    s.hp += healed
  }
}
function countExposure(s: FieldState) {
  s.alive++
  s.streak++
  s.mid = s.zone === 'mid' ? s.mid + 1 : 0
  if (s.zone.startsWith('rad') || s.zone === 'core') s.exposure++
}
function step(s: FieldState, team: number, wakeShelter: boolean, day: number) {
  observe(s)
  // A timed effect covers the interval that ends at its deadline.
  const p = protection(s)
  const drinking = s.vodkaUntil > s.time
  s.time++
  advanceDay(s, day)
  const home = eligible(team, s.zone)
  cycle(s, wakeShelter)
  if (s.dead) {
    return tickRevival(s, home, team)
  }
  countExposure(s)
  if (s.zone === 'contact') {
    sensorReading(s, s.zone)
    return
  }
  const damage = s.zone === 'weak' || s.zone === 'mid' ? balance.anomaly[s.zone] : 0
  const hit = (damage / 60) * (1 - p.anomaly / 100)
  vitalChange(s, 'hp', zoneLabels[s.zone], -hit)
  s.hp -= hit
  if (damage) wear(s, ((damage / 60) * p.a) / 100, 'Аномалія')
  const dose = doseRate(s.zone) / 60
  const received = dose * (1 - p.radiation / 100)
  vitalChange(s, 'dose', zoneLabels[s.zone], received)
  s.rad += received
  if (dose) wear(s, (dose * p.r) / 200, 'Радіація', (dose * p.r) / 100)
  const exposed = s.storm > 0 && s.storm <= s.duration && !s.safe && !s.immune
  if (exposed) {
    const stormDose = (balance.emission.dosePerMinute / 60) * (1 - p.emission / 100)
    vitalChange(s, 'dose', 'Викид', stormDose)
    s.rad += stormDose
    wear(
      s,
      ((balance.suit.emissionWearBase / 60) * p.e) / 200,
      'Викид',
      ((balance.emission.dosePerMinute / 60) * p.e) / 100
    )
  }
  const lethal = s.rad >= 100 - 1e-9
  s.vodkaUntil = Math.min(s.vodkaUntil, s.time + balance.drink.maximumSeconds)
  if (drinking && !lethal) {
    const d = Math.min(s.rad, drinkRate(s) / 60)
    vitalChange(s, 'dose', 'Горілка', -d)
    s.removed += d
    s.rad -= d
    if (s.rad < 1e-9) s.rad = 0
    if (Math.abs(s.removed - 50) < 1e-9) s.removed = 50
  }
  const harm = doseHarm(s) / 60
  if (harm && s.suit?.dur === 0) wear(s, 0, 'Висока доза')
  vitalChange(s, 'hp', 'Висока доза', -harm)
  s.hp -= harm
  healAtBase(s, home)
  resolveDeath(s, lethal, damage, exposed, harm)
}

function tick(s: FieldState, team: number, wakeShelter = false, day = s.day) {
  const last = s.chargeLast && s.storm === 1
  step(s, team, wakeShelter, day)
  if (last) completeEmission(s)
  unlock(s)
}
export function advance(s: FieldState, team: number, seconds: number) {
  for (let i = 0; i < seconds; i++) tick(s, team)
}
export function needsWakeSignal(s: FieldState, now: number, connected: boolean) {
  if (!s.day) return false
  const gap = Math.floor((now - s.day) / 1000) - s.time
  if (gap <= 5 || gap > 6 * 3600) return false
  if (gap > 90 && (connected || s.zone !== 'clear')) return true
  if (s.storm && s.storm - s.duration <= gap) return true
  return !!s.schedule?.some(({ minute, seconds }, i) => {
    const start = minute * 60
    const today = !s.done.includes(i) && start + seconds > s.time && start <= s.time + gap
    const tomorrow = midnight(now) > s.day && start <= Math.floor((now - midnight(now)) / 1000)
    return today || tomorrow
  })
}
function resumeField(s: FieldState, team: number, now: number, gap: number, reading: Zone | undefined) {
  s.speed = 1
  const previous = s.zone
  const changed = gap > 90 && reading !== previous
  const sheltered = reading === 'shelter' || reading?.startsWith('base')
  const boundary = midnight(now)
  let missedStart = s.storm >= s.duration
  for (let i = 0; i < gap; i++) {
    const day = s.day + (s.time + 1) * 1000 >= boundary ? boundary : s.day
    s.zone = changed && i >= 60 ? 'clear' : previous
    // A whole emission missed during sleep cannot earn an exposed survivor credit.
    if (missedStart && s.storm === 1 && !s.dead && !s.safe && !s.immune && !sheltered) {
      s.rad = 100
      die(s, 'Викид')
    }
    tick(s, team, sheltered, day)
    if (s.storm >= s.duration || (s.chargeLast && s.storm === s.duration - 1)) missedStart = true
  }
  s.zone = reading ?? (changed ? 'clear' : previous)
  s.at = now
  return
}
function rebaseDay(s: FieldState, local: number, day: number) {
  // Live saves use local midnight as the epoch. Older relative clocks
  // move to today's clock without replaying previously simulated hours.
  const shift = s.day ? Math.floor((s.day - day) / 1000) : local - s.time
  const delta = local - s.time - shift
  for (const key of ['vodkaUntil', 'sciUntil'] as const) s[key] = s[key] ? Math.max(0, s[key] + shift) : 0
  if (s.dead) {
    s.died += shift
    if (s.revival) {
      reconcileRevival(s)
      s.revivalStart! += shift
      s.revival += shift
      if (s.revival <= local) revive(s)
    }
  }
  s.pendingEffects = []
  s.day = day
  s.time = local
  s.done = []
  // A new session or backwards clock adjustment does not replay elapsed time.
  if (s.storm > 0 && s.storm > delta) s.storm -= delta
  else {
    s.storm = 0
    s.safe = false
    s.immune = false
    s.outside = false
  }
}
export function elapsed(s: FieldState, team: number, now: number, training = false, reading?: Zone) {
  if ((!training || s.schedule !== null) && s.day) {
    const gap = Math.floor((now - s.day) / 1000) - s.time
    if (gap > 6 * 3600) {
      s.storm = 0
      s.safe = s.immune = s.outside = false
      s.zone = reading ?? 'clear'
    }
    if (gap > 0 && gap <= 6 * 3600) {
      return resumeField(s, team, now, gap, reading)
    }
  }
  if (!training || s.schedule !== null) {
    s.speed = 1
    const day = midnight(now),
      local = Math.floor((now - day) / 1000)
    if (day !== s.day) {
      rebaseDay(s, local, day)
    } else {
      const gap = local - s.time
      if (gap > 0 && gap <= 5) advance(s, team, gap)
      else if (gap !== 0) {
        s.time = local
        if (s.storm) {
          // Rebase any active countdown when the phone clock moves backwards.
          s.storm = Math.max(1, s.storm - gap)
        }
      }
    }
    s.at = now
    return
  }
  const gap = Math.floor((now - s.at) / 1000)
  if (gap > 0) advance(s, team, s.speed)
  if (gap !== 0) s.at = gap < 0 ? now : s.at + gap * 1000
}
