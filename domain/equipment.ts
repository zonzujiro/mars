import { log, suits, bonus, type Suit, type FieldState } from './fieldState.ts'
export { equipment, suits, bonus, type Suit } from './fieldState.ts'
function record(s: FieldState, text: string) {
  const line = log(s, text, 'gear')
  s.gearHistory = [line, ...s.gearHistory].slice(0, 100)
}
export function equip(s: FieldState, kind: Suit) {
  if (s.dead || !Object.hasOwn(suits, kind)) return false
  s.worn = [...new Set([...s.worn, kind])]
  s.suit = { kind, dur: 100 }
  record(s, 'Вдягнуто · ' + suits[kind].name)
  return true
}
export function protection(s: FieldState) {
  const factor = s.suit ? Math.min(1, s.suit.dur / 50) : 0
  const d = s.suit ? suits[s.suit.kind] : suits.JACK
  const a = d.a * factor,
    r = d.r * factor,
    e = d.e * factor
  return {
    a,
    r,
    e,
    anomaly: Math.min(60, a + 5 * bonus(s, 'dance', 'walker')),
    radiation: Math.min(60, r + 5 * bonus(s, 'liq') + (s.sciUntil > s.time ? 5 : 0)),
    emission: Math.min(60, e + 5 * bonus(s, 'made', 'chem'))
  }
}
export function wear(s: FieldState, x: number, source: string) {
  if (!s.suit) return
  if (s.suit.dur <= 0) {
    s.suit = null
    record(s, 'Костюм зруйновано')
    return
  }
  if (!x) return
  const death = source === 'Смерть'
  if (!death) s.absorbed += x
  const dur = Math.max(
    0,
    s.suit.dur - x * (death ? 1 : 1 - 0.08 * bonus(s, 'fash') - 0.05 * bonus(s, 'skin'))
  )
  if (death || Math.floor(dur) !== Math.floor(s.suit.dur)) record(s, source + ' · ' + dur.toFixed(1) + '%')
  s.suit = { ...s.suit, dur }
}
export function repair(s: FieldState) {
  if (!s.suit || s.suit.dur === 100) return null
  const { kind } = s.suit,
    dur = Math.floor(s.suit.dur),
    discount = 5 * bonus(s, 'arch', 'listen', 'fix')
  return {
    kind,
    dur,
    discount,
    cost: Math.ceil((((suits[kind].price * (100 - dur)) / 100) * 0.7 * (1 - discount / 100)) / 10) * 10
  }
}

export const traderSuits: Record<'T1' | 'T2', Suit[]> = { T1: ['JACK', 'STALK'], T2: ['SCI', 'MIL', 'EXO'] }
