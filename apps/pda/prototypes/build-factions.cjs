const fs = require('node:fs'),
  path = require('node:path')
const [assets, output] = process.argv.slice(2)
const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8')
const phoneOnly = !output.endsWith('Studio.html')
const picture = (file) =>
  'url(data:image/webp;base64,' + fs.readFileSync(path.join(assets, file), 'base64') + ')'
const cover = phoneOnly ? 'none' : 'var(--operator)'
const boards = ['ghost', 'chem', 'bandit', 'free', 'neutral']
const selected = process.argv[4]
fs.mkdirSync(path.join(path.dirname(output), 'Faction-views'), { recursive: true })
const marker = /\bconst\s+boardData\s*=\s*\{\s*\}/g
const terminal = read('terminal.js')
if (terminal.match(marker)?.length !== 1) throw Error('Expected one empty boardData declaration')
const embedded = terminal.replace(
  marker,
  () =>
    'const boardData=' +
    JSON.stringify(
      Object.fromEntries(
        boards.map((key) => [
          key,
          fs.readFileSync(path.join(__dirname, 'boards', key + '.png')).toString('base64')
        ])
      )
    )
)
const src = read('index.html')
  .replace('<link rel="stylesheet" href="terminal.css">', () => '<style>' + read('terminal.css') + '</style>')
  .replace('<script src="terminal.js"></script>', () => '<script>' + embedded + '</script>')

  .replace(
    /<link rel="stylesheet" href="(factions.css|pda.css|modules.css|field.css)">/g,
    (_, file) => '<style>' + read(file) + '</style>'
  )
  .replace('url(ghost-1.webp)', picture('ghost-1.webp'))
  .replace('url(cover-mobile.webp)', picture('cover-mobile.webp'))
  .replace(
    /<script src="(factions.js|pda.js|modules.js)"><\/script>/g,
    (_, file) => '<script>' + read(file) + '</script>'
  )
  .replaceAll('url(cover.webp)', cover)
  .replace('const phoneOnly=false', 'const phoneOnly=' + phoneOnly)
  .replace(/let layout=.*/, "let layout='auto'")
fs.writeFileSync(output, src)
if (output.endsWith('MARS-Phone.html')) {
  const play = src
    .replace('<main id="app">', '<section id="route"></section><main id="app">')
    .replace(
      '</html>',
      () => '<style>' + read('journey.css') + '</style><script>' + read('journey.js') + '</script></html>'
    )
    .replace("if(phoneOnly)runSequence('boot',()=>{})", '')
  fs.writeFileSync(path.join(path.dirname(output), 'MARS-Play.html'), play)
  const gallery = src.replace(
    "if(phoneOnly)runSequence('boot',()=>{})",
    `
 const launch=document.createElement('section')
 launch.className='launch'
 launch.innerHTML='<small>M.A.R.S. &nbsp; / &nbsp; ДЕМО</small><h1>Польові термінали</h1>'+teams.map((name,i)=>
  '<article><h2>'+name+'</h2><button data-demo="'+i+'">Завдання ↗</button><button data-demo="'+i+'" data-archive>Архів ↗</button></article>'
 ).join('')+'<p>На телефоні поверніть пристрій, щоб змінити орієнтацію.</p>'
 document.body.append(launch)
 $('app').hidden=true
 launch.onclick=e=>{
  const btn=e.target.closest('[data-demo]')
  if(!btn)return
  const archive=btn.hasAttribute('data-archive')
  layout=innerWidth<=1000||landscape.matches?'auto':archive?'landscape':'portrait'
  s.team=s.issued=Number(btn.dataset.demo);s.call='Хорт';joinGame()
  previewOrders(archive)
  $('app').hidden=false;launch.remove();draw();window.scrollTo(0,0)
  const back=document.createElement('button')
  back.className='pickAgain';back.textContent='Усі термінали';back.onclick=()=>location.reload()
  document.body.append(back)
  runSequence('boot',()=>{})
 }
 `
  )
  fs.writeFileSync(path.join(path.dirname(output), 'MARS-Factions.html'), gallery)
}
if (selected) {
  const team = boards.indexOf(selected)
  const demo = (mode, archive) =>
    src
      .replace("let layout='auto'", "let layout='" + mode + "'")
      .replace('const defaultTeam=0', 'const defaultTeam=' + team)
      .replace(
        "if(role==='phone'){s.built=s.released=true;s.issued=defaultTeam}",
        "if(role==='phone'){s.built=s.released=true;s.team=s.issued=defaultTeam;s.call='Хорт';joinGame();previewOrders(" +
          archive +
          ')}'
      )
  const save = (name, data) => fs.writeFileSync(path.join(path.dirname(output), name + '.html'), data)
  for (const mode of ['portrait', 'landscape']) {
    const page = demo(mode, mode === 'landscape')
    save('Faction-views/' + selected + '-' + mode, page)
    if (team === 0) {
      save('MARS-' + mode, page)
      save('MARS-PDA-' + mode, page)
    }
  }
  if (team === 0) save('MARS-Archive', demo('auto', true))
  fs.writeFileSync(output, demo('auto', false))
}
