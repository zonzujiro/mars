import { submitForm } from '../apps/pda/prototypes/v5/commands/forms.js'
import { resumeRound } from '../apps/pda/prototypes/v5/commands/rounds.js'
import { startScene } from '../apps/pda/prototypes/v5/commands/setup.js'
import { addMember } from '../apps/pda/prototypes/v5/commands/factions.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSession, immutable } from '../apps/pda/prototypes/v5/session.js'
import { createTurn, withPlayer } from '../apps/pda/prototypes/v5/commands/transition.js'
import { fresh, retire, activate } from '../apps/pda/prototypes/v5/simulation/characters.js'
import { health, deathStage } from '../apps/pda/prototypes/v5/simulation/health.js'
import { purchase, settleInvoice } from '../apps/pda/prototypes/v5/simulation/wallet.js'
import { discover } from '../apps/pda/prototypes/v5/simulation/quests.js'
import { useItem } from '../apps/pda/prototypes/v5/simulation/equipment.js'
import { docs } from '../apps/pda/prototypes/v5/simulation/catalog.js'
import { migrateHistory } from '../apps/pda/prototypes/v5/simulation/history.js'

function ids() {
  let n = 0
  return () => String(++n)
}

test('sessions isolate actors, preserve identity within one turn and roll back failures', () => {
  const first = createSession(),
    second = createSession()
  const before = first.read()
  const buyer = fresh(ids())
  first.update((state) => Object.freeze({ ...state, p: buyer, buyer }))
  const active = first.read()
  assert.throws(() => active.p.items.push('MED'), TypeError)
  assert.throws(() => {
    active.p.hp = 1
  }, TypeError)
  assert.throws(() => {
    docs.POST[0] = 'changed'
  }, TypeError)
  assert.throws(
    () =>
      first.update((state) => {
        assert.equal(state, active)
        assert.throws(() => {
          state.p.hp = 30
        }, TypeError)
        throw Error('cancel')
      }),
    /cancel/
  )
  assert.throws(() => first.update(() => first.update((x) => x)), /Recursive/)
  assert.equal(first.read(), active)
  first.update((state) => withPlayer(state, { ...state.p, hp: 10 }))
  assert.equal(first.read().p.items, active.p.items)
  assert.equal(active.p.hp, 100)
  assert.equal(first.read().buyer.hp, 10)
  assert.equal(before.p, null)
  assert.equal(second.read().p, null)
})

test('each command step preserves prior snapshots and inactive trade actors', () => {
  const uid = ids(),
    buyer = fresh(uid),
    seller = fresh(uid)
  const start = immutable({ p: buyer, buyer, seller })
  const turn = createTurn(start, {})
  turn.updatePlayer({ hp: 20 })
  const seen = turn.state
  assert.equal(seen.p, seen.buyer)
  assert.equal(seen.seller, seller)
  assert.equal(start.p.hp, 100)
  assert.throws(() => turn.patch({ p: seller }), TypeError)
  turn.selectActor(seller)
  turn.updatePlayer({ hp: 80 })
  assert.equal(turn.state.p, turn.state.seller)
  assert.equal(turn.state.buyer, seen.p)
  assert.equal(seen.seller.hp, 100)
  assert.throws(() => {
    seen.p.hp = 50
  }, TypeError)
})

test('cash, inventory and seller receipts are independent and replay-safe', () => {
  const uid = ids()
  const bill = { id: 'm', key: 'MED', reason: 'Аптечка', sum: 150, name: 'Лис', from: 's' }
  const buyer = immutable({ ...fresh(uid), cash: 200, hp: 80 })
  const seller = immutable({ ...fresh(uid), bills: [bill] })
  const paid = purchase(buyer, uid, bill)
  assert.equal(paid.player.cash, 50)
  assert.deepEqual(paid.player.items, ['MED'])
  assert.equal(buyer.cash, 200)
  assert.ok(purchase(paid.player, uid, bill).error)
  const next = useItem(immutable(paid.player), uid, 0)
  assert.equal(next.hp, 100)
  assert.deepEqual(next.items, [])
  assert.equal(paid.player.hp, 80)
  const settled = settleInvoice(seller, uid, buyer.name, paid.receipt.id)
  assert.equal(settled.cash, 150)
  assert.equal(settled.office.sales.length, 1)
  assert.equal(settleInvoice(settled, uid, buyer.name, bill.id), settled)
  assert.equal(seller.cash, 0)
})

