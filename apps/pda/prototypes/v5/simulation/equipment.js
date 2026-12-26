import { record } from './events.js'
import { goods } from './catalog.js'

export function itemValue({ p }, code) {
  return code === 'MED' ? p.hp : code === 'RAD' ? p.rad : p.suit
}
export function itemBlock({ p }, code) {
  if (code === 'MED' && p.hp >= 100) return 'Здоров’я повне'
  if (code === 'RAD' && p.rad === 0) return 'Доза 0%'
  if (code === 'SUIT' && p.suit === 20) return 'Уже вдягнено'
  return ''
}

export function useItem(player, uid, index) {
  const code = player.items[index]
  if (!code || itemBlock({ p: player }, code)) return null
  const next = { ...player, items: player.items.filter((_, i) => i !== index) }
  if (code === 'SUIT') next.suit = 20
  if (code === 'MED') next.hp = Math.min(100, next.hp + 25)
  if (code === 'RAD') next.rad = Math.max(0, next.rad - 20)
  const label = { MED: 'Здоров’я', RAD: 'Доза', SUIT: 'Захист' }[code]
  const detail =
    player.offline && code !== 'SUIT'
      ? 'Використано без зв’язку з датчиком'
      : label + ' ' + itemValue({ p: player }, code) + '% → ' + itemValue({ p: next }, code) + '%'
  return record(next, uid, 'kit', goods[code], { detail: detail }).player
}
