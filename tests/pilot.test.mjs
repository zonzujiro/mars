import { mkdtempSync,readFileSync,writeFileSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join,resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

function publisher(t){
  const cwd=mkdtempSync(join(tmpdir(),'mars-test-'))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  const run=(...args)=>execFileSync(process.execPath,[resolve('pack.mjs'),...args],{cwd,stdio:'pipe'})
  run('--init')
  writeFileSync(join(cwd,'map.png'),readFileSync('public/512.png'))
  writeFileSync(join(cwd,'archive.mp3'),'ID3test')
  const key=readFileSync(join(cwd,'pack-key.json'),'utf8')
  function pack(overrides={}){
    const info={id:'T1',edition:1,title:'Demo',mapCode:'MAP',audioCode:'REC',decoys:['X'],wrong:'Wrong',
      brief:'Intro',steps:['Find map','Listen','Report'],mapTitle:'Map',audioTitle:'Tape',mapText:'A',
      audioText:'B',hint:'Hint',question:'Question',answer:'123',choices:['Yes','No'],correct:0,result:'Done',...overrides}
    writeFileSync(join(cwd,'game.json'),JSON.stringify(info))
    run('.','test.mars')
    return {name:'test.mars',mimeType:'application/octet-stream',buffer:readFileSync(join(cwd,'test.mars'))}
  }
  return {pack,key}
}
import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

test('Pilot progression, sharing, package isolation and concurrent installs', async t => {
  const server = await createServer({server:{host:'127.0.0.1',port:0,watch:null},optimizeDeps:{entries:['index.html']}})
  t.after(()=>server.close())
  await server.listen()
  const browser = await chromium.launch({executablePath:process.env.CHROME})
  t.after(()=>browser.close())
  const context = await browser.newContext({viewport:{width:390,height:844}})
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const pending = new Set(), failures=[]
  page.on('request',r=>pending.add(r))
  page.on('requestfinished',r=>pending.delete(r))
  page.on('requestfailed',r=>{pending.delete(r);failures.push([r.url(),r.failure()?.errorText])})
  page.on('response',r=>{if(r.status()>=400)failures.push([r.url(),r.status()])})
  const field=page.frameLocator('iframe')
  let surface=page
  async function home(){
    surface=field
    await field.locator('article[data-page="Стан"]').waitFor()
  }
  const button = name => surface.getByRole('button',{name,exact:true}).click()
  const view = name => surface.locator('[data-view="'+name+'"]').waitFor()
  async function enter(code) {
    await surface.getByLabel('Код',{exact:true}).fill(code)
    await button('Ввести')
  }
  async function scan(code) {
    await button('Сканер')
    await enter(code)
  }
  const {key,pack}=publisher(t)
  await page.route('**/pack-key.json*',route=>route.fulfill({contentType:'application/javascript',body:'export default '+key}))
  const preview=async name=>{
    if(process.env.PREVIEW)await page.screenshot({path:process.env.PREVIEW+name+'.png'})
  }
  // Wait for the mounted controls below, independent of background asset loading.
  try {
    await page.goto(server.resolvedUrls.local[0],{waitUntil:'commit'})
    await page.getByLabel('Позивний').fill('Тест')
  } catch (error) {
    const body=await page.locator('body').innerText({timeout:500}).catch(()=>'<unavailable>')
    t.diagnostic(JSON.stringify({errors,failures,pending:[...pending].map(r=>r.url()),body:body.slice(0,400)}))
    throw error
  }
  await button('Сканувати QR')
  await enter('MARS-P1-PASS-1')
  await home()
  await preview('home')
  await button('Симуляція')
  await field.getByText('Роль у симуляції').waitFor()
  await preview('sim')
  const clockControl=field.locator('article [data-do="run"]')
  await clockControl.click()
  assert.equal(await clockControl.textContent(),'Пауза')
  await clockControl.click()
  assert.equal(await clockControl.textContent(),'Старт')
  await button('Радіація +5')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('mars.pilot.p1')).phase),0)
  await button('До гри · P1')
  await home()
  await field.getByText('Привид · Тест').waitFor()
  await scan('MARS-P1-POST')
  await surface.getByRole('alert').waitFor()
  await preview('rejected')
  await button('Журнал')
  await surface.getByText('Поки немає знахідок.').waitFor()
  await scan('MARS:DOC:1:P1:A')
  await view('radio')
  await surface.getByText(/Для завдання зчитайте/).waitFor()
  await scan('MARS-P1-POST')
  await surface.getByRole('alert').waitFor()
  await enter('MARS-P1-R07')
  await view('radio')
  await page.reload()
  await home()
  await scan('MARS-P1-POST')
  await view('post')
  await scan('MARS-P1-R07')
  await view('radio')
  await button('Журнал')
  await view('journal')
  assert.equal(await surface.locator('.scanLibrary .item').count(),2)
  await button('Завершити гру')
  await preview('finish')
  await button('Підтвердити завершення')
  surface=page
  await page.reload()
  await view('quest')
  assert.equal(await page.locator('[data-a=scan]').count(),0)
  await button('Журнал')
  await view('journal')
  assert.equal(await surface.locator('.scanLibrary .item').count(),2)
  await button('Модулі')
  await button('Пакети ігор')
  surface=page
  const upload=file=>page.locator('input[type=file]').setInputFiles(file)
  await upload(pack({answer:' 123 '}))
  await view('register')
  await page.getByLabel('Позивний').fill('Beta')
  await button('Сканувати QR')
  await enter('MARS-T1-PASS-2')
  await home()
  await scan('MARS-T1-MAP')
  await view('radio')
  await field.locator('.pilotChart img').evaluate(img=>img.decode())
  await preview('import-map')
  await scan('MARS-T1-REC')
  await button('Скласти донесення')
  await surface.getByPlaceholder('Ваша відповідь').fill('123')
  await preview('report')
  await button('No')
  await surface.getByRole('alert').waitFor()
  await button('Yes')
  await field.locator('#pilotPanel').getByText('Done').waitFor()
  await button('Журнал')
  await button('Завершити гру')
  await button('Підтвердити завершення')
  surface=page
  await button('Нова сесія')
  await button('Стерти й почати знову')
  await page.getByLabel('Позивний').fill('Gamma')
  await button('Сканувати QR')
  await enter('MARS-T1-PASS-3')
  await home()
  await scan('MARS-T1-MAP')
  await view('radio')
  await scan('MARS-T1-REC')
  await button('Скласти донесення')
  assert.equal(await surface.getByPlaceholder('Ваша відповідь').inputValue(),'')
  await button('Модулі')
  await button('Пакети ігор')
  surface=page
  await transferThroughCamera(browser,page,server.resolvedUrls.local[0],key)
  await upload(pack({title:'Other'}))
  await surface.getByText(/Інша версія/).waitFor()
  await page.getByRole('button',{name:/P1 ·/}).click()
  await view('quest')
  await button('Журнал')
  await view('journal')
  assert.equal(await surface.locator('.scanLibrary .item').count(),2)
  await button('Нова сесія')
  await button('Стерти й почати знову')
  await view('register')
  const other=await page.context().newPage()
  await other.route('**/pack-key.json*',route=>route.fulfill({contentType:'application/javascript',body:'export default '+key}))
  await other.goto(server.resolvedUrls.local[0],{waitUntil:'commit'})
  const tabs=[page,other]
  const files=tabs.map((_,i)=>pack({id:'RACE',title:'Race '+i}))
  await Promise.all(tabs.map(tab=>tab.getByText('Пакети ігор',{exact:true}).click()))
  // Hold read completion until both tabs have observed the missing ID.
  let release
  const ready=new Promise(resolve=>{release=resolve})
  let reads=0
  await context.exposeFunction('bothRead',async()=>{
    if(++reads===2)release()
    await ready
  })
  await Promise.all(tabs.map(tab=>tab.evaluate(()=>{
    const get=IDBObjectStore.prototype.get
    IDBObjectStore.prototype.get=function(id){
      const tx=this.transaction
      const request=get.call(this,id)
      if(id==='RACE'&&tx.mode==='readonly')request.addEventListener('success',()=>{
        const complete=tx.oncomplete
        tx.oncomplete=async e=>{await window.bothRead();complete.call(tx,e)}
      })
      return request
    }
  })))
  await Promise.all(tabs.map((tab,i)=>tab.locator('input[type=file]').setInputFiles(files[i])))
  const outcomes=await Promise.all(tabs.map(async tab=>{
    const result=tab.locator('[data-view=register], [role=alert]')
    await result.waitFor({timeout:5000})
    return result.textContent()
  }))
  assert.deepEqual(errors,[])
  assert.ok(reads>=2)
  assert.equal(outcomes.filter(s=>s.includes('Інша версія')).length,1)
  assert.equal(outcomes.filter(s=>s.includes('RACE') && s.includes('Race')).length,1)
})

