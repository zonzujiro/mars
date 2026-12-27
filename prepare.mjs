import fs from 'node:fs'
import { PNG } from 'pngjs'
import qr from 'qrcode'
import { createHash } from 'node:crypto'
const read = fs.readFileSync,
  write = fs.writeFileSync
const tags = ['neutral', 'ghost', 'chem', 'free', 'bandit']
if (process.argv.includes('--offline')) {
  if (process.argv.includes('--stage')) {
    // Keep the native entry and embedded field intact. Only stage has a playground at /.
    const dir = '.local/stage-dist'
    fs.rmSync(dir, { recursive: true, force: true })
    fs.cpSync('dist', dir, { recursive: true })
    fs.cpSync('apps/pda/prototypes/v5/guide', dir + '/guide', { recursive: true })
    fs.mkdirSync(dir + '/play')
    const entry = read('dist/index.html', 'utf8').replace('<html lang="uk">', '<html lang="uk" data-stage>')
    write(dir + '/play/index.html', entry)
    write(dir + '/index.html', entry.replace('data-stage>', 'data-stage data-playground>'))
    // The field bundle is an embedded renderer, never a second staging entry point.
    const field = dir + '/field/index.html'
    write(
      field,
      read(field, 'utf8').replace('<body>', '<body><script>if(self===top)location.replace("/")</script>')
    )
  }
  const out = process.argv.includes('--stage') ? '.local/stage-dist' : 'dist'
  // Let the inline launch screen paint before the render-blocking Vite stylesheet.
  if (!process.argv.includes('--stage')) {
    const entry = read(out + '/index.html', 'utf8')
    const css = entry.match(/<link rel="stylesheet"[^>]*>/g) ?? []
    write(
      out + '/index.html',
      entry.replace(/<link rel="stylesheet"[^>]*>/g, '').replace('</html>', css.join('') + '</html>')
    )
  }
  const files = fs
    .readdirSync(out, { recursive: true })
    .filter((x) => fs.statSync(out + '/' + x).isFile() && x !== 'sw.js' && !x.startsWith('guide/'))
    .map((x) => '/' + x)
  const hash = createHash('sha256')
  for (const f of files) hash.update(f).update(read(out + f))
  // Pages redirects index documents to their directory. A redirected
  // response cannot satisfy a service-worker navigation in Chromium.
  const paths = files.map((file) =>
    file.endsWith('/index.html') ? file.slice(0, -'index.html'.length) : file
  )
  hash.update(JSON.stringify(paths))
  write(
    out + '/sw.js',
    `const nameOfCache='mars-pilot-${hash.digest('hex').slice(0, 16)}'
const paths=${JSON.stringify(paths)}
const images=${JSON.stringify(
      Object.fromEntries(
        files
          .filter((f) => /\.(webp|jpe?g|png|gif|ico|svg|avif)$/i.test(f))
          .map((f) => [
            f,
            createHash('sha256')
              .update(read(out + f))
              .digest('base64')
          ])
      )
    )}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(nameOfCache)
 await cache.addAll(paths.map(url=>new Request(url,{cache:'reload'})))
 for(const [url,expected] of Object.entries(images)){
   const response=await cache.match(url)
   const digest=await crypto.subtle.digest('SHA-256',await response.arrayBuffer())
   if(btoa(String.fromCharCode(...new Uint8Array(digest)))!==expected){
     await caches.delete(nameOfCache)
     throw new Error('Invalid offline image '+url)
   }
 }
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('mars-pilot-')&&k!==nameOfCache)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(u.origin!==location.origin||e.request.method!=='GET')return
 const path=u.pathname.endsWith('/index.html')?u.pathname.slice(0,-'index.html'.length):u.pathname
 e.respondWith(caches.open(nameOfCache).then(async c=>await c.match(path)||fetch(e.request)))
})`
  )
} else if (process.argv.includes('--art')) {
  write(
    'apps/pda/ui/terminal.css',
    read('apps/pda/prototypes/terminal.css', 'utf8').replace(/--plate:\s*url\(boards\/\w+\.png\);/g, '')
  )
  // Source windows in the prototype's 1536×1024 casing boards.
  const crops = [
    [
      [22, 32, 416, 43],
      [11, 112, 8, 800],
      [442, 112, 8, 800],
      [39, 986, 379, 8],
      [23, 84, 415, 425]
    ],
    [
      [46, 41, 449, 60],
      [32, 120, 15, 765],
      [505, 120, 16, 765],
      [47, 911, 446, 24],
      [66, 264, 416, 306]
    ],
    [
      [30, 140, 26, 648],
      [30, 140, 26, 648],
      [485, 150, 22, 640],
      [65, 963, 420, 20],
      [93, 349, 361, 384]
    ],
    [
      [48, 38, 423, 88],
      [30, 150, 26, 640],
      [484, 145, 17, 642],
      [61, 961, 402, 18],
      [82, 254, 380, 341]
    ],
    [
      [46, 30, 445, 87],
      [40, 143, 17, 640],
      [481, 149, 15, 635],
      [57, 810, 422, 16],
      [85, 284, 378, 255]
    ]
  ]
  for (const [i, t] of tags.entries()) {
    const img = PNG.sync.read(read('apps/pda/prototypes/boards/' + t + '.png'))
    crops[i].forEach(([x, y, width, height], part) => {
      const p = new PNG({ width, height })
      PNG.bitblt(img, p, x, y, width, height, 0, 0)
      write(
        'apps/pda/public/' + t + ['', '-left', '-right', '-foot', '-art'][part] + '.png',
        PNG.sync.write(p)
      )
    })
    if (i === 1) {
      const photo = new PNG({ width: 416, height: 306 })
      PNG.bitblt(img, photo, 66, 264, 416, 306, 0, 0)
      write('apps/pda/public/post.png', PNG.sync.write(photo))
    }
  }
} else {
  for (const size of [192, 512]) {
    const icon = new PNG({ width: size, height: size })
    for (let i = 0; i < size * size; i++) {
      const x = (i % size) / size,
        y = Math.floor(i / size) / size
      const gold =
        x > 0.19 &&
        x < 0.81 &&
        y > 0.24 &&
        y < 0.76 &&
        (x < 0.29 || x > 0.71 || Math.abs(y - 0.26 + 0.95 * (Math.abs(x - 0.5) - 0.23)) < 0.075)
      icon.data.writeUInt32BE(gold ? 0xf4b653ff : 0x171814ff, i * 4)
    }
    write('apps/pda/public/' + size + '.png', PNG.sync.write(icon))
  }
  fs.mkdirSync('.local', { recursive: true })
  let sheet =
    '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>MARS · Тестові QR</title><style>body{font:18px system-ui;text-align:center}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));max-width:660px;margin:auto}article{break-inside:avoid;margin:10px}img{display:block;margin:auto;width:200px}</style><h1>M.A.R.S. / Пілот</h1>Одна перепустка → рація → пост. Введіть код вручну або зчитайте QR.<main>'
  for (const [i, label] of ['Привид', 'Х.І.М.І.К.', 'Вільні', 'Бандити', 'Рація', 'Пост'].entries()) {
    const code = 'MARS-P1-' + (i < 4 ? 'PASS-' + (i + 1) : i === 4 ? 'R07' : 'POST')
    sheet +=
      '<article><b>' +
      label +
      '</b><img src="' +
      (await qr.toDataURL(code, { width: 400 })) +
      '">' +
      code +
      '</article>'
  }
  write('.local/QR.html', sheet + '</main>')
}
