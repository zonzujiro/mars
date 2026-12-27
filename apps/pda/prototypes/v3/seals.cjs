const qr = require('qrcode')
const codes = ['MED', 'ARMY', 'SCI', 'RAD', 'BIO', 'BAR', 'FIELD1', 'FIELD2']
const seals = Object.fromEntries(
  codes.map((k) => {
    const { data, size } = qr.create(k).modules
    return [
      k,
      Array.from(data, (bit, i) =>
        bit ? 'M' + (i % size) + ' ' + Math.floor(i / size) + 'h1v1h-1z' : ''
      ).join('')
    ]
  })
)
require('fs').writeFileSync(
  __dirname + '/seals.js',
  '// Generated with node seals.cjs\nconst seals=' + JSON.stringify(seals) + '\n'
)