test('publisher rejects incompatible manifests before signing',t=>{
  const {pack}=publisher(t)
  pack()
  for(const patch of [{id:'P1'},{steps:['One']},{title:'x'.repeat(65536)},{audioCode:'MAP'}]){
    assert.throws(()=>pack(patch),/Пакет пошкоджено/)
  }
})

// Feed each real QR image into the other browser's scanner as a camera frame.
// The WebRTC connection and signed package installation use production code.
async function transferThroughCamera(browser,sender,url,key){
 const receiver=await browser.newPage()
 receiver.setDefaultTimeout(15000)
 try{
   await receiver.route('**/pack-key.json*',route=>route.fulfill({contentType:'application/javascript',body:'export default '+key}))
   await receiver.goto(url,{waitUntil:'commit'})
   await receiver.getByText('Пакети ігор',{exact:true}).click()
   async function pointCamera(page,image){
     await page.evaluate(async src=>{
       const img=new Image()
       img.src=src
       await img.decode()
       const canvas=document.createElement('canvas')
       canvas.width=canvas.height=img.width
       const ctx=canvas.getContext('2d')
       navigator.mediaDevices.getUserMedia=async()=>{
         const stream=canvas.captureStream(10)
         ctx.drawImage(img,0,0)
         return stream
       }
     },image)
   }
   await sender.getByRole('button',{name:'Передати',exact:true}).click()
   await pointCamera(receiver,await sender.locator('.transferCode').getAttribute('src'))
   await receiver.getByText('Отримати гру за QR',{exact:true}).click()
   await pointCamera(sender,await receiver.locator('.transferCode').getAttribute('src'))
   await sender.getByRole('button',{name:'Зчитати QR-відповідь'}).click()
   await sender.getByText(/Файл передано/).waitFor()
   await receiver.locator('[data-view=register]').waitFor()
   await receiver.getByRole('heading',{name:'Demo',exact:true}).waitFor()
   await receiver.locator('.sectorTag',{hasText:'T1'}).waitFor()
   assert.equal(await receiver.getByLabel('Позивний').inputValue(),'')
   await sender.getByText('До пакетів',{exact:true}).click()
 }finally{
   await sender.evaluate(()=>{delete navigator.mediaDevices.getUserMedia})
   await receiver.close()
 }
}