test('laboratory copy cannot substitute for original evidence and the bonus is awarded once', () => {
  const uid = ids()
  const scan = (p, code, source) => discover(immutable(p), 0, 'Привид', uid, code, source).player
  const initial = fresh(uid, 'Тест', 'ghost')
  const post = scan(initial, 'POST')
  const copy = scan(post, 'LAB', 'Копія')
  assert.equal(copy.steps.ghost, 1)
  const original = scan(copy, 'LAB')
  assert.equal(original.steps.ghost, 2)
  const awarded = scan(original, 'CAMP')
  assert.equal(awarded.cash, 250)
  assert.equal(scan(awarded, 'CAMP').cash, 250)
  assert.equal(original.cash, 0)
  assert.deepEqual(initial.steps, {})
})

test('death and continuous return to base use explicit elapsed time', () => {
  const uid = ids(),
    teams = ['free', 'ghost', 'chem', 'bandit']
  const apply = (p, ...args) => health(immutable(p), teams, uid, ...args).player
  const initial = fresh(uid, 'Тест', 'chem')
  const dead = apply(initial, 'die')
  const waiting = apply(dead, 'tick', 59)
  assert.equal(waiting.search, 1)
  const travel = apply(waiting, 'tick', 1)
  assert.equal(deathStage({ p: travel, teams }), 'travel')
  const home = apply(travel, 'place', 'База', 'chem')
  const almost = apply(home, 'tick', 29)
  assert.equal(almost.dead, true)
  const interrupted = apply(almost, 'place')
  assert.equal(interrupted.returnTime, 0)
  const revived = apply(almost, 'tick', 1)
  assert.equal(revived.dead, false)
  assert.equal(initial.hp, 100)
  assert.equal(dead.hp, 0)
})

test('delayed retirement checks identity and re-entry keeps history separate', () => {
  const uid = ids(),
    p = immutable({ ...fresh(uid), cash: 400, sensor: 'A' })
  assert.equal(retire(p, [], 'stale', uid), null)
  const ended = retire(p, [], p.id, uid)
  const draft = { ...ended.player, draft: { id: 'next', team: 'free', name: 'New' } }
  const next = activate(immutable(draft), uid, 'Вільні')
  assert.equal(next.cash, 0)
  assert.equal(next.sensor, 'A')
  assert.equal(ended.archive[0].id, p.id)
  assert.equal(p.log.length, 0)
  assert.equal(ended.archive[0].log.at(-1).t, 'Сюжетна смерть')
})

test('historical migrations are idempotent and leave the input unchanged', () => {
  const saved = immutable({ p: { ...fresh(ids()), paper: 15 }, archive: [{ paper: 20, log: [] }] })
  const migrated = migrateHistory(saved)
  assert.deepEqual(migrateHistory(migrated), migrated)
  assert.equal(saved.archive[0].paper, 20)
  assert.equal(migrated.archive[0].paper, undefined)
})

test('trade profile, round and restore commands maintain consistent phones', () => {
  const uid = ids()
  const ports = {
    uid,
    flow: 'trade',
    renderContext: (state) => state,
    browser: { applyLayoutMode() {} },
    $: (selector) => ({ value: selector === '#name' ? 'Test' : 'bio' })
  }
  const turn = createTurn(createSession().read(), ports)
  startScene(turn)
  const stale = { invoice: { id: 'old' }, sceneReceipt: { id: 'old' }, received: true, paid: true }
  turn.patch(stale)
  const initial = turn.state
  assert.equal(initial.p, initial.seller)
  assert.equal(submitForm(turn, 'save', 'bandit'), true)
  assert.equal(turn.state.p, turn.state.seller)
  assert.equal(turn.state.seller.name, 'Test')
  assert.equal(turn.state.buyer, initial.buyer)
  assert.notEqual(initial.seller.name, 'Test')
  assert.equal(turn.state.invoice, null)
  assert.equal(turn.state.paid, false)
  assert.equal(initial.paid, true)
  turn.patch(stale)
  resumeRound(turn)
  assert.equal(turn.state.received, false)
  assert.equal(turn.state.sceneReceipt, null)
  assert.equal(turn.state.p, turn.state.seller)
  assert.equal(turn.state.p.round, 2)
  turn.patch(stale)
  startScene(turn)
  assert.equal(turn.state.invoice, null)
  assert.equal(turn.state.received, false)
  assert.equal(turn.state.paid, false)
  assert.equal(turn.state.p, turn.state.seller)
  assert.notEqual(turn.state.buyer, initial.buyer)
})

test('editing a roster member preserves earlier membership and other records', () => {
  const turn = createTurn(createSession().read(), { flow: 'demo', teams: ['free', 'ghost'] })
  turn.replacePlayer(fresh(ids()))
  addMember(turn, 'one', 'First', 'free')
  addMember(turn, 'two', 'Second', 'free')
  const before = turn.state.p.office.members
  addMember(turn, 'one', 'Updated', 'ghost')
  const after = turn.state.p.office.members
  assert.equal(before[0].team, 'free')
  assert.equal(after[0].team, 'ghost')
  assert.equal(before[1], after[1])
})
