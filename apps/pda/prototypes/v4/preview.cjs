// Build from snapshots of the public /timeline, /content.js and /api/content.
const fs = require('node:fs')
const [site, out] = process.argv.slice(2)
const read = (p) => fs.readFileSync(p, 'utf8')
const { live, periods } = JSON.parse(read(out + '/timeline-data-v4.json'))
const events = Object.values(live).filter((e) => !e.cat)
const titles = Object.fromEntries(events.flatMap((e) => e.links || []).map((k) => [k, live[k].title]))
const assets = {}
for (const e of events) {
  if (e.img) {
    if (!/^\/assets\/chronicle-\d+\.(jpeg|png|webp|jpg)$/.test(e.img)) throw Error(e.img)
    assets[e.img] =
      'data:image/' + e.img.split('.').pop() + ';base64,' + fs.readFileSync(site + e.img).toString('base64')
  }
  for (const k of ['extra', 'tail'])
    if (e[k]) e[k] = e[k].replace(/(href|src)="\/?(?!https?:)/g, '$1="https://mars.kyiv.ua/')
}
const content = read(out + '/timeline-content-v4.js').split('window.book=[]')[0]
const page = read(out + '/timeline-public-v4.html')
const base = page
  .split('<script src="/content.js">')[0]
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>|<link[^>]*>/g, '')
  .replace(
    /url\("\/fonts\/([\w.-]+\.woff2)"\)/g,
    (_, f) => 'url(data:font/woff2;base64,' + fs.readFileSync(site + '/fonts/' + f).toString('base64') + ')'
  )
  .replace(
    /href="\/?([^"#]+)"/g,
    (_, p) => 'href="' + (p === 'timeline.html' ? '#top' : 'https://mars.kyiv.ua/' + p) + '"'
  )
const logic = page.slice(page.indexOf('const all=s=>Array.from'), page.lastIndexOf('currentPeriod()') + 15)
if (
  !logic.startsWith('const all') ||
  !content.includes('full.append(more)') ||
  !base.includes('chronicle-index')
)
  throw Error('Review public template changes')
const data = JSON.stringify({ events, periods, titles, assets }).replaceAll('<', '\\u003c')
const extension = read(__dirname + '/chronicle.html')
const html =
  base.replace(
    '<meta charset=utf-8>',
    '<meta charset=utf-8><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">'
  ) +
  '<style>' +
  read(site + '/player.css') +
  '</style>' +
  extension
    .replace('/*DATA*/', () => 'const {events,periods,titles,assets}=' + data)
    .replace('/*RENDER*/', () =>
      content
        .replace('full.append(more)', 'full.append(more);attach(full,e)')
        .replace("more.href='/event-", "more.href='https://mars.kyiv.ua/event-")
        .replace("permalink.href='/event-", "permalink.href='https://mars.kyiv.ua/event-")
    )
    .replace('/*LOGIC*/', () =>
      logic
        .replace("box.querySelector('p')", "box.querySelector('.body > p')")
        .replace('focusLane=i', 'focusLane=i;syncAccounts(i)')
        .replace("active.style.display=''", "pauseInside(active);active.style.display=''")
        .replace(
          "document.body.classList.toggle('list-mode'",
          "pauseInside(document);document.body.classList.toggle('list-mode'"
        )
        .replaceAll('mars:view', 'mars:v4:view')
        .replace('article input', 'article input,article summary,article audio,article video')
    )
fs.writeFileSync(out + '/v4-public-standalone/chronicle.html', html)
fs.writeFileSync(
  out + '/chronicle.html',
  html
    .replaceAll('./media/', './v4-public-standalone/media/')
    .replace('href="./index.html"', 'href="./MARS-PDA-v4-playground.html"')
)
