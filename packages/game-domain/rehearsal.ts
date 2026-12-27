import { initialField, die, type FieldState, log } from './field.ts'
import { keys, type Operation } from './operations.ts'
import { issue, receive, post } from './exchange.ts'
import { checkpoint } from './missions.ts'
import { medicine } from './items.ts'
import { score, stats } from './results.ts'
import type { Info } from '../contracts/package.ts'

// Only the installed training save is mutated. Counterparties are disposable.
export async function rehearse(s: FieldState, g: Info, action: string) {
  if (!g.field?.training || g.field.service) throw Error('Тільки локальне тренування')
  const localAction = () => {
    if (action === 'reset') {
      const fresh = initialField(s.id, s.profile, Date.now())
      Object.assign(s, fresh, { speed: 10, publicKey: s.publicKey, faction: s.faction, revision: s.revision })
      return 'Тренування скинуто'
    }
    if (action === 'ranking') {
      const rank = 1 + [150, 350, 650].filter((p) => p > score(stats(s))).length
      return 'Навчальний рейтинг · ' + rank + ' з 4 · суперники 650, 350, 150 балів'
    }
    if (action === 'rescue') return medicine(s, 'MED75') ? 'Реанімація · 15%' : 'Час реанімації минув'
    if (s.dead) return 'Спочатку відродіться'
    if (action === 'die') {
      s.hp = 0
      die(s, 'Убито в бою')
      return s.dead
    }
    if (action === 'fund') {
      post(s, 500, 'Тренування')
      log(s, 'Тренування · +500 ₴')
      return '+500 ₴'
    }
    if (action === 'find') {
      const n = g.field?.entries?.find((n) => !s.notes.includes('MARS:' + g.id + ':NOTE:' + n.id))
      return n ? checkpoint(s, g, 'MARS:' + g.id + ':NOTE:' + n.id) : 'Нових записів немає'
    }
    return undefined
  }
  const result = localAction()
  if (result !== undefined) return result
  const mission = g.field.missions?.find((m) => m.id === action)
  if (mission) {
    const step = s.steps[mission.id]
    if (step === mission.steps.length) return 'Уже виконано'
    if (step === undefined || step < mission.steps.length - 1)
      return checkpoint(
        s,
        g,
        'MARS:' + g.id + (step === undefined ? ':QST:' + mission.id : ':QSTEP:' + mission.id + ':' + step)
      )
  }
  const peer = initialField(crypto.randomUUID(), s.profile, Date.now()),
    key = await keys()
  const admin = initialField(crypto.randomUUID(), s.profile, Date.now()),
    authority = await keys()
  peer.publicKey = key.publicKey
  async function grant(target: FieldState, item: string, team?: number) {
    return receive(
      target,
      g,
      await issue(
        admin,
        g,
        { kind: 'ROLE', item, ...(team !== undefined ? { team } : {}), to: target.id, key: target.publicKey },
        authority
      )
    )
  }
  if (action === 'trader' || action === 'plain') return grant(s, action)
  let op: Operation
  if (mission) {
    await grant(peer, 'trader')
    op = { kind: 'QRWD', item: mission.id, shop: mission.shop, to: s.id }
  } else if (action === 'join') {
    const team = s.faction === 1 ? 2 : 1
    await grant(peer, 'lead', team)
    op = { kind: 'JOIN', team, to: s.id }
  } else if (action === 'pay') {
    post(peer, 300, 'Тренування')
    op = { kind: 'PAY', amount: 300, to: s.id }
  } else if (action === 'award')
    return receive(
      s,
      g,
      await issue(admin, g, { kind: 'ACH', item: 'vet', to: s.id, key: s.publicKey }, authority)
    )
  else return 'Невідома дія'
  return receive(s, g, await issue(peer, g, op, key))
}
