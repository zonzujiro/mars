import type { FieldState } from './fieldState.ts'
import type { Envelope } from './operations.ts'
export const awards =
  'first wolf hair unkill dance walker darwin glow liq tan made chem vet medic sci cure bar breath coin rich rich50 gen arch listen fash skin fix phoenix loyal legend hSmoke hCat hBroke hVodka hWard'.split(
    ' '
  )
export const factions = [1, 2, 4, 5, 6, 7]
export function command(s: FieldState, b: Envelope, raw: string) {
  if (!b.to || !b.key || b.key !== s.publicKey) return ''
  if (b.kind === 'ROLE' && Number.isSafeInteger(b.stamp) && b.stamp! > s.rolesAt) {
    if (b.item === 'plain') {
      s.deputy=''
      s.leader = ''
      s.trader = ''
    } else if (b.item === 'lead' && factions.includes(b.team!)) {
      s.deputy=''
      s.leader = raw
      s.faction = b.team!
    } else if (b.item === 'trader') s.trader = raw
    else return ''
    s.rolesAt = b.stamp!
    return (
      'Роль оновлено · ' +
      (b.item === 'lead'
        ? 'Лідер · Модулі → Керування фракцією'
        : b.item === 'trader'
          ? 'Торговець · Модулі → Торгівля'
          : 'Повноваження знято')
    )
  }
  if ((b.kind === 'HEAL' && !s.dead) || (b.kind === 'REV' && s.dead)) {
    s.dead = ''
    s.hp = 100
    s.rad = 0
    s.revival = 0
    return 'Відновлено здоров’я'
  }
  if (b.kind === 'ACH' && awards.includes(b.item!) && !s.perks.includes(b.item!)) {
    s.perks = [...s.perks, b.item!]
    s.unseen = [...s.unseen, b.item!]
    s.granted = { ...s.granted, [b.item!]: Date.now() }
    return 'Досягнення отримано'
  }
  return ''
}
