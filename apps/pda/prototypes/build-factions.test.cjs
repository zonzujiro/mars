const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const assert = require('node:assert/strict')
const test = require('node:test')
test('standalone faction builds embed all board images', (t) => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'mars-boards-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  for (const asset of ['ghost-1.webp', 'cover-mobile.webp'])
    fs.writeFileSync(path.join(dir, asset), 'fixture')
  for (const name of ['MARS-Phone', 'MARS-Studio'])
    execFileSync(process.execPath, [
      path.join(__dirname, 'build-factions.cjs'),
      dir,
      path.join(dir, name + '.html')
    ])
  for (const name of ['MARS-Phone', 'MARS-Studio', 'MARS-Play', 'MARS-Factions']) {
    const html = fs.readFileSync(path.join(dir, name + '.html'), 'utf8')
    const boards = JSON.parse(html.match(/const boardData=(\{[^}]*\})/)[1])
    for (const team of ['ghost', 'chem', 'bandit', 'free', 'neutral'])
      assert.equal(
        boards[team] === fs.readFileSync(path.join(__dirname, 'boards', team + '.png'), 'base64'),
        true,
        name + ' ' + team
      )
  }
})
