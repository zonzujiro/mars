import { fresh } from '../apps/pda/prototypes/v5/simulation/characters.js'
import { execute } from '../apps/pda/prototypes/v5/commands.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bindStorage } from '../apps/pda/prototypes/v5/storage.js'
import { save } from '../apps/pda/prototypes/v5/commands/records.js'
import { adjustLayout } from '../apps/pda/prototypes/v5/commands/layout.js'
import { submitForm } from '../apps/pda/prototypes/v5/commands/forms.js'
import { createTurn } from '../apps/pda/prototypes/v5/commands/transition.js'
import { createSession } from '../apps/pda/prototypes/v5/session.js'

function memory() {
  const db = new Map()
  return { getItem: (k) => db.get(k) ?? null, setItem: (k, v) => db.set(k, v) }
}
test('per-game storage shares only preferences and blocks scene writes', () => {
  const db = memory(),
    open = () => db
  const live = bindStorage({ key: 'one' }, open),
    other = bindStorage({ key: 'two' }, open)
  live.save(
    fresh(() => 1, 'Test'),
    []
  )
  assert.equal(other.load(), null)
  live.saveTactical(true)
  live.saveLayouts({ free: { order: ['money'] } })
  assert.equal(other.tactical(), true)
  assert.deepEqual(other.layouts().free.order, ['money'])
  const scene = bindStorage({ key: 'one', flow: 'trade' }, open)
  scene.save({}, [])
  scene.saveLayouts({})
  scene.saveTactical(false)
  assert.equal(scene.load(), null)
  assert.deepEqual(scene.layouts(), {})
  assert.equal(live.load().p.name, 'Test')
  assert.equal(live.tactical(), true)
  assert.ok(live.layouts().free)
  db.setItem('one', '{')
  assert.equal(live.load(), null)
})
test('storage failure keeps the character and layout intact and clears the warning on recovery', () => {
  let blocked = true
  const db = memory(),
    warnings = [],
    messages = []
  const storage = bindStorage({ key: 'game' }, () => {
    if (blocked) throw Error('denied')
    return db
  })
  assert.equal(storage.load(), null)
  assert.equal(storage.tactical(), false)
  const ctx = createTurn(createSession().read(), {
    storage,
    uid: () => 1,
    $: () => ({ value: 'Test', scrollTop: 0 }),
    browser: {
      storageWarning: (failed) => warnings.push(failed),
      toast: (text) => messages.push(text),
      field: () => ''
    },
    renderContext: (state) => state
  })
  ctx.replacePlayer({ team: 'free', ended: true })
  ctx.patch({ draft: { order: [], sides: {}, sizes: {} } })
  const before = ctx.state
  submitForm(ctx, 'save', 'free')
  adjustLayout(ctx, 'saveLayout')
  assert.equal(ctx.state, before)
  assert.equal(messages.length, 2)
  blocked = false
  assert.equal(save(ctx), true)
  assert.deepEqual(warnings, [true, false])
})

test('a failed read cannot overwrite an existing character with the fallback fixture', () => {
  const db = memory()
  const prior = JSON.stringify({ p: fresh(() => 1, 'Original'), archive: [] })
  db.setItem('game', prior)
  let blocked = true
  const storage = bindStorage({ key: 'game' }, () => {
    if (blocked) throw Error('denied')
    return db
  })
  assert.equal(storage.load(), null)
  blocked = false
  assert.equal(storage.save({ name: 'Fixture' }, []), false)
  assert.equal(db.getItem('game'), prior)
  assert.equal(storage.load().p.name, 'Original')
})
test('tactical action uses the mounted preferences adapter', () => {
  const db = memory()
  const storage = bindStorage({ key: 'game' }, () => db)
  const initial = { ...createSession().read(), p: { team: 'free' } }
  const next = execute(initial, 'action', ['tactical'], {
    storage,
    $: () => null,
    modal: { querySelector: () => null },
    pilot: { route: () => true },
    renderContext: (s) => s,
    browser: { hideLab() {}, syncHistory() {}, field() {}, readAmount() {}, applyLayoutMode() {} }
  })
  assert.equal(next.tactical, true)
  assert.equal(db.getItem('mars.v5.tactical'), 'on')
})

test('invalid simulation and layout records are never replaced by demo defaults', () => {
  const db = memory()
  db.setItem('game', '{}')
  db.setItem('mars.v5.layouts.1', '{"free":{}}')
  const storage = bindStorage({ key: 'game' }, () => db)
  assert.equal(storage.load(), null)
  assert.deepEqual(storage.layouts(), {})
  assert.equal(
    storage.save(
      fresh(() => 1),
      []
    ),
    false
  )
  assert.equal(storage.saveLayouts({}), false)
  assert.equal(db.getItem('game'), '{}')
  assert.equal(db.getItem('mars.v5.layouts.1'), '{"free":{}}')
})

test('a stale field cannot undo retirement or recreate a removed save', () => {
  const db = memory()
  const key = 'mars.simulation.TEST.session'
  const owner = bindStorage({ key }, () => db)
  const stale = bindStorage({ key }, () => db)
  const player = fresh(() => 1, 'Test')
  owner.load()
  assert.ok(owner.save(player, []))
  stale.load()
  assert.ok(owner.save({ ...player, ended: true }, []))
  assert.equal(stale.save(player, []), false)
  assert.equal(owner.load().p.ended, true)
  db.setItem(key, null)
  assert.equal(owner.save(player, []), false)
})
