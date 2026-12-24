import { equip, suits, traderSuits, type Suit } from './equipment.ts'
import { medicine, medicines } from './items.ts'
import type { FieldState } from './fieldState.ts'
import { displayCall, type Operation } from './operations.ts'
export function catalog(shop: string) {
  if (shop !== 'T1' && shop !== 'T2') return []
  const prices =
    shop === 'T1'
      ? { MED50: 300, MED75: 600, ANTI: 400, VODKA: 100, ANABIO: 1000 }
      : { MED50: 350, MED75: 650, SCI: 1500, ANTI: 350, VODKA: 120, ANABIO: 900 }
  return [
    ...Object.entries(prices).map(([item, amount]) => ({
      item,
      amount: amount as number,
      name: medicines[item as keyof typeof medicines]
    })),
    ...traderSuits[shop].map((k) => ({ item: 'SUIT-' + k, amount: suits[k].price, name: suits[k].name }))
  ]
}
export function quote(item: string, dur: number, discount: number) {
  if (
    !Object.hasOwn(suits, item) ||
    !Number.isInteger(dur) ||
    dur < 0 ||
    dur >= 100 ||
    ![0, 5, 10, 15].includes(discount)
  )
    return 0
  return Math.ceil((((suits[item as Suit].price * (100 - dur)) / 100) * 0.7 * (1 - discount / 100)) / 10) * 10
}
export function repairRequest(raw: string, event: string) {
  const [prefix, game, type, to, item, dur, discount, ...extra] = raw.trim().split(':')
  if (
    prefix !== 'MARS' ||
    game !== event ||
    type !== 'REPR' ||
    !/^[a-zA-Z0-9-]{1,96}$/.test(to) ||
    !/^\d{1,2}$/.test(dur) ||
    !/^\d{1,2}$/.test(discount) ||
    extra.length > 1 ||
    (extra.length === 1 && !extra[0].startsWith('name='))
  )
    return
  let call = ''
  if (extra.length) {
    try {
      call = displayCall(decodeURIComponent(extra[0].slice(5)))
    } catch {
      return
    }
    if (!call) return
  }
  const amount = quote(item, +dur, +discount)
  if (amount)
    return { kind: 'RPR', ...(call ? { call } : {}), to, item, amount, dur: +dur, discount: +discount }
}
export function validTrade(o: Operation) {
  if (o.kind === 'RPR')
    return (
      !!o.to &&
      !!o.item &&
      !!quote(o.item, o.dur!, o.discount!) &&
      (o.amount === 0 || o.amount === quote(o.item, o.dur!, o.discount!))
    )
  return o.kind === 'SALE' && catalog(o.shop!).some((g) => g.item === o.item && g.amount === o.amount)
}
export function purchase(s: FieldState, o: Operation) {
  if (s.dead || !validTrade(o) || s.balance < o.amount!) return ''
  if (o.kind === 'RPR') {
    if (!s.suit || s.suit.kind !== o.item || s.suit.dur === 100) return ''
    s.suit = { ...s.suit, dur: 100 }
    s.repairs++
    s.gearHistory = [s.time + ' с · Ремонт · 100%', ...s.gearHistory].slice(0, 100)
    return 'Ремонт'
  }
  const g = catalog(o.shop!).find((g) => g.item === o.item)!
  const ok = g.item.startsWith('SUIT-')
    ? equip(s, g.item.slice(5) as Suit)
    : medicine(s, g.item as keyof typeof medicines, true)
  return ok ? g.name : ''
}
