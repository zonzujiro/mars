const fs = require('fs'),
  { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  try {
    const assert = require('node:assert/strict')
    let version = 'original'
    const server = await (
      await import('vite')
    ).preview({
      build: { outDir: '.local/stage-dist' },
      preview: { host: '127.0.0.1', port: 0 },
      plugins: [
        {
          name: 'test-update',
          configurePreviewServer(server) {
            server.middlewares.use((req, res, next) => {
              if (version === 'broken' && req.url === '/192.png') {
                res.end('<html></html>')
                return
              }
              if (req.url != '/sw.js' || version === 'original') return next()
              res.setHeader('Content-Type', 'text/javascript')
              let worker = fs
                .readFileSync('.local/stage-dist/sw.js', 'utf8')
                .replace(/mars-pilot-[a-f0-9]{16}/g, 'mars-pilot-' + version)
              res.end(worker)
            })
          }
        }
      ]
    })
    try {
      const files = fs
        .readdirSync('.local/stage-dist', { recursive: true })
        .filter((f) => !f.startsWith('guide/') && /\.(webp|jpe?g|png|gif|ico|svg|avif)$/i.test(f))
        .map((f) => '/' + f)
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
      const url = server.resolvedUrls.local[0] + 'play/'
      const cold = await browser.newPage({ serviceWorkers: 'block' })
      let releaseCSS
      const blocked = new Promise((resolve) => {
        releaseCSS = resolve
      })
      await cold.route('**/assets/*.css', async (route) => {
        await blocked
        await route.continue()
      })
      await cold.goto(url, { waitUntil: 'commit' })
      await cold.waitForFunction(() => performance.getEntriesByType('paint').length > 0, null, {
        timeout: 3000
      })
      assert(await cold.locator('#launch').isVisible())
      releaseCSS()
      await cold.close()
      const slow = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } })
      let release
      const held = new Promise((resolve) => {
        release = resolve
      })
      await slow.route('**/field/chronicle-4.jpeg', async (r) => {
        await held
        await r.continue()
      })
      await slow.goto(url, { waitUntil: 'domcontentloaded' })
      await slow.locator('.sectorPhoto').waitFor({ timeout: 4000 })
      await slow.waitForTimeout(250)
      assert(await slow.locator('#launch').isVisible())
      if (process.env.PREVIEW) await slow.screenshot({ path: process.env.PREVIEW + 'splash.png' })
      release()
      const revealed = { state: 'detached', timeout: 3500 }
      await slow.locator('#launch').waitFor(revealed)
      await slow.close()
      const page = await ctx.newPage()
      await page.goto(url)
      await page.getByText('Готово офлайн').waitFor({ timeout: 22000 })
      await page.close()
      await ctx.setOffline(true)
      const again = await ctx.newPage()
      await again.goto(url)
      await again.getByText('Тренування без пакета').waitFor({ timeout: 4000 })
      const result = await again.evaluate(async (urls) => {
        const failures = []
        for (const url of urls) {
          try {
            if (!(await caches.match(url))) throw Error('absent')
            const image = new Image()
            image.src = url
            await image.decode()
          } catch (e) {
            failures.push([url, e.message])
          }
        }
        return {
          count: urls.length,
          failures,
          icons: await (await fetch('/manifest.webmanifest')).json().then((m) => m.icons.map((i) => i.src))
        }
      }, files)
      assert(result.count > 0)
      assert(result.icons.length > 0)
      assert.deepEqual(result.failures, [])
      await again.locator('#launch').waitFor(revealed)
      await ctx.setOffline(false)
      const update = () =>
        again.evaluate(async () => {
          const reg = await navigator.serviceWorker.ready
          await reg.update()
          const worker = reg.installing
          if (!worker) return reg.waiting?.state || 'redundant'
          return new Promise((resolve) => {
            worker.onstatechange = () => resolve(worker.state)
          })
        })
      version = 'broken'
      assert.equal(await update(), 'redundant')
      assert(
        await again.evaluate(
          async () =>
            (await caches.keys()).every((k) => k !== 'mars-pilot-broken') &&
            !!(await caches.match('/192.png'))
        )
      )
      version = 'next'
      assert.equal(await update(), 'installed')
      const keys = await again.evaluate(() => caches.keys())
      assert(keys.includes('mars-pilot-next') && keys.some((k) => /^mars-pilot-[a-f0-9]{16}$/.test(k)))
      await again.close()
      const fresh = await ctx.newPage()
      await fresh.goto(url)
      await fresh.waitForFunction(async () => (await caches.keys()).join() === 'mars-pilot-next', null, {
        timeout: 6000
      })
      console.log(result.count, 'offline images, splash and update checks passed')
    } finally {
      await server.close()
    }
  } finally {
    await browser.close()
  }
})()
