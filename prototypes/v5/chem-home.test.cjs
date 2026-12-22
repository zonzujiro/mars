const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const dir=process.argv[2]
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME})
 try{
 for(const width of [390,320,430]){
 const p=await browser.newPage({viewport:{width,height:width===320?680:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'})
 await p.route('https://mars.test/**',r=>r.fulfill({path:dir+(new URL(r.request().url()).pathname==='/'?'/index.html':new URL(r.request().url()).pathname)}))
 await p.goto('https://mars.test/')
 const tap=id=>p.locator('[data-do="'+id+'"]:visible').first().tap({timeout:4000})
 const shot=async name=>{
  await p.evaluate(()=>document.fonts.ready)
  if(process.env.PREVIEW)await p.screenshot({path:process.env.PREVIEW+width+'-'+name+'.png'})
 }
 for(const team of ['free','ghost','bandit','chem']){
  await tap('lab')
  await tap('team:'+team)
  await shot(team)
  const color=sel=>p.locator(sel).first().evaluate(el=>getComputedStyle(el).color)
  const cool=team==='chem'||team==='free'
  const accent=cool?'rgb(82, 222, 237)':'rgb(255, 182, 56)'
  assert.equal(await color('.workbench [data-do=edit]'),accent)
  assert.equal(await color('#phone nav button.active'),cool?accent:'rgb(255, 189, 80)')
  await tap('go:Модулі')
  await shot(team+'-modules')
  if(cool){
   assert.equal(await color('#phone nav button.active'),accent)
   assert.equal(await p.locator('#phone article').first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(12, 20, 25)')
   await tap('go:Гаманець')
   assert.equal(await color('.walletActions button'),accent)
   await tap('request')
   await shot(team+'-request')
   assert.equal(await p.locator('dialog[open] .moneyValue input').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(25, 37, 43)')
   assert.equal(await p.locator('dialog[open] .primary').first().evaluate(el=>getComputedStyle(el).backgroundColor),accent)
   await tap('close')
  }
  await tap('go:Стан')
 }
 const readings=p.locator('.status .reading')
 const [hp,dose]=await readings.evaluateAll(els=>els.map(el=>el.getBoundingClientRect().toJSON()))
 assert.ok(hp.bottom<=dose.top)
 await tap('go:Завдання фракції')
 await shot('objective')
 await p.locator('article .workbench .tiles').waitFor({state:'hidden',timeout:3000})
 await tap('go:Стан')
 await shot('returned')
 await p.close()
 }
 }finally{await browser.close()}
})()

