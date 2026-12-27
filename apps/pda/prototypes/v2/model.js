const teams = Object.keys(factions)
const zones = [
  'Чисто',
  'Аномалія −10',
  'Аномалія −50',
  'Впритул',
  'Радіація +5/3′',
  'Радіація +5',
  'Радіація +10',
  'Укриття',
  ...teams.map((t) => factions[t][1]),
  'Пси-маяк',
  'Монстр'
]
const quests = [
  [
    'Посилка',
    'Торговець',
    1500,
    'Забрати посилку на старому посту',
    'Доставити до схованки',
    'Повернутися до торговця'
  ],
  [
    'Заміри фону',
    'Х.І.М.І.К.',
    2000,
    'Замір біля мосту',
    'Замір у кар’єрі',
    'Замір на вежі',
    'Передати звіт хімікам'
  ]
]
const items = {
  MED: ['Аптечка', 50],
  ARMY: ['Армійська аптечка', 75],
  SCI: ['Наукова аптечка', 100],
  RAD: ['Антирад', 0],
  BIO: ['Анабіотик', 0],
  BAR: ['Горілка', 0]
}
const suits = ['Без костюма', 'Куртка новачка', 'Комбінезон', 'Науковий костюм', 'Екзоскелет']
const prices = [0, 300, 600, 900, 1500]
function fresh() {
  return {
    name: '',
    team: 'neutral',
    hp: 100,
    rad: 0,
    time: 0,
    zone: 0,
    elapsed: 0,
    dead: false,
    kills: 0,
    storm: 0,
    bio: false,
    drink: 0,
    cash: 2000,
    money: 0,
    suit: 0,
    helmet: false,
    progress: [-1, -1],
    track: 0,
    used: [],
    log: [],
    notes: [],
    ended: false,
    online: true,
    leader: false,
    recruit: false
  }
}
const limit = (n) => Math.min(100, Math.max(0, n))
const clock = (n) =>
  [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60].map((x) => String(x).padStart(2, '0')).join(':')
function record(msg) {
  s.log.unshift([clock(s.time), msg])
}
function death(reason) {
  if (s.dead) return
  s.dead = true
  s.hp = 0
  s.elapsed = 0
  s.kills++
  record('Загибель · ' + reason)
}
function base() {
  return s.zone >= 8 && s.zone <= 11
}
function respawn() {
  return base() && (s.team === 'free' || teams[s.zone - 8] === s.team)
}
function move(z) {
  if (s.zone === z) return
  s.zone = z
  s.elapsed = 0
  record(zones[z])
  if (z === 3) death('Аномалія')
}
function sheltered() {
  return s.bio || base() || s.zone === 7
}
function rates() {
  const factor = 1 - s.suit * 0.1
  const anomaly = ([0, 10, 50][s.zone] || 0) * factor
  const psi = s.zone === 12 && !s.helmet ? 10 : 0
  const poison = s.rad >= 50 - 1e-7 ? 5 : 0
  const emission = s.storm > 0 && s.storm <= 600 && !sheltered() ? 50 : 0
  const radiation = ({ 4: 5 / 3, 5: 5, 6: 10 }[s.zone] || 0) * factor
  return {
    damage: anomaly + psi + poison,
    dose: radiation + emission,
    anomaly,
    psi,
    poison,
    emission,
    radiation
  }
}
function advance(n) {
  if (!s.name || s.ended) return
  for (let i = 0; i < n; i++) {
    s.time++
    s.elapsed++
    const { damage, dose } = rates()
    if (s.storm && !--s.storm) {
      s.bio = false
      record('Викид завершився')
    }
    if (s.storm === 600) record('Почався викид')
    const drink = s.drink > 0 && --s.drink % 60 === 0
    if (s.dead) {
      if (respawn() && s.elapsed >= 30) {
        s.hp = 100
        s.rad = 0
        s.dead = false
        s.elapsed = 0
        record('Відродження')
      }
      continue
    }
    s.hp = limit(s.hp - damage / 60)
    s.rad = limit(s.rad + dose / 60)
    if (s.hp < 1e-7 || s.rad > 99.999999) {
      if (s.rad > 99.999999) s.rad = 100
      death(s.rad === 100 ? 'Опромінення' : 'Втрата здоров’я')
      continue
    }
    if (drink) s.rad = limit(s.rad - 5)
    if (base() && s.elapsed % 180 === 0) s.hp = limit(s.hp + 5)
  }
}
function done(i) {
  return s.progress[i] === quests[i].length - 3
}
function step(i) {
  if (done(i)) return 'Вже виконано'
  const q = quests[i],
    p = ++s.progress[i]
  if (!p) s.track = i
  if (done(i)) {
    s.money += q[2]
    if (s.progress[1 - i] >= 0 && !done(1 - i)) s.track = 1 - i
  }
  record(q[0] + ' · ' + (done(i) ? 'Виконано +' + q[2] + ' ₴' : q[p + 3]))
}
function noEffect(k) {
  if (s.used.includes(k)) return 'Вже використано'
  if (k === 'BIO') return s.bio ? 'Захист уже активний' : !s.storm ? 'Зачекайте на тривогу' : ''
  if (k === 'RAD' && !s.rad) return 'Доза вже нульова'
  if (k === 'SCI' && s.rad) return ''
  return items[k][1] && s.hp >= 100 ? 'Здоров’я повне' : ''
}
function use(code) {
  if (!Object.hasOwn(items, code)) return 'Невідомий код'
  if (noEffect(code)) return noEffect(code)
  if (code === 'BIO' && !s.storm) return 'Доступно лише під час тривоги або викиду'
  if (code === 'BIO') s.bio = true
  if (code === 'BAR') s.drink = 600
  if (code === 'SCI' || code === 'RAD') s.rad = 0
  s.hp = limit(s.hp + items[code][1])
  s.used.push(code)
  record(items[code][0] + ' · застосовано')
}
function pay(from, cost, msg) {
  if (s[from] < cost) return 'Недостатньо коштів'
  s[from] -= cost
  record(msg + ' · −' + cost + ' ₴')
}
