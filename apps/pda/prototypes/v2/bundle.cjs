// node bundle.cjs <output.html> — self-contained demo, no private game data.
const fs = require('node:fs')
const read = (file) => fs.readFileSync(__dirname + '/' + file, 'utf8')
const boards = {}
for (const t of ['ghost', 'chem', 'bandit', 'free', 'neutral']) {
  boards[t] =
    'data:image/png;base64,' + fs.readFileSync(__dirname + '/../boards/' + t + '.png').toString('base64')
}
boards.post =
  'data:image/png;base64,' + fs.readFileSync(__dirname + '/../../public/post.png').toString('base64')
const html = read('index.html')
  .replace(
    /<link rel="stylesheet" href="([^"]+)">/g,
    (_, file) => '<style>' + read(file).replace(/url\(boards\/.*?\)/g, 'none') + '</style>'
  )
  .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
    let js = read(file)
    if (file === 'ui.js')
      js =
        'const boards=' +
        JSON.stringify(boards) +
        ';\n' +
        js.replace(/\.\.\/boards\/'\s*\+\s*t\s*\+\s*'\.png/, "'+boards[t]+'")
    return '<script>' + js + '</script>'
  })
if (html.includes('../boards/')) throw new Error('Standalone board image was not embedded')
fs.writeFileSync(process.argv[2], html, { flag: process.argv.includes('--replace') ? 'w' : 'wx' })
