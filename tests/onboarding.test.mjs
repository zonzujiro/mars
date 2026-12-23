import {test} from 'node:test'
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'

test('v5 entry, pass scanner and package library share the instrument',async t=>{
  const server=await preview({preview:{host:'127.0.0.1',port:0}})
  t.after(()=>server.close())
  const browser=await chromium.launch({executablePath:process.env.CHROME})
  t.after(()=>browser.close())
  const page=await browser.newPage()
  const capture=async name=>{
    if(process.env.PREVIEW)await page.screenshot({path:process.env.PREVIEW+name+'.png'})
  }
  await page.goto(server.resolvedUrls.local[0])
  await page.getByText(/Готово офлайн/).waitFor()
  await page.evaluate(()=>document.fonts.ready)
  const scan=page.getByText('Сканувати QR')
  assert.ok(await scan.isDisabled())
  for(const [width,height] of [[3768,1954],[1440,900],[844,390],[320,568],[390,844]]){
    await page.setViewportSize({width,height})
    const box=await page.locator('[data-view=register][data-skin=neutral] .glassV5').boundingBox()
    assert.ok((height<=560 || box.width<=520) && box.x>=0 && box.x+box.width<=width+1)
    assert.equal(await page.locator('.pilotPage').evaluate(el=>el.scrollWidth<=el.clientWidth),true)
    assert.ok((await scan.boundingBox()).height>=44)
    if(width<2000)await capture('entry'+width)
  }
  await page.getByLabel('Позивний').fill('Хорт')
  await scan.click()
  await page.getByText(/Камера недоступна/).waitFor({timeout:5000})
  await capture('pass')
  await page.getByText('Назад',{exact:true}).click()
  await page.getByText('Пакети ігор',{exact:true}).click()
  await page.locator('.instrument input[type=file]').waitFor({state:'attached'})
  assert.ok(await page.locator('input[type=file]').isHidden())
  assert.ok(await page.locator('.gameRow [aria-pressed=true]').isVisible())
  await capture('library')
})
