const { chromium } = require('playwright'),
  fs = require('fs')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  const page = await browser.newPage()
  for (const name of ['kit', 'zone', 'props', 'fieldkit', 'graphite', 'factionkit', 'posts', 'bezel'].filter(
    (n) => !process.argv[2] || n === process.argv[2]
  )) {
    const src =
      'data:image/png;base64,' + fs.readFileSync('apps/pda/prototypes/v5/' + name + '.png').toString('base64')
    const exports = await page.evaluate(
      async ({ src, name }) => {
        const pic = new Image()
        pic.src = src
        await pic.decode()
        return (name === 'graphite' ? [-1, 0] : [-1, 0, 1, 2, 3]).map((i) => {
          const canvas = document.createElement('canvas')
          canvas.width = canvas.height = i < 0 ? 420 : name === 'zone' ? 610 : 420
          const c = canvas.getContext('2d')
          c.imageSmoothingQuality = 'high'
          if (i < 0) c.drawImage(pic, 0, 0, 420, 420)
          else if (name === 'graphite') c.drawImage(pic, 0, 0, 420, 420)
          else if (name === 'bezel') {
            const [y, h] = [
              [49, 210],
              [282, 211],
              [516, 224],
              [761, 224]
            ][i]
            canvas.width = 1120
            canvas.height = Math.round((h * 1120) / 1526)
            c.imageSmoothingQuality = 'high'
            c.drawImage(pic, 5, y, 1526, h, 0, 0, canvas.width, canvas.height)
          } else if (name === 'posts') {
            const w = pic.width / 2,
              h = pic.height / 2
            canvas.width = 720
            canvas.height = Math.round((720 * h) / w)
            c.drawImage(
              pic,
              w * (i % 2) + 8,
              h * Math.floor(i / 2) + 8,
              w - 16,
              h - 16,
              0,
              0,
              canvas.width,
              canvas.height
            )
          } else if (name === 'factionkit') {
            const w = pic.width / 2,
              h = pic.height * (i % 2 ? 0.5 : 0.493)
            c.drawImage(pic, w * (i % 2), i < 2 ? 0 : h, w, i < 2 ? h : pic.height - h, 4, 4, 412, 412)
          } else if (name === 'kit')
            c.drawImage(
              pic,
              627 * (i % 2),
              i < 2 ? 0 : 600,
              627,
              i < 2 ? 600 : 654,
              10,
              i < 2 ? 19 : 3,
              400,
              i < 2 ? 382 : 417
            )
          else if (name === 'fieldkit') {
            const d = pic.width / 2,
              y = d * 0.958
            c.drawImage(pic, d * (i % 2), i < 2 ? 0 : y, d, i < 2 ? y : pic.height - y, 7, 8, 406, 404)
          } else {
            const d = pic.width / 2
            c.drawImage(
              pic,
              d * (i % 2) + 7,
              d * Math.floor(i / 2) + 7,
              d - 14,
              d - 14,
              0,
              0,
              canvas.width,
              canvas.height
            )
          }
          return canvas.toDataURL(i < 0 ? 'image/png' : 'image/webp', 0.91).split(',')[1]
        })
      },
      { src, name }
    )
    exports.forEach((data, i) =>
      fs.writeFileSync(
        i ? 'apps/pda/prototypes/v5/' + name + (i - 1) + '.webp' : process.env.PREVIEW + name + '.png',
        Buffer.from(data, 'base64')
      )
    )
  }
  await browser.close()
})()
