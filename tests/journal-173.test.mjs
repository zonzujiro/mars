import test from 'node:test'
import assert from 'node:assert/strict'
import { initialField, die, validField } from '../packages/game-domain/field.ts'
import { checkpoint, journalFeed, tracked } from '../packages/game-domain/missions.ts'
import { score, stats } from '../packages/game-domain/results.ts'
import { content } from './content.js'
import { validContent } from '../packages/contracts/content.ts'

const game = { id: 'TRAIN', field: content }
function player() {
  const p = initialField('reader', { avatar: 'free', photo: '', spec: '', origin: '', names: [] }, 0)
  p.faction = 1
  return p
}

test('1.73 journal images stay offline and only accompany unlocked entries', () => {
  const image = 'data:image/webp;base64,AQ=='
  const entry = { ...content.entries[2], image }
  const field = { audioImage: image, entries: [entry] }
  assert.equal(validContent(field), true)
  for (const bad of ['https://example.org/x.jpg', 'data:image/svg+xml;base64,AAAA', [image]]) {
    assert.equal(validContent({ ...field, audioImage: bad }), false)
    assert.equal(validContent({ entries: [{ ...entry, image: bad }] }), false)
  }
  const g = { ...game, audioCode: 'REC', field }
  const p = player()
  assert.deepEqual(journalFeed(p, g), [])
  p.notes.push('REC')
  assert.deepEqual(
    journalFeed(p, g).map((n) => [n.id, n.image]),
    [['@radio', image]]
  )
  checkpoint(p, g, 'MARS:TRAIN:NOTE:N2')
  assert.equal(journalFeed(p, g).find((n) => n.id === 'N2').image, image)
})

test('1.73 archive combines unread materials, copies and own orders without awarding order credit', () => {
  const p = player()
  const start = new Date(2026, 2, 3).getTime()
  p.day = start
  checkpoint(p, game, 'MARS:TRAIN:NOTE:N2')
  checkpoint(p, game, 'MARS:TRAIN:NOTE:N3')
  p.copies.push('N0')
  p.acquired = { N0: 60, N2: start + 90000, N3: start + 120000 }
  p.read = ['N3']
  const order = { id: 'O1', team: 1, by: 'Test', text: 'Test order', pos: [5, 10], at: start + 80000 }
  p.orders.push(order, { ...order, id: 'O2', team: 2 })
  const rows = journalFeed(p, game)
  assert.deepEqual(
    rows.map((n) => n.id),
    ['N2', '@order:O1', 'N0', 'N3']
  )
  assert.deepEqual(rows[1].pos, [5, 10])
  p.read.push(rows[1].id)
  const saved = JSON.parse(JSON.stringify(p))
  assert.ok(validField(saved))
  assert.deepEqual(
    journalFeed(saved, game).map((n) => n.id),
    ['N2', 'N0', 'N3', '@order:O1']
  )
  assert.equal(score(stats(saved)), 40)
  saved.faction = 2
  assert.deepEqual(
    journalFeed(saved, game)
      .filter((n) => n.type === 'order')
      .map((n) => n.id),
    ['@order:O2']
  )
})

test('1.73 foreign story can advance without replacing the visible objective or exposing its details', () => {
  const p = player()
  checkpoint(p, game, 'MARS:TRAIN:QST:Q3')
  const history = [...p.history]
  assert.doesNotMatch(checkpoint(p, game, 'MARS:TRAIN:QST:Q2'), /Заміри/)
  assert.doesNotMatch(checkpoint(p, game, 'MARS:TRAIN:QSTEP:Q2:0'), /Виміряйте/)
  assert.deepEqual(p.history, history)
  assert.equal(tracked(p, game).id, 'Q3')
  p.tracked = 'Q2'
  assert.equal(tracked(p, game).id, 'Q3')
  p.faction = 2
  assert.equal(tracked(p, game).id, 'Q2')
  assert.equal(p.steps.Q2, 1)
  p.faction = 3
  assert.equal(tracked(p, game), undefined)
  die(p, 'Тест')
  const before = structuredClone(p)
  for (const suffix of ['QST:Q1', 'NOTE:N2', 'QSTEP:Q2:1']) checkpoint(p, game, 'MARS:TRAIN:' + suffix)
  assert.deepEqual(p, before)
})
