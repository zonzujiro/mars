const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const source = ['../factions.js', 'model.js']
  .map((file) => fs.readFileSync(__dirname + '/' + file, 'utf8'))
  .join('\n')
vm.runInNewContext(
  source +
    `
let s
function reset(team='ghost'){s=fresh();s.name='Тест';s.team=team}
reset();move(6);advance(300);move(0);advance(60)
assert(Math.abs(s.hp-95)<1e-7)
reset();move(2);advance(119);assert(!s.dead);advance(1);assert(s.dead)
move(9);advance(30);assert(s.dead);move(8);advance(29);move(0);move(8);advance(29);assert(s.dead)
advance(1);assert(!s.dead);assert.equal(s.hp,100)
reset('free');move(3);move(9);advance(30);assert(!s.dead)
reset();s.storm=900;advance(419);assert(!s.dead);advance(1);assert(s.dead);assert.equal(s.kills,1)
reset();s.storm=900;move(7);advance(900);assert.equal(s.rad,0)
reset();s.storm=900;use('BIO');advance(900);assert(!s.bio);assert.equal(s.rad,0)
reset();s.hp=10;use('MED');assert.equal(s.hp,60);assert.equal(use('MED'),'Вже використано')
reset();step(0);step(1);step(0);step(0);step(0);step(0);assert.equal(s.money,1500);assert.equal(s.track,1)
`,
  { location: { hash: '' }, assert }
)
console.log('Sensor, items and quest checks passed')
