import { equip, suits, type Suit, bonus } from './equipment.ts'
export { bonus }
import type { Info } from '../contracts/package.ts'
import { log, remaining, type FieldState } from './fieldState.ts'
export { supplies } from './fieldState.ts'

export const medicines = {
  MED50: 'Звичайна аптечка',
  MED75: 'Армійська аптечка',
  SCI: 'Наукова аптечка',
  ANTI: 'Антирад',
  VODKA: 'Чарка горілки',
  ANABIO: 'Анабіотик'
}
type Medicine = keyof typeof medicines
export const announced = (s: FieldState) =>
  s.storm > 0 && s.storm <= (s.duration ?? 600) + 300 + 30 * bonus(s, 'vet')
export function inject(s: FieldState) {
  if (s.dead || !announced(s) || s.immune || !s.reserve) return false
  s.reserve--
  s.immune = true
  log(s, 'Вколото анабіотик')
  return true
}
export function medicine(s: FieldState, k: Medicine, purchased = false) {
  if (s.dead) {
    if (k !== 'MED75' || !remaining(s)) return false
    s.dead = ''
    s.hp = 30
    s.revival = 0
    s.rescues++
  } else {
    const strength = 1 + 0.05 * bonus(s, 'hair', 'medic')
    switch (k) {
      case 'MED50':
      case 'MED75':
        s.hp = Math.min(100, s.hp + (k === 'MED50' ? 50 : 75) * strength)
        break
      case 'ANTI':
        s.rad = 0
        break
      case 'SCI':
        s.hp = 100
        s.rad = 0
        s.scientific++
        if (bonus(s, 'sci')) s.sciUntil = s.time + 600
        break
      case 'VODKA':
        s.drinks++
        s.vodkaUntil = s.time + 600 + 60 * bonus(s, 'bar')
        break
      case 'ANABIO':
        if (purchased) s.reserve++
        else if (announced(s)) s.immune = true
        else return false
    }
  }
  if (['MED50', 'MED75', 'SCI'].includes(k)) s.meds++
  log(s, medicines[k])
  return true
}
export function scan(s: FieldState, raw: string, g: Info) {
  const value = raw.trim()
  const note = [g.mapCode, g.audioCode].indexOf(value)
  if (note >= 0) {
    const title = note ? g.audioTitle : g.mapTitle
    if (s.notes.includes(value)) return 'У журналі · ' + title
    s.notes = [...s.notes, value]
    log(s, title)
    return 'Новий запис · ' + title
  }
  if (!s.dead && /^MARS:ID:1:[a-zA-Z0-9-]{1,64}$/.test(value)) return 'ID гравця · ' + value.slice(10)
  const code = value.toUpperCase()
  const [prefix, event, k, id, target, ...rest] = code.split(':')
  const invalid = s.dead ? 'Потрібна армійська аптечка цієї гри.' : 'Невідомий код цієї гри.'
  if (prefix !== 'MARS' || event !== g.id.toUpperCase() || !id) return invalid
  if (s.dead && k !== 'MED75') return invalid
  if (['REPR', 'HAND'].includes(k)) return 'Цей код сканує торговець.'
  if (k === 'SUM') return 'Цей код сканує організатор.'
  if (['JOIN', 'ORG', 'SALE', 'RPR', 'PAY'].includes(k)) return 'Код для іншої операції · ' + k
  if (rest.length) return invalid
  if (
    !(k === 'MED75' && target === undefined && g.field?.armyKits.includes(id)) &&
    !g.field?.stock?.includes(code.split(':').slice(2).join(':'))
  )
    return invalid
  if (target && target !== s.id.toUpperCase()) return 'Призначено іншому гравцю.'
  if (s.used.includes(code)) return 'Цей код уже використано.'
  if (k === 'SUIT') {
    const kind = id.split('-')[0] as Suit
    if (!equip(s, kind)) return invalid
    s.used = [...s.used, code]
    return 'Вдягнуто · ' + suits[kind].name
  }
  if (!Object.hasOwn(medicines, k)) return invalid
  if (!medicine(s, k as Medicine)) return s.dead ? invalid : 'Анабіотик діє лише під час оголошеного викиду.'
  s.used = [...s.used, code]
  return medicines[k as Medicine] + ' · застосовано'
}
