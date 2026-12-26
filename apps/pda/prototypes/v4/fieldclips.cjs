const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } })
    await p.goto(require('url').pathToFileURL(process.argv[2]).href)
    await p.waitForFunction('journalReady')
    for (const side of ['chem', 'free']) {
      for (let i = 0; i < 9; i++) {
        await p.evaluate(
          ([side, i]) => {
            preview = side
            s.storm = 18 - i
            s.rad = 16 + i * 3
            go(side === 'chem' ? 'Стан' : 'Мапа')
            render()
            if (side === 'free') {
              zoom = 1 + i * 0.12
              offset = [i * 3, i * 4]
              transformPlane()
            }
          },
          [side, i]
        )
        await p
          .locator('#phone')
          .screenshot({ path: '/tmp/mars-chronicle-tools/' + side + i + '.jpg', quality: 88 })
      }
    }
  } finally {
    await b.close()
  }
})()
