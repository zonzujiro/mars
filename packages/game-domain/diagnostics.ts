import { printCard } from './cards.ts'
import { balance } from './balance.ts'
import { initialField, advance, die, type FieldState, type Zone } from './field.ts'
import { fixture } from './lab.ts'
import { Peers, stock } from './labExchange.ts'
import { announced, medicine, scan } from './items.ts'
import { trigger } from './emissions.ts'
import { Detector } from './sensor.ts'
import { records } from './missions.ts'
import { score, stats, unlock } from './results.ts'
import { receive } from './exchange.ts'
import { keys, seal } from './operations.ts'

const make = () => {
  const s = initialField(crypto.randomUUID(), { avatar: '', photo: '', spec: '', origin: '', names: [] }, 0)
  s.faction = 3
  return s
}
const go = (s: FieldState, n: number, z: Zone = s.zone) => {
  s.zone = z
  advance(s, s.faction, n)
}
const round = (n: number) => +n.toFixed(2)
type Value = number | string | boolean
function check(
  name: string,
  expected: Value[],
  run?: (s: FieldState, g: ReturnType<typeof fixture>) => Value[] | Promise<Value[]>
) {
  return { name, expected, run: run ? () => run(make(), fixture()) : undefined }
}
function survivalChecks() {
  return [
    check('Аптечки', [40, 70, 100, 0, 100], (s) => {
      s.hp = 10
      s.rad = 40
      medicine(s, 'MED50')
      const a = s.hp
      s.hp = 10
      medicine(s, 'MED75')
      const b = s.hp
      medicine(s, 'SCI')
      const c = s.rad,
        healed = s.hp
      s.hp = 90
      medicine(s, 'MED50')
      return [a, b, healed, c, s.hp]
    }),
    check('Антирад', [0], (s) => {
      s.rad = 70
      medicine(s, 'ANTI')
      return [s.rad]
    }),
    check('Горілка · хвилина і межа', [20 - balance.radiation.drinkRemoval, 3600], (s) => {
      s.rad = 20
      medicine(s, 'VODKA')
      go(s, 60)
      for (let i = 0; i < 8; i++) medicine(s, 'VODKA')
      return [round(s.rad), s.vodkaUntil - s.time]
    }),
    check('Повтор і підробка', [1, true], (s, g) => {
      s.hp = 1
      stock(s, g, 'MED50:A')
      const before = JSON.stringify(s)
      if (!s.used[0]) throw Error('Missing diagnostic code')
      scan(s, s.used[0], g)
      scan(s, 'MARS:' + g.id + ':MED50:FAKE', g)
      return [s.used.length, before === JSON.stringify(s)]
    }),
    check('Пороги сигналу', [true], (s) => {
      const d = new Detector()
      const boundaries = [
        'clear weak',
        'weak mid',
        'mid contact',
        'clear rad1',
        'rad1 rad2',
        'rad2 rad3',
        'clear base3'
      ]
      return [
        boundaries.every((pair, i) => {
          const base = s.thresholds[i]
          if (base === undefined) return false
          const threshold = base + s.offset
          const read = (v: number) => d.receive((i < 3 ? 'A' : i === 6 ? 'B' : 'R') + '|1|1|' + v, 0, s)
          const [lo, hi] = pair.split(' ')
          return (
            read(threshold - 1) === lo &&
            read(threshold) === (i === 2 ? 'mid' : hi) &&
            read(threshold) === hi &&
            read(threshold - 1) === lo
          )
        })
      ]
    }),
    check('Аномалії', [100 - balance.anomaly.weak, 100 - balance.anomaly.mid, true], (s) => {
      go(s, 60, 'weak')
      const a = round(s.hp)
      s.hp = 100
      go(s, 60, 'mid')
      const b = round(s.hp)
      go(s, 1, 'contact')
      return [a, b, !!s.dead]
    }),
    check('Доза за хвилину', Object.values(balance.radiation.dosePerMinute), (s) =>
      (['rad1', 'rad2', 'rad3'] as const).map((z) => {
        s.rad = 0
        go(s, 60, z)
        return round(s.rad)
      })
    ),
    check(
      'Шкода від дози',
      [100, ...balance.radiation.damageBands.map((b) => round(100 - b.loss)), true],
      (s) => {
        const results = [
          balance.radiation.damageBands[0].from - 1,
          ...balance.radiation.damageBands.map((b) => b.from)
        ].map((dose) => {
          s.hp = 100
          s.rad = dose
          go(s, 60)
          return round(s.hp)
        })
        s.rad = 100
        go(s, 1)
        return [...results, !!s.dead]
      }
    ),
    check('Лікування на базі', [50, round(50 + 3 * balance.homeHealing)], (s) => {
      s.hp = 50
      go(s, 180, 'base4')
      const a = s.hp
      go(s, 180, 'base3')
      return [a, round(s.hp)]
    })
  ]
}
function recoveryChecks() {
  return [
    check('Попередження', [false, true, 300], (s) => {
      s.schedule = [{ minute: 6, seconds: 600 }]
      go(s, 59)
      const a = announced(s)
      go(s, 1)
      return [a, announced(s), s.storm - s.duration]
    }),
    check('Викид просто неба', [false, true], (s) => {
      trigger(s, 600, 0)
      go(s, Math.ceil(6000 / balance.emission.dosePerMinute) - 1)
      const a = !!s.dead
      go(s, 1)
      return [a, !!s.dead]
    }),
    check('Укриття й база', [true, false, true, false], (s) =>
      (['shelter', 'base4'] as const).flatMap((z) => {
        trigger(s, 600, 0)
        go(s, 1, z)
        const a = s.safe
        go(s, 599, 'clear')
        return [a, s.safe || !!s.dead]
      })
    ),
    check('Анабіотик', [true, 1, false, false], (s) => {
      trigger(s, 600, 300)
      const a = medicine(s, 'ANABIO')
      go(s, 900)
      return [a, s.drugSurvivals, s.immune, !!s.dead]
    }),
    check('Реанімація', [true, 15, false], (s) => {
      die(s, 'Тест')
      go(s, 89)
      const a = medicine(s, 'MED75'),
        b = s.hp
      die(s, 'Тест')
      go(s, 91)
      return [a, b, medicine(s, 'MED75')]
    }),
    check('Відродження', [0, true, false, 100], (s) => {
      die(s, 'Тест')
      go(s, 95, 'base4')
      const a = s.revival
      go(s, 1, 'base3')
      go(s, 899, 'clear')
      const b = !!s.dead
      go(s, 1)
      return [a, b, !!s.dead, s.hp]
    }),
    check('Костюм', [Math.round(100 - balance.anomaly.weak * 0.6), true, 85], (s, g) => {
      stock(s, g, 'SUIT:EXO')
      go(s, 60, 'weak')
      const a = s.suit!.dur < 100
      s.suit!.dur = 100
      die(s, 'Тест')
      return [Math.round(s.hp), a, s.suit!.dur]
    }),
    check('Купівля й ремонт', [2000, 700, 100], async (s, g) => {
      const p = new Peers()
      s.balance = 5000
      await p.act(s, g, 'SALE:SUIT-JACK:T1')
      const a = s.balance
      s.suit!.dur = 50
      await p.act(s, g, 'REPR')
      return [a, s.balance, s.suit!.dur]
    })
  ]
}
export function checks(qr?: (text: string) => Promise<string>) {
  return [
    ...survivalChecks(),
    ...recoveryChecks(),
    check('Підписана картка', [10, 10, 40, 40], async (s, g) => {
      const key = await keys()
      g.field!.authority = key.publicKey
      s.hp = 10
      const card = await printCard(g, key, 'MED50', 'T1-01')
      await receive(s, g, card.slice(0, -5) + '!')
      const a = s.hp
      await receive(s, g, await printCard(g, key, 'MED50', 'TEST-01'))
      const b = s.hp
      await receive(s, g, card)
      const c = s.hp
      await receive(s, g, card)
      return [a, b, c, s.hp]
    }),
    check('Рахунок і повторна оплата', [400, 'Каса торговця · 600 ₴', true], async (s, g) => {
      const p = new Peers()
      s.balance = 1000
      await p.act(s, g, 'BILL')
      const till = await p.act(s, g, 'settle')
      s.balance += 600
      let refused = false
      try {
        await p.act(s, g, 'settle')
      } catch {
        refused = true
      }
      return [s.balance - 600, till, refused]
    }),
    check('Переказ', [0, 300, 300], async (s, g) => {
      const p = new Peers()
      await p.act(s, g, 'PAY:other')
      const a = s.balance
      await p.act(s, g, 'PAY')
      const b = s.balance
      await p.act(s, g, 'repeat')
      return [a, b, s.balance]
    }),
    check('Завдання', [0, 1500, 1], async (s, g) => {
      const p = new Peers()
      await p.act(s, g, 'QST:Q1')
      await p.act(s, g, 'QSTEP:Q1:1')
      const a = s.steps['Q1'] ?? -1
      for (const x of ['QSTEP:Q1:0', 'QSTEP:Q1:1', 'HAND:Q1', 'QRWD:T2', 'QRWD:T2']) await p.act(s, g, x)
      return [a, s.balance, s.completed.length]
    }),
    check('Запис журналу', ['Сигнал отримано'], async (s, g) => {
      await new Peers().act(s, g, 'NOTE:N1')
      return [records(g).find((r) => s.notes.includes(r.code))?.text ?? '—']
    }),
    check('Запрошення', [3, 4], async (s, g) => {
      const p = new Peers()
      await p.act(s, g, 'JOIN:4:other')
      const a = s.faction
      await p.act(s, g, 'JOIN:4')
      return [a, s.faction]
    }),
    check('Відзнака', [1, round(50 + 3 * balance.homeHealing * 1.05)], (s) => {
      s.streak = 7200
      unlock(s)
      unlock(s)
      s.hp = 50
      go(s, 180, 'base3')
      return [s.perks.filter((k) => k === 'first').length, round(s.hp)]
    }),
    check('Рейтинг', [460], (s) => {
      Object.assign(s, {
        alive: 7200,
        completed: ['Q1'],
        survived: 1,
        perks: ['a', 'b'],
        notes: ['1', '2', '3'],
        deaths: 2,
        stormDeaths: 1
      })
      return [score(stats(s))]
    }),
    check('Підпис команди', [1, 1, 100, 2], async (s, g) => {
      const k = await keys()
      s.publicKey = (await keys()).publicKey
      g.field!.training = false
      g.field!.authority = k.publicKey
      const b = {
        event: g.id,
        op: 'test',
        from: 'admin',
        issuer: k.publicKey,
        kind: 'HEAL',
        to: s.id,
        key: s.publicKey
      }
      const raw = await seal(b, k.secret)
      s.hp = 1
      await receive(s, g, raw.slice(0, -6) + 'AAAAAA')
      const a = s.hp
      await receive(s, g, await seal({ ...b, to: 'other' }, k.secret))
      const c = s.hp
      await receive(s, g, raw)
      const d = s.hp
      s.hp = 2
      await receive(s, g, raw)
      return [a, c, d, s.hp]
    }),
    check(
      'QR · зображення',
      ['MARS:TEST:NOTE:N1'],
      qr ? async () => [await qr('MARS:TEST:NOTE:N1')] : undefined
    )
  ]
}
export async function inspect(test: ReturnType<typeof checks>[number]) {
  if (!test.run) return { status: 'Недоступно', actual: '—' }
  try {
    const actual = await test.run()
    return {
      status: JSON.stringify(actual) === JSON.stringify(test.expected) ? 'Пройдено' : 'Помилка',
      actual: actual.join(' · ')
    }
  } catch (e) {
    return { status: 'Помилка', actual: String(e) }
  }
}
