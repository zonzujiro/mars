// Numeric indices 1–4 are the existing pilot identities.
export const teams = ['', 'Привид', 'Х.І.М.І.К.', 'Вільні', 'Бандити', 'Долг', 'Воля', 'МСОП']
export const zones = [
  'clear',
  'weak',
  'mid',
  'contact',
  'rad1',
  'rad2',
  'rad3',
  'core',
  'shelter',
  'base3',
  'base4',
  'base5',
  'base6',
  'base7'
] as const
export type Zone = (typeof zones)[number]
export type Profile = { avatar: string; photo: string; spec: string; origin: string; names: string[] }
export function initialField(id: string, profile: Profile, now: number) {
  return {
    version: 1,
    id,
    profile,
    at: now,
    time: 0,
    zone: 'clear' as Zone,
    hp: 100,
    rad: 0,
    dead: '',
    died: 0,
    revival: 0,
    deaths: 0,
    rescues: 0,
    revivals: 0,
    earned: 0,
    balance: 0,
    alive: 0,
    used: [] as string[],
    history: [] as string[],
    storm: 0,
    safe: false
  }
}
export type FieldState = ReturnType<typeof initialField>
export function validField(s: FieldState) {
  if (
    !s?.id ||
    typeof s.id !== 'string' ||
    s.version !== 1 ||
    !zones.includes(s.zone) ||
    typeof s.dead !== 'string' ||
    typeof s.safe !== 'boolean'
  )
    return false
  const p = s.profile
  return (
    p &&
    [p.spec, p.origin, p.photo, p.avatar].every((x) => typeof x === 'string') &&
    [p.names, s.used, s.history].every((a) => Array.isArray(a) && a.every((x) => typeof x === 'string')) &&
    [s.hp, s.rad].every((n) => Number.isFinite(n) && n >= 0 && n <= 100) &&
    [
      s.at,
      s.time,
      s.revival,
      s.died,
      s.deaths,
      s.rescues,
      s.revivals,
      s.earned,
      s.balance,
      s.alive,
      s.storm
    ].every((n) => Number.isSafeInteger(n) && n >= 0)
  )
}

export const zoneLabels: Record<Zone, string> = {
  clear: 'Чисто',
  weak: 'Аномалія · слабка',
  mid: 'Аномалія · середня',
  contact: 'Аномалія · впритул',
  rad1: 'Радіація · слабка',
  rad2: 'Радіація · середня',
  rad3: 'Радіація · потужна',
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
export function remaining(s: FieldState) {
  if (!s.dead || s.dead === 'Викид' || s.dead === 'Смертельна доза радіації') return 0
  return Math.max(0, 90 - (s.time - s.died))
}
export function log(s: FieldState, message: string) {
  s.history = [s.time + ' с · ' + message, ...s.history].slice(0, 100)
}
export function die(s: FieldState, cause: string) {
  if (s.dead) return
  s.dead = cause
  s.deaths++
  s.died = s.time
  s.revival = 0
  log(s, cause)
}
export function rescue(s: FieldState, value: string, event: string, kits: string[]) {
  if (!remaining(s)) return 'Час реанімації минув.'
  const code = value.trim().toUpperCase()
  if (!kits.some((k) => code === 'MARS:' + event + ':MED75:' + k))
    return 'Потрібна армійська аптечка цієї гри.'
  if (s.used.includes(code)) return 'Цю аптечку вже використано.'
  s.used = [...s.used, code]
  s.rescues++
  s.hp = 30
  s.dead = ''
  s.revival = 0
  log(s, 'Здоров’я · реанімація до 30%')
  return ''
}
// Advance a private draft only. A second is the reference unit, including
// its order of exposure, drain, healing and lethal checks.
function step(s: FieldState, team: number) {
  s.time++
  const home = eligible(team, s.zone)
  if (s.storm > 0) {
    if (!s.dead && (s.zone.startsWith('base') || s.zone === 'shelter')) s.safe = true
    s.storm--
  }
  if (s.dead) {
    if (!s.revival && home && !remaining(s)) {
      s.revival = s.time + 900
      log(s, 'Початок відродження')
    } else if (s.revival && s.time >= s.revival) {
      s.dead = ''
      s.hp = 100
      s.rad = 0
      s.revival = 0
      s.revivals++
      log(s, 'Відродження · здоров’я 100%, радіація 0%')
    }
    return
  }
  s.alive++
  if (s.zone === 'contact') {
    s.hp = 0
    die(s, 'Загибель в аномалії')
    return
  }
  const damage = s.zone === 'weak' ? 10 : s.zone === 'mid' ? 50 : 0
  s.hp -= damage / 60
  s.rad +=
    s.zone === 'rad1'
      ? 5 / 180
      : s.zone === 'rad2'
        ? 5 / 60
        : s.zone === 'rad3'
          ? 10 / 60
          : s.zone === 'core'
            ? 25 / 60
            : 0
  const exposed = s.storm > 0 && s.storm <= 600 && !s.safe
  if (exposed) s.rad += 100 / 60
  if (s.rad >= 50) s.hp -= 0.1
  if (home) s.hp = Math.min(100, s.hp + 5 / 180)
  if (s.rad >= 100) {
    s.rad = 100
    s.hp = Math.max(0, s.hp)
    die(s, exposed ? 'Викид' : 'Смертельна доза радіації')
  } else if (s.hp <= 0) {
    s.hp = 0
    die(s, damage ? 'Загибель в аномалії' : 'Здоров’я вичерпано')
  }
}
export function advance(s: FieldState, team: number, seconds: number) {
  const hp = s.hp,
    rad = s.rad
  for (let i = 0; i < seconds; i++) step(s, team)
  const diff = (n: number) => String(Math.round(n * 100) / 100)
  if (Math.floor(hp) !== Math.floor(s.hp)) log(s, 'Здоров’я · ' + diff(s.hp) + '% · ' + zoneLabels[s.zone])
  if (Math.floor(rad) !== Math.floor(s.rad)) log(s, 'Радіація · ' + diff(s.rad) + '% · ' + zoneLabels[s.zone])
}
export function elapsed(s: FieldState, team: number, now: number) {
  const gap = Math.floor((now - s.at) / 1000)
  if (!gap) return
  if (gap > 0 && gap <= 5) advance(s, team, gap)
  else if (gap > 5) {
    s.time += gap
    s.storm = Math.max(0, s.storm - gap)
  }
  s.at = gap < 0 ? now : s.at + gap * 1000
}
