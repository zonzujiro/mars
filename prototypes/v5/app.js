import {player,connectPlayers,stopPlayers} from './audio.js'
import QR from 'qrcode'
import decode from 'jsqr'
import '@fontsource-variable/oswald'
import '@fontsource-variable/roboto-condensed'
import './style.css'
import './field.css'
import '@fontsource-variable/exo-2'
import {insignia} from './stalker.js'
import './stalker.css'
import './instrument.css'
import './panel.css'
import './field-details.css'
import './readouts.css'
import './tactical.css'
import './dashboard.css'
import './workbench.css'
import './scenes.css'
import './market.css'
import './spacing.css'
import './revival.css'
import './legacy.css'
import './surfaces.css'
import '@fontsource-variable/roboto'
import './awareness.css'
import './field-portrait.css'
import './preview.css'
import {resizePreview} from './preview.js'
import {locationCheck} from './location.js'
document.body.dataset.look='stalker'
const $=q=>document.querySelector(q),screen=$('article'),modal=$('dialog')
const rotation=$('#rotatePreview')
rotation.onclick=async()=>{
 const body=document.body,phone=$('#phone')
 if(body.classList.contains('rotating'))return
 const landscape=!body.classList.contains('previewLandscape')
 const motion=!matchMedia('(prefers-reduced-motion:reduce)').matches
 const turn=landscape?45:-45
 const upright={transform:'none',opacity:1}
 const tilted=angle=>({transform:'rotate('+angle+'deg) scale(.8)',opacity:.35})
 body.classList.remove('lab','sim')
 rotation.setAttribute('aria-pressed',String(landscape))
 body.classList.add('rotating')
 try{
  if(motion)await phone.animate([upright,tilted(turn)],{duration:180,easing:'ease-in'}).finished
  body.classList.toggle('previewLandscape',landscape)
  resizePreview()
  if(motion)await phone.animate([tilted(-turn),upright],{duration:240,easing:'ease-out'}).finished
 }finally{body.classList.remove('rotating')}
}
const gps=locationCheck(screen)
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const b=(a,l,c='')=>'<button class="'+c+'" data-do="'+esc(a)+'">'+l+'</button>'
const tag=x=>'<small>'+x+'</small>',line=(x,y)=>'<div class="line">'+x+y+'</div>',grid=x=>'<div class="grid">'+x+'</div>'
const list=(a,f)=>a.map(f).join(''),sym=(n,paint=n)=>insignia(paint,icon(symbols[n]||paths[n]||paths[3])),title=t=>'<h2>'+esc(t)+'</h2>'
const dock=()=>tactical?['Стан','Сканер','Модулі']:['Стан','Мапа','Сканер','Модулі'], teams=['free','ghost','chem','bandit'],roles=['Гравець','Керівник','Торговець','Організатор']
const type={hp:'Персонаж',cash:'Гаманець',doc:'Знахідка',scan:'Сканування',team:'Фракція',award:'Досягнення',goal:'Завдання',kit:'Спорядження'}
const signs={hp:'heart',cash:'trade',doc:3,scan:2,team:'base',award:'suit',goal:'quest',kit:'pack'}
const docs={POST:['Журнал чергового','Останній сеанс обірвався о 04:10. Копію сховано за дверима лабораторії.',10],LAB:['Протокол № 17','Зразок передано на базу. Керівник чекає на протокол для звірки.',12],CAMP:['Знімок табору','На звороті олівцем написано «Побачимось біля Маяка».',21]}
const prices={MED:150,RAD:100,SUIT:450,SECRET:150,OTHER:100}
const goods={MED:'Аптечка',RAD:'Антирад',SUIT:'Комбінезон',SECRET:'Торгова таємниця',OTHER:'Товар або послуга'}
// Synthetic field codes. A clue never satisfies a progression scan.
const clueStep={SHIFT:0,FREQ:0,KEY:1,DESK:2}
Object.assign(docs,{
 SHIFT:['Записка змінника','Черговий переніс рацію з вежі до кімнати біля входу.'],
 FREQ:['Позначка на батареї','На корпусі видряпано «04:10». Поряд із рацією шукайте журнал зміни.'],
 KEY:['Бірка від ключа','На бірці написано «Архів». На звороті — «Шафа біля вікна».'],
 DESK:['Наказ по штабу','Керівник чекає біля входу до штабу. До звіту потрібен протокол № 17.']
})
const widgets={master:'Майстер гри',leader:'Керування фракцією',trade:'Торгівля',gear:'Спорядження',dose:'Дозиметр',profile:'Профіль',goal:'Завдання фракції',money:'Гаманець',map:'Мапа',award:'Досягнення',docs:'Журнал',time:'Хронологія'}
const uid=()=>crypto.randomUUID().slice(0,12),key='mars.demo.v5.1'
// Rehearsals have their own synthetic actors. No demo progress is overwritten.
const scenarios={find:'Знахідка',trade:'Торгівля',join:'Вступ до фракції',zone:'Радіація'}
const choice=new URLSearchParams(location.search).get('flow')
const flow=Object.hasOwn(scenarios,choice)?choice:''
let sceneReceipt,seller,buyer,invoice,relay=true,transfer='',paid=false,received=false
function startScene(){
 fixture()
 if(flow==='zone'){dose(29,'Попереднє опромінення');p.alerts=[]}
 if(flow==='trade'){
  buyer=p
  seller=fresh('Лис','bandit')
  seller.clock=p.clock;seller.suit=20
  p=seller;role=2;page='Стан'
 }else if(flow==='find'||flow==='join'){
  page='Сканер'
  transfer=flow==='find'?'POST':'M5:'+JSON.stringify({game:eventId(),kind:'pass',team:'ghost',name:'Ворон',id:uid(),from:'leader'})
 }
}
function flowMenu(){
 actionSheet(title('Інтерактивні сценарії')+'<a class="row" href="/guide/">Покроковий огляд ›</a>'+tag('Окреме демо · стан гри не зміниться')+
 list(Object.entries(scenarios),([k,t])=>'<a class="flowLink" href="?flow='+k+'">'+t+'<span>›</span></a>'))
}
function sceneCode(bill){
 // In the linked rehearsal the simulated relay releases the text on payment.
 return relay&&bill.key==='SECRET'?{...bill,secret:''}:bill
}
function sceneControls(){
 if(!flow)return
 const head=$('body>header')
 if(p.dead){head.innerHTML=b('flows','Сценарії')+b('jump','+ час')+b('base:'+p.team,'На базу')+'<a href="./">Вийти</a>';return}
 head.innerHTML='<button data-do="flows">Сценарії</button><a href="?flow='+flow+'">Спочатку</a><a href="./">Вийти</a>'
 document.querySelector('.guide')?.remove()
 let hint=''
 if(flow==='zone'&&page==='Стан'){
  const hit=p.log.some(e=>e.sceneHit)
  hint=hit?b('go:Персонаж','Переглянути впливи ›'):p.zone==='Радіація'?b('expose','Залишитися · +3 хв'):b('rad','Увійти в зону радіації')
 }else if(flow==='trade'){
  if(paid&&received)hint=b('switchActor',p===buyer?'До продавця · '+money(seller.cash):'До покупця · '+money(buyer.cash))
  else if(paid&&p===buyer)hint=b('showReceipt','Показати квитанцію')
  else if(transfer&&page!=='Сканер')hint=b('go:Сканер','До сканера')
 }
 if(hint)screen.insertAdjacentHTML('afterbegin','<div class="guide">'+hint+'</div>')
}
function swapPhone(actor,where,code=''){
 close();p=actor;role=actor===seller?2:0
 transfer=code;page=where;trail.length=0;selectLayout();draw();screen.scrollTop=0
}
function scanScene(){
 const el=$('.finder')
 if(!el||!transfer)return
 const raw=transfer
 const animation=el.animate([{filter:'brightness(1)'},{filter:'brightness(1.45)',transform:'scale(.97)'},{filter:'brightness(.7)'}],{duration:matchMedia('(prefers-reduced-motion:reduce)').matches?0:220})
 animation.onfinish=()=>{if(el.isConnected&&!modal.open&&raw===transfer)receive(raw)}
}
function ceremony(activation=false){
 if(matchMedia('(prefers-reduced-motion:reduce)').matches)return
 const overlay=document.createElement('div')
 overlay.className='ceremony'
 overlay.innerHTML=symTeam()+tag(activation?'Персонажа активовано':'Вступ до фракції')+title(activation?p.name:teamName(p.team))
 $('#phone section').append(overlay)
 overlay.onanimationend=()=>overlay.remove()
 overlay.onclick=()=>overlay.remove()
}
function finishTrade(){
 if(received)return
 const bill=seller.bills.find(x=>x.id===invoice.id)
 if(!bill)return
 const active=p
 try{p=seller;settle(buyer.name,bill.id)}finally{p=active}
 received=true
}
function purchaseResult(secretDoc){
 const doc=invoice.key==='SECRET'
 const dest=doc?'Журнал':invoice.key==='OTHER'?'Гаманець':'Спорядження'
 detailSheet('<div class="sceneSuccess">'+title('Оплачено · '+money(invoice.sum))+'<p>'+esc(invoice.reason)+'</p></div>'+
 (secretDoc?details(secretDoc):'')+tag('Демо · квитанцію отримав '+esc(seller.name))+b('go:'+dest,'Відкрити · '+dest,'primary')+
 b('switchActor','Переглянути продаж · '+seller.name,'row'))
}

function fresh(name='Сокіл',team='free'){
 return {noticeVersion:1,started:true,round:1,id:uid(),team,name,bio:'',photo:'',hp:100,rad:0,suit:0,cash:0,steps:{},items:[],log:[],alerts:[],seen:[],bonus:250,layoutVersion:3,widgets:['map','money','goal'],clock:43200,zone:'',storm:0}
}
let p=fresh(),archive=[],role=0,page='Стан',back={},photo='',stream,timeout,zoom=1,running=false,cam=0
const teamName=t=>factions[t][0],step=()=>role===2?null:(p.steps[p.team]||0)
const goal=(index=step())=>[({free:'Звірити передачу з рацією на посту',ghost:'Перевірити зв’язок із постом',chem:'Відновити запис зміни',bandit:'Знайти рацію в черговій кімнаті'})[p.team],'Знайти протокол у лабораторії','Передати протокол керівнику','Завдання виконано'][index]
const money=n=>n.toLocaleString('uk-UA')+' ₴',clock=n=>new Date(n*1000).toISOString().slice(11,19)
function log(k,t,detail='',extra={},notify=false){
 const ev={k,t,detail,id:uid(),time:p.clock,team:p.team,...extra}
 if(k==='doc')ev.unread??=true
 p.log.unshift(ev)
 if(notify&&!(p.offline&&k==='hp'))p.alerts.unshift(ev.id)
 return ev
}
const eventBy=id=>p.log.find(e=>e.id===id)
function pay(amount,reason,who,notify=false){
 p.cash+=amount
 log('cash',reason,who,{amount,balance:p.cash},notify)
}
function fixture(){
 p=fresh()
 p.cash=750;p.suit=20;p.rad=16;p.hp=84
 log('team','Вільні','Реєстрація на Маяку')
 demoPayments()
 p.clock+=520;log('kit','Комбінезон','Захист 20%')
 p.clock+=170;discover('CAMP');demoEntries()
 p.clock+=320;log('hp','Опромінення','Доза +16% · околиці мосту')
 p.clock+=90;pay(500,'Доставка зразка','Лис · Торговець')
 p.clock+=130;log('hp','Аномалія','−16 здоров’я · костюм поглинув 4',{before:100,after:84})
 p.alerts=[]
 seedQuest()
}
function seedQuest(){
 // Only enrich the original example. Never replay scans, bonuses or notifications.
 if(flow||p.exampleQuest||p.closed||p.ended||Object.values(p.steps).some(Boolean)||
  !p.log.some(e=>e.time===43200&&e.detail==='Реєстрація на Маяку')||
  p.log.some(e=>e.k==='team'&&e.detail!=='Реєстрація на Маяку'&&!e.detail?.endsWith(' · Демо'))||
  p.log.some(e=>e.k==='doc'&&(clueStep[e.code]!=null||['POST','LAB'].includes(e.code))))return
 p.exampleQuest=p.team
 p.steps[p.team]=2
 for(const [code,time,index] of [['SHIFT',43305],['FREQ',43401],['POST',43498,1],['KEY',43602],['LAB',43703,2],['DESK',43862]]){
  const [t,detail,img]=docs[code]
  log('doc',t,detail,{code,img,time,original:true,via:'Полігон',advanced:!!index,sample:true,unread:false})
  if(index)log('goal',goal(index),teamName(p.team),{sample:true,time})
 }
 p.log.sort((a,b)=>b.time-a.time)
}
function discover(code,via='Полігон'){
 const [t,detail,img]=docs[code]
 const e=log('doc',t,detail,{code,img,via,original:via==='Полігон'})
 const n=step()
 if((code==='POST'&&n===0)||(code==='LAB'&&n===1&&e.original)){e.advanced=true;advance()}
 const count=discoveryCount()
 if(count>=3&&!p.log.some(x=>x.k==='award'))award()
 return e
}
function advance(){p.steps[p.team]=step()+1;log('goal',goal(),teamName(p.team),{},step()===3)}
function award(){
 log('award','Дослідник','Три різні знахідки'+(p.bonus?' · +'+money(p.bonus):''),{},true)
 if(p.bonus)pay(p.bonus,'Досягнення «Дослідник»','Майстер гри')
}
function save(){
 if(flow)return
 let failed=false
 try{localStorage.setItem(key,JSON.stringify({p,archive}))}catch{failed=true}
 const warning=$('#storageWarning')
 if(failed&&!warning){
  const node=document.createElement('div')
  node.id='storageWarning';node.setAttribute('role','alert')
  node.textContent='Зміни не збережено. Перевірте доступ і вільне місце.'
  $('#bar').after(node)
 }else if(!failed)warning?.remove()
 return !failed
}
if(flow)startScene();else try{const data=JSON.parse(localStorage.getItem(key));if(data)({p,archive}=data);else fixture()}catch{fixture()}
// Remove obsolete automatic notices from old saves without rewriting history.
if(!p.noticeVersion){
 const keep=new Set(p.log.filter(e=>e.k==='award'||e.k==='cash'&&e.amount>0&&!e.t.startsWith('Досягнення')&&!e.t.startsWith('Обмін')||
  e.hazard==='Аномалія'&&e.after>0||['Викид минув','Завдання виконано','Початок гри'].includes(e.t)||e.k==='team'&&e.detail?.includes('Виключення')).map(e=>e.id))
 p.alerts=p.alerts.filter(id=>keep.has(id));p.noticeVersion=1
}
// Retire cash totals from older demo saves without changing their digital ledger.
for(const record of [p,...archive]){
 delete record.paper
 for(const e of record.log||[]){
  if(e.k==='scan'&&e.detail?.startsWith('Пломба · '))e.detail='Додано до спорядження через QR'
  if(e.k!=='cash'||!e.t.startsWith('Обмін · '))continue
  e.detail=e.detail.split(' · готівка ')[0]
  delete e.paperBalance
  delete e.paperDelta
  delete e.digitalDelta
 }
}
demoEntries()
demoPayments()
seedQuest()
// Preserve explicitly edited layouts. Only migrate the original untouched preset.
if(!p.layoutVersion&&p.widgets.join(',')==='goal,money,map,docs,award')p.widgets=['map','money','goal']
if(p.layoutVersion!==3&&p.widgets.join(',')==='goal')p.widgets=['map','money','goal']
p.layoutVersion=3
p.started??=true
p.returnTime??=0;p.healing??=0;p.hazardTime??=0
function scanError(t){
 if(!modal.open&&page==='Сканер'){
  const view=$('.scanner .finder')
  if(view){
   let error=view.querySelector('.scanError')
   if(!error){error=document.createElement('span');error.className='scanError';error.setAttribute('role','alert');view.append(error)}
   error.textContent=t
   return
  }
 }
 return toast(t)
}
function toast(t){
 const x=$('output');if(modal.open){let msg=$('#msg');if(!msg){msg=document.createElement('p');msg.id='msg';msg.setAttribute('role','alert');$('.sheetBody').prepend(msg);$('.sheetBody').scrollTop=0}msg.textContent=t;return}x.hidden=false;x.textContent=t;clearTimeout(timeout);timeout=setTimeout(()=>x.hidden=true,2600)}
function picture(i,t=p.team){return '<i class="art" data-shot="'+i+'" style="background-image:url(./'+t+'.jpg);background-position:'+(i%2?'99%':'1%')+' '+(i>1?'99%':'1%')+'"></i>'}
const avatar=()=>'<img class="face" alt="" src="'+(p.photo||'./'+(p.team==='chem'?'chemist':p.team)+'-1.webp')+'">'
function eventCard(e){
 const cash=e.k==='cash',img=cash&&!tactical?icon(e.amount>0?symbols.wallet:'M3 10L21 3 14 21 10 13 3 10M10 13L21 3'):e.img?'<img class="thumb" src="./chronicle-'+e.img+'.jpeg" alt="">':sym(signs[e.k])
 return historyRow(e,img+'<span>'+tag(clock(e.time)+' · '+esc(cash&&e.detail?e.detail:type[e.k]))+'<strong>'+esc(e.t)+'</strong></span>'+(cash?'<b class="'+(e.amount>0?'plus':'minus')+'">'+(e.amount>0?'+':'')+money(e.amount)+'</b>':'›'),'entry')
}
const walletGlyph=path=>'<svg viewBox="0 0 36 32" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+path+'"/></svg>'
function wallet(){
 const transactions=p.log.filter(e=>e.k==='cash')
 const face='<div class="passCard digital">'+picture(3)+line(symTeam()+esc(teamName(p.team)),tag('07'))+
 tag('На рахунку')+'<strong>'+money(p.cash)+'</strong></div>'
 const request=walletGlyph('M12 12V6L32 2V7M12 6L33 8V29H12V23M1 17H20M15 12L20 17L15 22M28 17H29')
 const swap=walletGlyph('M3 9H33M26 2L33 9L26 16M33 23H3M10 16L3 23L10 30')
 const bar=b('request',request+'Запит коштів')+b('exchange',swap+'Обмін')
 return '<div class="walletView">'+face+actionBar('quickBar walletActions',bar)+
 list((p.bills||[]).filter(x=>x.key==='PAY'),x=>b('pending:'+x.id,'Рахунок · '+esc(x.reason)+' · '+money(x.sum)+'　›','row'))+
 title('Рух коштів')+(list(transactions,eventCard)||tag('Ще немає операцій'))+'</div>'
}
function itemValue(code){return code==='MED'?p.hp:code==='RAD'?p.rad:p.suit}
function itemBlock(code){
 if(code==='MED'&&p.hp>=100)return 'Здоров’я повне'
 if(code==='RAD'&&p.rad===0)return 'Доза 0%'
 if(code==='SUIT'&&p.suit===20)return 'Уже вдягнено'
 return ''
}
function personalImpact(e){
 return e.k==='hp'||(e.k==='kit'&&(e.t===goods.MED||e.t===goods.RAD))
}
function gear(){
 const virtual=list(p.items,(key,i)=>{
  const blocked=itemBlock(key),cls='inventoryRow item-'+key
  const body=sym(key==='SUIT'?'suit':'pack')+'<span>'+esc(goods[key])+'</span>'+tag(blocked||(key==='SUIT'?'Одягти':'Використати'))
  return blocked?'<div class="'+cls+'">'+body+'</div>':b('use:'+i,body,cls)
 })
 const history=p.log.filter(e=>e.k==='kit'&&e.t!=='Прив’язка датчика')
 const real=list(p.physical||[],(n,i)=>b('remove:'+i,esc(n)+tag('Прибрати'),'inventoryRow'))
 return '<div class="outfit">'+picture(1)+armor(p.suit/10)+'<span>'+tag('Захист')+'<strong>'+p.suit+'%</strong>'+tag(p.suit?'Комбінезон':'Без костюма')+'</span></div>'+
 line(title('Віртуальні речі'),tag(String(p.items.length)))+(virtual||tag('Поки порожньо'))+
 line(title('Фізичні речі'),b('physical','+ Додати','link'))+(real||tag('Немає записів'))+
 (history.length?'<details class="episode"><summary>Історія спорядження</summary>'+list(history,e=>historyRow(e))+'</details>':'')
}
function uniqueDocs(entries){
 const seen=new Set()
 return entries.filter(e=>{
  const key=e.code||e.id
  if(seen.has(key))return false
  seen.add(key)
  return true
 })
}
function discoveries(){
 return uniqueDocs(p.log.filter(e=>e.k==='doc'&&!e.sample&&e.code).reverse())
}
function discoveryCount(){
 return discoveries().length
}
function medal(){
 const earned=p.log.find(e=>e.k==='award'),count=Math.min(3,discoveryCount())
 const marks='<span class="medal '+(earned?'earned':'')+'"><span>'+sym('quest')+'</span></span>'
 return '<div class="achievement">'+picture(1)+marks+tag(earned?'Здобуто · '+clock(earned.time):'Відкрито '+count+' / 3')+title('Дослідник')+
 '<span class="progress">'+[1,2,3].map(n=>'<i class="'+(n>count?'empty':'')+'"></i>').join('')+'</span>'+
 (earned?tag(esc(earned.detail)):tag('Знайти три різні матеріали · '+money(p.bonus)))+'</div>'+
 title('Зараховані знахідки')+(list(discoveries().slice(0,3).reverse(),eventCard)||tag('Скануйте різні матеріали на полігоні.'))+
 list(p.log.filter(e=>e.k==='cash'&&e.t==='Досягнення «Дослідник»'),eventCard)
}
function actionBar(style,actions){
 return '<div class="'+style+'" role="group">'+actions+'</div>'
}
function passport(){
 const changes=p.log.filter(e=>e.k==='team'&&e.detail?.includes(' → ')&&e.detail.split(' · ')[0].split(' → ')[0]!==teamName(e.team))
 return '<div class="passport">'+picture(0)+avatar()+'<span>'+tag(symTeam()+teamName(p.team))+title(p.name)+tag('ID · '+esc(p.id))+'</span></div>'+
 '<div class="passFacts">'+line(tag('База'),esc(factions[p.team][1]))+line(tag('Відродження'),p.team==='free'?'Будь-яка база':'На базі фракції')+'</div>'+
 (p.bio?'<p>'+esc(p.bio)+'</p>':'')+actionBar('profileActions',b('profile',sym('person')+'Редагувати')+b('id',sym(2)+'Мій QR'))+(p.team!=='free'?b('leave','Вийти з фракції ›','row leaveTeam'):'')+(changes.length?title('Зміни фракції')+chronology(changes):'')+b('end','Завершити історію персонажа ›','retireLink')
}
const merchant=()=>role===2||p.team==='bandit'
const orders=()=>(p.bills||[]).filter(x=>x.key!=='PAY')
function tradeStats(){
 const sales=ledger().sales.map(eventBy).filter(Boolean)
 return {sales,total:sales.reduce((sum,e)=>sum+e.amount,0),open:orders().length}
}
function tradeWidget(){
 const {sales,total,open}=tradeStats()
 return '<div data-tile="trade" class="wide tile marketSlot">'+b('go:Торгівля',
 '<span>'+sym('trade')+' Торгівля</span><strong>'+money(total)+'</strong>'+
 tag('Продажі · '+sales.length+'   Очікують оплати · '+open)+'<i>До товарів ›</i>','marketLink')+'</div>'
}
function desk(){
 const {sales,total}=tradeStats()
 const mode=flow==='trade'&&!paid?b('relay',relay?'Демо · зі зв’язком ›':'Демо · офлайн ›','link'):''
 return '<div class="market">'+line(tag('Виторг · '+money(total)),mode||b('go:Гаманець','Гаманець ›','link'))+
 (orders().length?title('До сплати')+list(orders(),x=>b('pending:'+x.id,sym(2)+esc(x.reason)+' · '+money(x.sum)+' ›','link')):'')+
 (flow==='trade'&&received?'':stock(role===2?Object.keys(goods):['SECRET','OTHER']))+
 (sales.length?title('Продажі')+list(sales,e=>eventCard(e)):'')+'</div>'
}
function launcher(){
 const entries=[['Персонаж','heart'],['Гаманець','wallet'],['Журнал',3],['Спорядження','pack'],['Досягнення','badge'],['Завдання фракції','quest'],['Хронологія','time']]
 if(tactical)entries.splice(1,0,['Мапа',1])
 const tools=(role===1?b('go:Керування фракцією',symTeam()+'Керування фракцією ›','row'):'')+(merchant()?b('go:Торгівля',sym('trade')+'Торгівля ›','row'):'')+(role===3?b('go:Майстер гри',sym('settings')+'Майстер гри ›','row'):'')
 return b('go:Профіль',picture(0)+avatar()+'<span>'+tag(teamName(p.team))+'<strong>'+esc(p.name)+'</strong></span>›','profileLaunch')+tools+
 '<div class="apps">'+list(entries.filter(([,i])=>role!==2||i!=='quest'),([t,i])=>b('go:'+t,'<span>'+sym(i)+'</span>'+t))+'</div>'+
 b('notices',bell+'Сповіщення　'+(pendingNotices().length||'')+' ›','row')+
 b('go:Налаштування',sym('settings')+'Налаштування　›','row')
}
const bell=icon('M5 10a7 7 0 0 1 14 0v5l2 3H3l2-3zM10 21h4')
function pendingNotices(){
 const pending=new Set(p.alerts)
 return p.log.filter(e=>pending.has(e.id)&&(!p.offline||e.k!=='hp'))
}
function forgetNotice(id){
 p.alerts=p.alerts.filter(k=>k!==id)
}
function noticeText(e,expanded=false){
 const t=e.expelled?'Вас виключено з фракції':e.t
 const amount=e.amount?signed(e.amount):''
 const symbol=e.emission?icon(symbols.dose):sym(signs[e.k])
 const summary='<strong>'+esc(t)+'</strong>'+tag(esc(e.detail))
 const value=amount?'<b>'+esc(amount)+'</b>':''
 if(!expanded)return symbol+'<span>'+summary+'</span>'+value
 return '<span class="noticeMeta">'+symbol+esc(type[e.k])+'<time>'+clock(e.time)+'</time></span><span class="noticeCopy">'+summary+'</span>'+value
}
function centerBody(){
 const entries=pendingNotices()
 return '<div class="noticeCenter">'+title('Сповіщення')+
 (list(entries,e=>'<div class="inbox" data-swipe="'+e.id+'">'+b('event:'+e.id,noticeText(e,true),'noticeLine')+
 '<button class="link" aria-label="Закрити сповіщення" data-do="ack:'+e.id+'">×</button></div>')||'<p>Немає нових сповіщень</p>')+
 b('go:Хронологія','Хронологія ›','link')+'</div>'
}
function refreshCenter(){
 const body=modal.querySelector('.sheetBody'),top=body.scrollTop
 body.innerHTML=centerBody()
 body.scrollTop=top
 modal.querySelector('[data-do=read]').hidden=!pendingNotices().length
}
let noticeMotion,noticeTouch
function moveNotices(out){
 noticeMotion?.cancel()
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const top='translateY(-'+(modal.offsetTop+modal.offsetHeight+8)+'px)'
 noticeMotion=modal.animate({transform:out?['none',top]:[top,'none']},{duration:out?190:260,easing:out?'ease-in':'cubic-bezier(.2,.75,.2,1)'})
 return noticeMotion
}
function notices(){
 presentSheet('notifications',centerBody())
 moveNotices(false)
 modal.querySelector('.sheetHead').insertAdjacentHTML('beforeend',b('read','Закрити всі','link'))
 modal.querySelector('[data-do=read]').hidden=!pendingNotices().length
}

function journalTransfer(e){
 if(p.dead||p.closed||p.ended||e.k!=='doc')return ''
 const command=e.code&&Object.hasOwn(docs,e.code)?'share:'+e.code:'shareEntry:'+e.id
 const qrIcon=icon('M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4M14 20h2M20 14h1')
 return '<button class="journalTransfer" data-do="'+esc(command)+'" aria-label="Передати через QR · '+esc(e.t)+'">'+qrIcon+'Передати через QR</button>'
}
function journal(entries,transfer=false){
 return '<div class="feed">'+(list(entries,e=>{
 const photo=e.img?'<img src="./chronicle-'+e.img+'.jpeg" alt="">':''
 const meta=clock(e.time)+' · '+(e.clip?'Аудіо':photo?'Фото':e.k==='scan'?'Скан':'Текст')
 const symbol=tactical?icon(e.clip?'M2 12h4l2-7 4 14 3-12 2 5h5':photo?'M2 3h20v18H2zM2 16l6-6 5 5 4-4 5 5M16 7h1v1h-1z':'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h8'):''
 return '<div class="finding">'+b('event:'+e.id,photo+'<span>'+symbol+tag(meta)+'<strong>'+esc(e.t)+' ›</strong><span class="excerpt">'+esc(e.detail)+'</span></span>','entry')+(e.clip?player():'')+(transfer?journalTransfer(e):'')+'</div>'
 })||tag('Скануйте QR, щоб додати фото, аудіо чи документ.'))+'</div>'
}
// Historical demo entries reconcile to the fixture's opening wallet. Never replay payments.
function demoPayments(){
 const start=p.log.find(e=>e.time===43200&&e.k==='team'&&e.detail==='Реєстрація на Маяку')
 if(!start||p.log.some(e=>e.k==='cash'&&e.time<=43720))return
 let balance=0
 const rows=[
  [25,700,'Стартові кошти','Майстер гри'],
  [104,-150,'Аптечка','Торговець · Лис'],
  [165,300,'Супровід каравану','Від · Ворон'],
  [233,-100,'Антирад','Торговець · Лис'],
  [308,-200,'Відомості про переправу','Кому · Крук'],
  [414,350,'Розвідка маршруту','Від · Сова'],
  [490,-150,'Ремонт спорядження','Кому · Майстер']
 ].map(([dt,amount,t,detail])=>({id:uid(),team:start.team,time:start.time+dt,k:'cash',amount,balance:balance+=amount,t,detail,sample:true}))
 p.log.push(...rows)
 p.log.sort((a,b)=>b.time-a.time)
}
function sampleDocuments(){
 return [
 {t:'Сигнал із табору',detail:'Фрагмент ефіру · сектор 07',clip:true,time:43820},
 {t:'Польова записка',detail:'Після дощу стежку затопило. Пішли в обхід уздовж берега. Біля переправи залишили ліхтар.',time:43770},
 {t:'Зелений прапор',img:16,detail:'На фото з північного в’їзду шлагбаум ще опущений. За ним видно відкритий ангар.',time:43702},
 {t:'Уривок із накладної',detail:'Два ящики передали Лису. Рядок із прізвищем другого отримувача вирвано.',time:43630},
 {t:'Панорама промзони',img:4,detail:'За трубами видно просвіт між цехами. На полях підпис «Обхід зі сходу».',time:43560},
 {t:'Запис у блокноті',detail:'Сова залишила запасну батарею під лавою. Забрати до сутінків.',time:43475},
 {t:'Маршрут патруля',detail:'Від Маяка до мосту й назад уздовж річки. На другому колі перевірити сліди біля води.',time:43350}
 ]
}
function demoEntries(){
 const camp=p.log.find(e=>e.code==='CAMP'&&e.time===43890)
 if(!camp||!p.log.some(e=>e.detail==='Реєстрація на Маяку'))return
 const missing=sampleDocuments().filter(row=>!p.log.some(e=>e.sample&&e.k==='doc'&&e.time===row.time))
 if(!missing.length)return
 p.log.push(...missing.map(e=>({...e,k:'doc',team:camp.team,id:uid(),via:'Демо',sample:true})))
 p.log.sort((a,b)=>b.time-a.time)
}
function historyRow(e,body=moment(e),style='moment'){
 if(['cash','doc'].includes(e.k))return b('event:'+e.id,body,style)
 return '<div class="'+style+(style==='moment'?' fact':'')+'">'+body+'</div>'
}
function moment(e,count=1,first=e){
 const detail=e.detail||'',grouped=count>1
 let heading=e.t,body=detail,art='',kind=type[e.k]
 if(e.k==='team'&&e.t===teamName(e.team)){
  const [route,reason,by]=detail.split(' · ')
  const [from,to]=route.split(' → ')
  if(to){
   heading=from===to?'Фракція без змін':reason==='Виключення'?'Вас виключено з фракції':reason==='Вихід'?'Ви залишили фракцію':reason==='Запрошення'?'Ви прийняли запрошення':'Ви змінили фракцію'
   body=from===to?to:by?route+' · '+by:route
   kind=reason==='Демо'?'Фракція · демо':'Фракція'
  }else{
   heading=detail.startsWith('Реєстрація')?'Ви почали гру у фракції «'+e.t+'»':'Ваша фракція · '+e.t
  }
  art=picture(0,e.team)
 }else if(e.k==='cash'){
  heading=(e.amount>=0?'Зараховано ':'Списано ')+money(Math.abs(e.amount))
  body=[e.t,detail].filter(Boolean).join(' · ')
 }else if(e.k==='hp'&&e.before!=null){
  heading='Аномалія · '+(first.before??e.before)+'% → '+e.after+'%'
  body=grouped?'Ударів: '+count+' · '+clock(first.time)+' – '+clock(e.time):detail
 }else if(e.k==='doc'){
  heading=(e.sample?'':e.original===false?'Отримано копію: ':e.via?.startsWith('Придбано')?'Придбано: ':'Знайдено: ')+e.t
  if(e.img)art='<img src="./chronicle-'+e.img+'.jpeg" alt="">'
  if(e.clip)kind='Аудіозапис'
 }else if(e.k==='goal')heading='Завдання · '+e.t
 else if(e.k==='award')heading='Здобуто «'+e.t+'»'
 else if(e.k==='kit'&&e.t==='Комбінезон'){heading='Комбінезон · '+detail;body=''}
 const badge=e.k==='team'?symTeam(e.team):sym(signs[e.k])
 return '<span class="stamp">'+badge+'</span><span class="momentBody '+(art?'pictured':'')+'">'+art+
 tag(clock(e.time)+' · '+esc(kind))+'<strong>'+esc(heading)+'</strong>'+
 (body?'<span class="outcome">'+esc(body)+'</span>':'')+
 (grouped?'<small>Записів · '+count+'</small>':'')+'</span>'
}
function chronology(events=p.log.filter(visibleEvent)){
 const groups=[]
 const payments=new Set(events.filter(e=>e.k==='cash'&&e.batch).map(e=>e.batch))
 for(const [i,e] of events.entries()){
  const next=events[i+1]
  if(e.k==='scan'&&e.batch&&payments.has(e.batch))continue
  if(e.k==='scan'&&e.t==='Зміна фракції'&&next?.k==='team'&&next.time===e.time&&next.team===e.team)continue
  const g=groups.at(-1),prev=g?.at(-1)
  if((e.batch&&e.batch===prev?.batch)||(e.k==='hp'&&prev?.k==='hp'&&prev.t===e.t&&prev.team===e.team&&prev.time>=e.time&&prev.time-e.time<=180&&(prev.before==null?e.after==null:prev.before===e.after)))g.push(e)
  else groups.push([e])
 }
 if(!groups.length)return tag('Ще немає записів')
 return '<div class="timeline">'+list(groups,g=>{
  const head=g.find(e=>e.k==='cash')||g[0]
  if(g.length===1)return historyRow(head)
  return '<details><summary class="moment">'+moment(head,g.length,g.at(-1))+'</summary>'+list(g,e=>historyRow(e))+'</details>'
 })+'</div>'
}
function receiptView(e){
 const incoming=e.amount>0,exchange=e.t.startsWith('Обмін · ')
 const ref=e.receipt?.id||e.invoiceId
 const badge=exchange?'swap':e.detail.includes('Торговець')?'trade':e.detail==='Майстер гри'?'badge':'wallet'
 return '<div class="voucher '+(incoming?'credit':'debit')+'">'+
 tag(clock(e.time)+' · '+teamName(e.team)+' / '+type[e.k])+title(e.t)+
 '<h1>'+signed(e.amount)+'</h1><p>'+sym(badge)+'<span>'+esc(e.detail)+'</span></p>'+
 (e.balance!=null?tag((exchange?'Залишок на КПК':'Залишок')+' · '+money(e.balance)):'')+
 tag((ref?'Рахунок':'Запис')+' № '+esc(ref||e.id))+'</div>'
}
function details(e,old=false,showTitle=true){
 if(e.k==='cash'&&e.amount!=null)return receiptView(e)
 return tag(clock(e.time)+' · '+teamName(e.team)+' / '+type[e.k])+(showTitle?title(e.t):'')+(e.clip?player():'')+(e.img?'<img class="full" src="./chronicle-'+e.img+'.jpeg" alt="">':'')+
 (e.before!=null?'<strong class="change">'+sym('heart')+' '+e.before+'% → '+e.after+'%</strong>':'')+
 (e.amount!=null?'<h1>'+(e.amount>0?'+':'')+money(e.amount)+'</h1>':'')+'<p>'+esc(e.detail)+'</p>'+
 (e.via?tag(esc(e.via)):'')+
 (e.code&&!old&&!p.dead?b('share:'+e.code,'Передати через QR','primary'):'')
}
function vitals(){
 return '<div class="stats">'+list([['Здоров’я',p.last?.hp??p.hp],['Доза',p.last?.rad??p.rad]],([t,n])=>'<span>'+tag(t)+'<strong>'+n+'%<span class="zoneMark" aria-hidden="true">'+n+'%</span></strong><meter min="0" max="100" value="'+n+'"></meter></span>')+'</div>'
}
function widgetAudio(k,turned){
 if(k!=='docs'||!p.log.find(e=>e.k==='doc')?.clip)return ''
 return turned?'<div inert class="reserveFace" aria-hidden="true">'+player()+'</div>':player()
}
// Port of v4/home.js face and statBar. Commands and content use the v5 game state.
function statBar(label,n){
 return '<span class="reading"><span>'+label+'</span><b>'+n+'%</b><i style="--n:'+n+'%"></i></span>'
}
function tile(k,text,label,content,image,wide=false,large=false,rearLabel=label,rear=''){
 const flip=!large&&twoFaces(k),turned=flip&&back[k]
 const face=(title,body,hidden)=>{
  const html='<span class="faceTitle">'+title+'</span><span class="values">'+body+'</span>'
  return hidden?'<span class="openFace reserveFace" inert aria-hidden="true">'+html+'</span>':b('go:'+text,html,'openFace')
 }


 const flipIcon=icon('M3 11a9 9 0 0 1 15-6l3 3M21 3v5h-5M21 13a9 9 0 0 1-15 6l-3-3M3 21v-5h5')
 const turn=!flip?'':'<button class="faceTurn" data-do="flip:'+k+'" aria-label="Перевернути · '+esc(text)+'">'+flipIcon+'</button>'
 const size=large?'large wide':wide?'wide':'sz1'
 return '<div data-tile="'+k+'" class="slot tile '+size+(k==='hp'?' status':'')+(turned?' reverse':'')+'">'+
  '<div class="homeFace">'+(turned?'':image)+face(label,content,turned)+(flip?face(rearLabel,rear,!turned):'')+turn+
  widgetAudio(k,turned)+'</div></div>'
}
function armor(n){
 const fill=['#424a4b','#96744b','#617568','#698999','#7b7976'][n]
 const side='<path d="M87 54L48 68 28 112 18 176 40 185 56 148 69 114 63 182 79 194H109V73Z" fill="'+fill+'"/>'+
 '<path d="M49 69l20 16-8 27-28-10zM28 125l23 10-9 23-21-6zM63 167l47 4v18l-47-5z" fill="#293136"/>'+
 '<path d="M57 72l9-3 13 55-8 18zM70 143h15v28H70zM89 143h15v28H89z" fill="#4a5046"/>'+
 '<path d="M74 63l13-8 15 26-6 8-14-7zM20 173l21 8-4 12-21-9z" fill="#272f31"/>'+
 (n>=2?'<path d="M77 86h33v51H82l-9-16z" fill="#353f42"/><path d="M81 100h30m-30 8h30m-30 8h30m-29 8h29" stroke="#7c8980" stroke-width="3"/>':'')+
 (n>=3?'<path d="M46 66l22 14-7 24-29-9z" fill="#9caba7"/><path d="M38 87l24 8" stroke="#e8b75e" stroke-width="5"/>':'')+
 (n===4?'<path d="M72 62L40 73 19 141 11 178M15 146l27 9" stroke="#bec9cb" stroke-width="8" fill="none"/><circle cx="24" cy="129" r="8" fill="#b79555"/>':'')
 return '<svg class="armor" data-suit="'+n+'" viewBox="0 0 220 208" role="img" aria-label="'+'Комбінезон'+'"><g stroke="#101719" stroke-width="2" stroke-linejoin="round">'+side+'<g transform="translate(220 0) scale(-1 1)">'+side+'</g>'+
 '<path d="M87 55l23 32 23-32-8-23H95z" fill="#242e2d"/><path d="M110 84v106" stroke="#b3a998" stroke-dasharray="3 3"/>'+
 '<path d="M90 28Q90 6 110 6T130 28L126 51 110 63 94 51Z" fill="none" stroke="#a2b6ac" stroke-dasharray="4 3"/>'+'</g></svg>'
}
// Preferences are device-local and independent of the player's game ledger.
const layoutKey=flow?'mars.scene.layouts':'mars.v5.layouts.1'
let layouts={},draft,dragWidget
if(!flow)try{layouts=JSON.parse(localStorage.getItem(layoutKey))||{}}catch{}
const widgetDefaults=['goal','money','docs']
if(!layouts[p.team]&&!['map,money,goal','map,docs,goal','dose,docs,goal','money,gear,goal',widgetDefaults.join(',')].includes(p.widgets.join(','))){
 layouts[p.team]={order:p.widgets.slice(),sizes:{},sides:{}}
 if(!flow)try{localStorage.setItem(layoutKey,JSON.stringify(layouts))}catch{}
}
const roleWidget=()=>role===1?'leader':role===3?'master':null
const baseLayout=()=>({order:role===2?['trade','money','docs']:roleWidget()?[roleWidget(),...widgetDefaults]:widgetDefaults.slice(),sizes:{},sides:{}})
function preset(){
 const config=baseLayout()
 if(tactical){
  config.order.splice(config.order.indexOf('money'),0,'time')
  config.sizes.time=2
 }
 return withFieldMap(config)
}
function withFieldMap(config){
 if(!tactical||config.fieldMap)return config
 return {...config,fieldMap:true,order:config.order.includes('map')?config.order:['map',...config.order]}
}
let tactical=false
try{tactical=localStorage.getItem('mars.v5.tactical')==='on'}catch{}
const tacticalSwitch=()=>'<button class="row skinSwitch" data-do="tactical" aria-pressed="'+tactical+'">Тактичний режим<span aria-hidden="true"></span></button>'
const layoutId=()=>(role===2?'vendor-':roleWidget()?roleWidget()+'-':'')+(tactical?'field-':'')+p.team
const availableWidget=k=>['leader','master'].includes(k)?k===roleWidget():k!=='goal'||role!==2
const layout=()=>{
 const personal=layouts[(tactical?'field-':'')+p.team]
 const config=layouts[layoutId()]||(roleWidget()&&personal?{...personal,order:[roleWidget(),...personal.order]}:preset())
 return withFieldMap({...config,order:config.order.filter(availableWidget)})
}
const exposure=e=>e.k==='hp'&&(e.hazard&&e.detail.startsWith('Доза')||e.detail.startsWith('Доза +'))
function visibleEvent(e,index){
 if(!p.offline||e.k!=='hp')return true
 return p.offlineLog==null?e.time<p.offline:index>=p.log.length-p.offlineLog
}
const exposureHistory=()=>p.log.filter(visibleEvent).filter(exposure)
const impacts=()=>p.log.filter(visibleEvent).filter(personalImpact)
function recentEvents(size){
 if(tactical){
  const events=p.log.filter(visibleEvent).slice(0,size)
  return '<span class="fieldEvents">'+(list(events,e=>{
   const change=e.before!=null&&e.after!=null?e.after-e.before:null
   const dose=e.k==='hp'&&(e.hazard?e.t.match(/ · (\+\d+%)$/):e.detail?.match(/^Доза (\+\d+%)/))?.[1]
   const amount=change!=null?(change>0?'+':'')+change+'%':e.amount!=null?signed(e.amount):dose||''
   const name=e.k==='team'?teamName(e.team):change!=null||dose?e.t.split(' · ')[0]:e.t
   return '<span><time>'+clock(e.time).slice(0,5)+'</time><span>'+esc(name)+'</span><b>'+esc(amount)+'</b></span>'
  })||'Поки немає записів')+'</span>'
 }
 const entries=p.log.filter(visibleEvent).slice(0,size).map(e=>({
  ...e,t:e.before!=null?e.t.split(' · ')[0]+' · '+e.before+' → '+e.after+'%':e.k==='team'?teamName(e.team):e.t
 }))
 return miniHistory(entries,size)
}
const twoFaces=(k,size=1)=>{
 switch(k){
 case 'hp':return !!p.offline||p.log.some(personalImpact)
 case 'money':return p.log.some(e=>e.k==='cash')
 case 'docs':return (!tactical||size>1)&&journalPreviews().length>1
 case 'dose':return exposureHistory().length>0
 case 'profile':case 'award':return !tactical
 default:return false
 }
}
function latestImpacts(){
 const rows=impacts().slice(0,p.offline?1:2)
 const stale=p.offline?tag('Останні дані · '+clock(p.offline)):''
 return '<span class="recentEffects">'+stale+list(rows,e=>{
  const change=e.before!=null?e.before+'% → '+e.after+'%':e.detail.split(' · ')[0]
  return '<span><time>'+clock(e.time).slice(0,5)+'</time><span>'+esc(e.t)+'</span><b>'+esc(change)+'</b></span>'
 })+'</span>'
}
function exposureLog(size){
 return miniHistory(exposureHistory().map(e=>({...e,t:e.hazard?e.t:e.detail.split(' · ')[0]})),size)
}
function radiationRate(){
 return p.offline?'Немає зв’язку':p.active&&!protectedZone()?'+50% / хв':p.zone==='Радіація'?'+5% / 3 хв':'Без приросту'
}
function selectLayout(){
 document.body.classList.toggle('tactical',tactical)
 const config=layout()
 p.widgets=(layouts[p.team]?.order||widgetDefaults).slice()
 document.body.classList.toggle('instruments',tactical)
 back={...config.sides}
}
selectLayout()
const signed=n=>(n>0?'+':'')+money(n)
function miniHistory(events,limit){
 return '<span class="miniHistory">'+(list(events.slice(0,limit),e=>'<span><span>'+esc(e.t)+'</span><b>'+(e.amount!=null?signed(e.amount):clock(e.time).slice(0,5))+'</b></span>')||'Поки немає записів')+'</span>'
}
function journalPreviews(){
 const seen=new Set()
 return p.log.filter(e=>{
  if(e.k!=='doc'||e.code&&seen.has(e.code))return false
  if(e.code)seen.add(e.code)
  return true
 })
}
function discoveryPreview(e){
 if(!e)return tag('Немає знахідок')
 const caption=e.img?'Фото':e.clip?'Аудіо':e.detail
 return '<strong>'+esc(e.t)+'</strong><span class="docCaption">'+(e.unread?'<em>Нове</em> · ':'')+esc(caption)+'</span>'
}
function pointChart(point){return '<span class="chart"><span style="background-image:url('+terrainTexture()+');transform:translate(-'+(point?.[1]??50)+'%,-'+(point?.[2]??50)+'%)"></span>'+(point?'<i></i>':'')+'</span>'}
const sensorLabel=()=>p.offline?'Датчик · офлайн':p.sensor||demoScanner()?'Датчик · '+battery()+'%':'Без датчика'
function readout(k,size){
 if(k==='docs'&&size===1){
  const label='<span class="instrumentLabel">'+icon('M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h8')+widgets.docs+'</span>'
  return '<div data-tile="docs" class="tile readout journalShortcut">'+b('go:'+widgets.docs,label,'dial')+'</div>'
 }
 const full=size===3,flip=twoFaces(k,size)&&!full,reverse=flip&&back[k]
 const when=e=>clock(e.time).slice(0,5)
 const values=(value,caption)=>'<strong>'+esc(value)+'</strong>'+tag(esc(caption))
 const history=(rows,empty,limit=2)=>rows.length?miniHistory(rows,limit):tag(empty)
 const hp=p.last?.hp??p.hp,rad=p.last?.rad??p.rad
 const docs=journalPreviews()
 let label=widgets[k],other,front,rear,iconName
 switch(k){
 case 'hp':{
  label='Персонаж';iconName='person';other='Останні впливи'
  const readings=[['Здоров’я',hp,'heart'],['Доза',rad,'dose'],['Захист',p.suit,'suit']]
  front='<span class="gauges">'+list(readings,([name,v,icon])=>'<span>'+tag(sym(icon)+name)+'<strong>'+v+'<em>%</em></strong><i style="--reading:'+v+'%"></i></span>')+'</span>'+
   '<small class="fieldSensor">'+sensorLabel()+'</small>'+(!p.offline&&p.suit?'<small class="equippedLabel">Комбінезон</small>':tag(p.offline?'Останні дані · '+clock(p.offline):'Без костюма'))
  rear=latestImpacts()
  break
 }
 case 'map':{
  const point=points[marked]||points.find(x=>x[0]===factions[p.team][1])
  iconName='layers'
  front=pointChart(point)+
   values(point?.[0]||'Сектор 07',(marked>=0?'Мітка':'База')+' · без GPS')
  break
 }
 case 'money':
  iconName='wallet';other='Операції'
  front=values(money(p.cash),'На рахунку')
  rear=history(p.log.filter(e=>e.k==='cash').map(e=>({...e,t:when(e)+' · '+e.t})),'Операцій ще немає',size)
  break
 case 'gear':{
  iconName='pack'
  const items=p.items.map(i=>goods[i]||i),real=p.physical||[]
  front='<span class="stock">'+line(tag('Віртуальні'),'<b>'+items.length+'</b>')+line(tag('Фізичні'),'<b>'+real.length+'</b>')+'</span>'+
   (items.length||real.length?tag(esc([...new Set([...items,...real])].slice(0,full?6:2).join(' · '))):'')
  break
 }
 case 'dose':{
  iconName='dose';other='Доза'
  const active=p.zone==='Радіація'
  front=p.offline?values('Немає даних','Датчик поза зв’язком'):p.active&&!protectedZone()?values('+50% / хв','Викид')+(active?tag('Радіація +5% / 3 хв'):''):values(active?'+5% / 3 хв':'Без приросту',active?'Радіація':'Фон ділянки')
  rear=exposureLog(size)
  break
 }
 case 'docs':
  iconName=3;other='Раніше'
  front=discoveryPreview(docs[0])
  rear=history(docs.slice(1),'Немає попередніх',size)
  break
 case 'time':
  label='Останні події';iconName='time';front=recentEvents(full?5:2);break
 case 'goal':{
  const n=step()
  label=n===3?'Завдання виконано':'Завдання · Крок '+(n+1);iconName='quest'
  const instruction=['Відскануйте QR біля рації.','Відскануйте QR на оригіналі протоколу.','Передайте протокол № 17 керівнику фракції.'][n]
  front='<strong>'+esc(goal())+'</strong>'+(instruction?'<small class="fieldHint">'+instruction+'</small>':'')+'<span class="ticks" aria-hidden="true">'+'<i></i>'.repeat(n)+(n===3?'':'<i class="current"></i>')+'</span>'
  break
 }
 default:return ''
 }
 const dest=k==='hp'||k==='dose'?'Персонаж':widgets[k]
 const header=t=>'<span class="instrumentLabel">'+sym(iconName)+esc(t)+'</span>'
 const body=header(reverse?other:label)+(reverse?rear:front)+(full&&rear&&twoFaces(k,size)?header(other)+rear:'')
 const reserve=flip?'<span class="dial reserveFace" inert aria-hidden="true">'+header(reverse?label:other)+(reverse?front:rear)+'</span>':''
 return '<div data-tile="'+k+'" class="tile readout '+(size>1||k==='goal'?'wide ':'')+(k==='hp'?'status ':'')+(k==='goal'?'assignment ':'')+(full?'extended ':'')+(reverse?'turned':'')+'">'+
 b('go:'+dest,body,'dial')+reserve+(flip?b('flip:'+k,'<span aria-label="'+esc(reverse?label:other)+'">'+sym('swap')+'</span>','turn'):'')+widgetAudio(k,reverse)+'</div>'
}
function widget(k,config=layout()){
 if(k==='master')return role===3?masterWidget():''
 if(k==='leader')return role===1?commandWidget():''
 if(k==='trade')return merchant()?tradeWidget():''
 if(tactical&&k==='map')return atlas(true)
 if(tactical)return readout(k,config.sizes[k]||1)
 if(k==='goal')return '<div class="wide assignment" data-tile="goal">'+missionCard(true)+'</div>'
 const size=config.sizes[k]||1,wide=size>1
 const dose=p.last?.rad??p.rad
 const award=p.log.find(e=>e.k==='award')
 const recent=kind=>p.log.filter(e=>e.k===kind)
 const info=(main,sub)=>'<strong>'+esc(main)+'</strong>'+tag(esc(sub))
 const to=widgets[k]
 let front,reverse,art='',other=to
 switch(k){
 case 'map':
  front=marked>=0?info(points[marked][0],'Позначка · без GPS'):info(factions[p.team][1],'База · без GPS')
  art=pointChart(points[marked]||points.find(x=>x[0]===factions[p.team][1]));break
 case 'money':
  front=info(money(p.cash),'На рахунку')
  reverse=miniHistory(recent('cash'),1);other='Операції';break
 case 'gear':
  front=info(p.items.length+(p.physical||[]).length+' шт.',[...new Set([...p.items.map(i=>goods[i]),...p.physical||[]])].slice(0,wide?4:2).join(' · ')||'Поки порожньо');break
 case 'dose':
  art='<span class="widgetMark">'+sym('dose')+'</span>'
  front=info(dose+'%',p.offline?'Останні дані':radiationRate())+'<meter value="'+dose+'" max="100"></meter>'
  reverse=exposureLog(size);other='Доза';break
 case 'docs':
  const [latest,...earlier]=journalPreviews()
  front=discoveryPreview(latest)
  reverse=miniHistory(earlier,size);other='Раніше'
  if(latest?.img)art='<img class="docPhoto" src="./chronicle-'+Number(latest.img)+'.jpeg" alt="">'
  break
 case 'time':
  front=recentEvents(size);break
 case 'award':
  art='<span class="medal"><span>'+sym('badge')+'</span></span>'
  front=info('Дослідник',award?'Здобуто':discoveryCount()+' / 3');reverse=award?info(clock(award.time),award.detail):info(money(p.bonus),'Бонус за три знахідки');other='Винагорода';break
 case 'profile':
  front=info(p.name,'ID · '+p.id);art=avatar();reverse=info(p.team==='free'?'Будь-яка база':factions[p.team][1],'Після загибелі');other='Відродження';break
 default:return ''
 }
 if(size===3&&twoFaces(k)){
  front+=reverse
  reverse=front
 }
 const label=k==='gear'&&!wide?'Речі':to
 return tile(k,k==='dose'?'Персонаж':to,esc(label),front,art,wide,size===3,esc(other),reverse)
}
function editor(where=0,preview=false){
 const {order,sizes,sides}=draft
 const flip=(k,label)=>b('side:'+k,label+' · '+(sides[k]?'Зворот':'Лицьовий'),'link')
 const cards=list(order,(k,i)=>'<div class="arrangeItem" data-order="'+k+'"><div class="line">'+
 '<button class="grip" aria-label="Перетягнути '+widgets[k]+'">≡</button><strong>'+widgets[k]+'</strong>'+
 '<button data-do="up:'+k+'" aria-label="Перемістити вище · '+widgets[k]+'">↑</button><button data-do="down:'+k+'" aria-label="Перемістити нижче · '+widgets[k]+'">↓</button><button class="link" data-do="toggle:'+k+'" aria-label="Прибрати · '+widgets[k]+'">×</button>'+'</div>'+
 ((tactical&&k==='map')||['goal','trade','leader','master'].includes(k)?'':line(b('size:'+k,['1×1','2×1','2×2'][(sizes[k]||1)-1]),!twoFaces(k,sizes[k])?'':sizes[k]===3?tag('Обидва боки'):flip(k,'Старт')) )+'</div>')
 const gallery=list(Object.keys(widgets).filter(k=>availableWidget(k)&&(k!=='trade'||merchant())&&!order.includes(k)&&(!tactical||!['award','profile'].includes(k))),k=>b('toggle:'+k,sym(({master:'settings',leader:'base',trade:'trade',map:'layers',money:'wallet',gear:'pack',dose:'dose',goal:'quest',profile:'person',time:'time',docs:3,award:'badge'})[k])+'<span>'+widgets[k]+'</span>+','galleryChoice'))
 const state=back
 back=sides
 const mock=preview?'<div inert class="workbench">'+dashboard(draft)+'</div>':''
 back=state
 inputSheet('<div class="layoutEdit">'+line(title('Віджети'),tag(teamName(p.team)))+
 line(b('previewLayout',preview?'До редагування':'Переглянути','link'),b('saveLayout','Зберегти','primary'))+
 (preview?mock:(twoFaces('hp')?flip('hp','Персонаж'):'')+cards+(gallery?title('Додати')+gallery:'')+b('defaultLayout','Як у фракції','row'))+'</div>',true)
 const cancel=modal.querySelector('.close')
 cancel.textContent='Скасувати';cancel.setAttribute('aria-label','Скасувати')
 $('.sheetBody').scrollTop=where
}
function adjustLayout(a,k){
 const top=$('.sheetBody').scrollTop
 const {order,sizes,sides}=draft,i=order.indexOf(k)
 if(a==='saveLayout'){
  const update={...layouts,[layoutId()]:draft}
  if(!flow)try{localStorage.setItem(layoutKey,JSON.stringify(update))}catch{return toast('Не вдалося зберегти макет')}
  layouts=update;close();selectLayout();draw();return
 }
 if(a==='previewLayout')return editor(0,!$('.layoutEdit .tiles'))
 if(a==='defaultLayout')draft=preset()
 if(a==='toggle'){if(i<0)order.push(k);else order.splice(i,1)}
 if(a==='side')sides[k]=!sides[k]
 if(a==='size'){sizes[k]=(sizes[k]||1)%3+1;if(sizes[k]===3)sides[k]=false}
 if(a==='up'||a==='down'){order.splice(i,1);order.splice(Math.max(0,i+(a==='up'?-1:1)),0,k)}
 editor(top)
}
modal.addEventListener('pointerdown',e=>{
 const grip=e.target.closest('.grip')
 if(!grip)return
 modal.setPointerCapture(e.pointerId)
 dragWidget=grip.closest('[data-order]')
 dragWidget.classList.add('held')
})
modal.addEventListener('pointermove',e=>{
 if(!dragWidget)return
 const box=$('.sheetBody'),r=box.getBoundingClientRect()
 if(e.clientY<r.top+55)box.scrollTop-=12
 if(e.clientY>r.bottom-55)box.scrollTop+=12
 const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-order]')
 if(over&&over!==dragWidget)over[over.getBoundingClientRect().top>dragWidget.getBoundingClientRect().top?'after':'before'](dragWidget)
})
function dropWidget(e){
 if(!dragWidget)return
 dragWidget=null
 if(e.type==='pointerup')draft.order=[...modal.querySelectorAll('[data-order]')].map(el=>el.dataset.order)
 editor($('.sheetBody').scrollTop)
}
modal.addEventListener('pointerup',dropWidget)
modal.addEventListener('pointercancel',dropWidget)

function statusCard(){
 if(tactical)return readout('hp',2)
 const readings='<span class="readings">'+statBar('Здоров’я',p.last?.hp??p.hp)+statBar('Доза',p.last?.rad??p.rad)+'</span>'
 const summary=latestImpacts()
 const suit=p.suit?'Комбінезон · '+p.suit+'%':'Без костюма'
 return tile('hp','Персонаж',icon(symbols.heart)+' Персонаж',readings+esc(suit),p.suit?'<i class="uniform"></i>':'',true,false,icon(symbols.heart)+' Останні впливи',summary)
}
function homeAlert(){
 const entries=pendingNotices(),count=entries.length
 const stack=count?'<div class="noticeDeck depth'+Math.min(3,count)+'" data-swipe="'+entries[0].id+'">'+
 b('notices',noticeText(entries[0])+'<i>›</i>','noticeLine')+'</div>':''
 return alertsView() + stack
}
function dashboard(config,alerts=''){
 const leading=tactical&&config.order[0]==='map'
 const rest=leading?config.order.slice(1):config.order
 return (leading?atlas(true):'')+alerts+statusCard()+'<div class="tiles">'+list(rest,k=>widget(k,config))+'</div>'
}
function home(){
 const status=dashboard(layout(),homeAlert())
 return '<div class="'+(tactical?'fieldHome':'workbench')+'">'+line(b('go:Профіль',symTeam()+teamName(p.team)+' · '+esc(p.name),'link name'),b('edit',sym('settings')+' Змінити','link'))+
 status+'</div>'
}
const symTeam=(t=p.team)=>icon(factions[t][9])
const points=[['Адмінка',16,24,1],['Цитадель',74,19,1],['Околиці',17,78,1],['Маяк',79,81,1],['Міст',69,33,4],['Торговець',68,64,3],['Бункер',49,46,2],['Антена',43,31,4],['Стежка',14,49,4],['Схованка',31,60,4]]
const layers=['Усі','Бази','Укриття','Торгівля','Орієнтири']
let layer=0,marked=-1
function choiceRow(action,glyph,label,on,sub=''){
 return '<button class="sheetOption" data-do="'+action+'" aria-pressed="'+on+'">'+glyph+'<span>'+esc(label)+(sub?tag(esc(sub)):'')+'</span>'+(on?icon('M4 12l5 5L20 6'):'')+'</button>'
}
// Preserve the requested center if the larger viewport clamps the scroll range.
let fieldCenter=[.5,.5]
const mapMoved=v=>v.scrollLeft!==v.initialLeft||v.scrollTop!==v.initialTop
function restoreFieldCenter(view){
 view.scrollTo(fieldCenter[0]*view.scrollWidth-view.clientWidth/2,fieldCenter[1]*view.scrollHeight-view.clientHeight/2)
 view.initialLeft=view.scrollLeft
 view.initialTop=view.scrollTop
 view.mapWidth=view.clientWidth
 view.mapHeight=view.clientHeight
}
function rememberFieldCenter(view){
 if(view.clientWidth!==view.mapWidth||view.clientHeight!==view.mapHeight||!mapMoved(view))return
 fieldCenter=[(view.scrollLeft+view.clientWidth/2)/view.scrollWidth,(view.scrollTop+view.clientHeight/2)/view.scrollHeight]
 view.initialLeft=view.scrollLeft
 view.initialTop=view.scrollTop
}
const mapResize=new ResizeObserver(entries=>{
 for(const {target} of entries){
  if(target.isConnected&&(target.clientWidth!==target.mapWidth||target.clientHeight!==target.mapHeight))restoreFieldCenter(target)
 }
})
function mapSymbol(n,t){
 if(tactical&&n==='Антена')return icon('M8 22l4-15 4 15M9 17h6M6 3q-5 5 0 10M18 3q5 5 0 10M9 5q-3 3 0 6M15 5q3 3 0 6')
 if(tactical&&n==='Міст')return icon('M2 11h20M5 6v12M19 6v12M5 7q7 7 14 0M2 15h20')
 return sym(['','base','shelter','trade','quest'][t],({'Міст':'bridge','Антена':'antenna','Стежка':'trail','Схованка':'cache'})[n])
}
function atlas(embedded=false){
 const control=tactical&&embedded?'<button class="mapSwitch" data-do="go:Мапа" aria-label="Розгорнути мапу">'+icon('M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7')+'</button>':''
 return '<div '+(embedded?'class="atlas embedded wide" data-tile="map"':'class="atlas"')+'>'+control+'<div class="viewport"><div class="land" style="--scale:'+zoom+';background-image:url('+terrainTexture()+');width:'+zoom*100+'%;height:'+zoom*100+'%">'+
 list(points,([n,x,y,t],i)=>layer&&layer!==t?'':'<div style="left:'+x+'%;top:'+y+'%">'+b('point:'+i,mapSymbol(n,t)+'<span>'+n+'</span>',[marked===i?'marked':'',tactical&&x<20?'westLabel':''].join(' ').trim())+'</div>')+
 '</div></div><small class="legend">07　/　'+layers[layer]+(tactical?'':' · без GPS')+'</small>'+(tactical?'<small class="locationState" role="status">Без GPS</small>':'')+'<button class="layers" aria-label="Шари мапи" data-do="layers">'+sym('layers')+'</button><div class="zoom"><button data-do="zoom" aria-label="Збільшити">+</button><button data-do="minus" aria-label="Зменшити">−</button></div></div>'
}
function scaleMap(value,x,y){
 const v=screen.querySelector('.viewport'),land=v?.querySelector('.land')
 if(!v)return
 const r=v.getBoundingClientRect()
 const cx=x==null?v.clientWidth/2:(x-r.left)*v.clientWidth/r.width
 const cy=y==null?v.clientHeight/2:(y-r.top)*v.clientHeight/r.height
 const u=(v.scrollLeft+cx)/land.offsetWidth,w=(v.scrollTop+cy)/land.offsetHeight
 zoom=Math.max(1,Math.min(3,value))
 land.style.setProperty('--scale',zoom);land.style.width=land.style.height=zoom*100+'%'
 v.scrollTo(u*land.offsetWidth-cx,w*land.offsetHeight-cy)
 if(tactical){v.initialLeft=null;rememberFieldCenter(v)}
}
let pinch
const gap=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)
screen.addEventListener('touchstart',e=>{
 pinch=e.target.closest('.viewport')&&e.touches.length===2?zoom/gap(e.touches):0
})
screen.addEventListener('touchmove',e=>{
 if(!pinch||e.touches.length!==2)return
 e.preventDefault()
 const [a,b]=e.touches
 scaleMap(pinch*gap(e.touches),(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2)
},{passive:false})
screen.addEventListener('wheel',e=>{
 if(!e.target.closest('.viewport'))return
 e.preventDefault();scaleMap(zoom-Math.sign(e.deltaY)*.2,e.clientX,e.clientY)
},{passive:false})
function dossier(){
 const id=b('profile',avatar()+'<span class="callsign">'+tag(teamName(p.team))+'<strong>'+esc(p.name)+'</strong><span>'+(p.photo?'Змінити фото':'Додати фото')+' ›</span></span>'+vitals(),'identityCard')
 const sensor=p.offline?'Немає зв’язку · '+clock(p.offline):(p.sensor?'Датчик · '+battery()+'%':demoScanner()?'Демо · '+battery()+'%':'Датчик не прив’язано')
 const kit=b('go:Спорядження',armor(p.suit/10)+'<span>'+tag(p.suit?'Комбінезон':'Без костюма')+'<strong>Захист '+p.suit+'% ›</strong></span>','kitLink')
 const device=p.offline?b('situation',sensor+' ›','link'):'<span class="charge">'+'<svg viewBox="0 0 26 16" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="2" width="21" height="12" rx="2"/><path d="M25 6v4M4 5h14v6H4z" fill="currentColor"/></svg>'+sensor+'</span>'
 const rows=list(impacts(),e=>{
  const delta=e.before==null?'':' · '+e.before+'% → '+e.after+'%'
  return historyRow(e,sym(signs[e.k])+'<span>'+tag(clock(e.time))+'<strong>'+esc(e.t+delta)+'</strong>'+esc(e.detail)+'</span>','impact')
 })
 const summary=!tactical?b('profile',avatar()+'<span class="callsign">'+tag(teamName(p.team))+'<strong>'+esc(p.name)+'</strong><span>Редагувати профіль ›</span></span>','sceneProfile identityCard')+
 '<div class="workbench"><div class="readings">'+statBar('Здоров’я',p.last?.hp??p.hp)+statBar('Доза',p.last?.rad??p.rad)+'</div></div>':id
 return summary+'<div class="loadout">'+kit+device+'</div>'+title('Впливи')+'<div class="effects">'+(rows||tag('Ще немає записів'))+'</div>'
}
function missionCard(home=false){
 const n=step(),done=n===3
 const strip='<span class="progress steps" aria-hidden="true">'+'<i></i>'.repeat(n)+(done?'':'<i class="current"></i>')+'</span>'
 const meta=tag((home?'Завдання · ':'')+teamName(p.team)+' · '+(done?'Виконано':'Крок '+(n+1)))
 const art=picture([3,1,2,0][n]??0)
 return home?b('go:Завдання фракції','<span class="faceTitle">'+icon(symbols.quest)+' Завдання · '+(done?'Виконано':'Крок '+(n+1))+'</span><strong>'+esc(goal())+'</strong>'+strip,'fieldOrder phase'+n):
 '<div class="mission">'+art+meta+title(goal())+strip+'</div>'
}
function mission(){
 const n=step()
 const lead=missionCard()
 const actionRow=n===2?b('report',sym(2)+'QR звіту','link reportLink'):''
 const found=p.log.filter(e=>e.team===p.team&&e.k==='doc')
 const clues=i=>found.filter((e,j)=>clueStep[e.code]===i&&found.findIndex(x=>x.code===e.code)===j)
 const instruction=[factions[p.team][7]+' Відскануйте QR біля рації.','У лабораторії відскануйте QR на оригіналі протоколу.','Поверніться до штабу й передайте протокол № 17 керівнику фракції.'][n]
 const now=clues(n)
 const current=n===3?'':'<div class="questNode activeStep"><p>'+esc(instruction)+'</p>'+actionRow+
  (now.length?title('Знахідки цього кроку')+journal(now):tag('На цьому кроці ще немає знахідок.'))+'</div>'
 const path=Array.from({length:n},(_,i)=>{
  const code=['POST','LAB'][i]
  const proof=code&&(found.find(e=>e.code===code&&e.advanced)||found.find(e=>e.code===code&&
   (i===0||e.original)&&p.log.some(g=>g.k==='goal'&&g.team===p.team&&g.time===e.time&&g.t===goal(i+1))))
  const evidence=clues(i)
  const result=i===2?'<p>Керівник прийняв звіт.</p>':proof?journal([proof]):''
  const hints=evidence.length?'<details><summary>Підказки · '+evidence.length+'</summary>'+journal(evidence)+'</details>':''
  return '<li class="questNode complete">'+tag('Крок '+(i+1))+'<strong>'+esc(goal(i))+'</strong>'+result+hints+'</li>'
 }).join('')
 return lead+'<div class="recent">'+current+(path?title('Виконані кроки')+'<ol class="questPath">'+path+'</ol>':'')+
  b('findings','Відкрити журнал ›','link')+'</div>'
}
function pageHTML(){
 switch(page){
 case 'Стан':return home()
 case 'Мапа':return atlas()
 case 'Сканер':return scanner()
 case 'Журнал':return journal(p.log.filter(e=>e.k==='doc'),true)
 case 'Модулі':return launcher()
 case 'Персонаж':return dossier()
 case 'Гаманець':return wallet()
 case 'Спорядження':return gear()
 case 'Завдання фракції':return mission()
 case 'Досягнення':return medal()
 case 'Хронологія':return (archive.length?b('archive','Архів персонажів · '+archive.length+'　›','row'):'')+chronology()
 case 'Профіль':return passport()
 case 'Налаштування':return tacticalSwitch() + '<button class="row skinSwitch" data-do="sound" aria-pressed="'+!!p.sound+'">Звуки клавіш<span aria-hidden="true"></span></button>'
 case 'Керування фракцією':return leader()
 case 'Торгівля':return desk()
 case 'Майстер гри':return organizer()
 }
}

screen.tabIndex=-1
function refocus(cmd){
 if(!cmd)return
 const target=[...document.querySelectorAll('#phone [data-do]')].find(el=>el.dataset.do===cmd&&!modal.contains(el))
 ;(target||screen).focus({preventScroll:true})
}
function draw(){
 const nav=dock()
 const previousTop=screen.scrollTop,previousPage=screen.dataset.page

 if(flow)document.body.classList.add('rehearsal')
 const focused=document.activeElement?.closest('#phone')&&document.activeElement.dataset.do
 queueMicrotask(syncHistory)
 if((page==='Керування фракцією'&&role!==1)||(page==='Майстер гри'&&role!==3)||(page==='Торгівля'&&role!==2&&p.team!=='bandit'))page='Модулі'
 document.body.dataset.skin=p.team
 $('#case').style.setProperty('--rail','url(/'+p.team+'-bezel.webp)')
 const tape=$('#case .callsignTape')
 tape.firstChild.textContent=p.team==='free'?p.name:''
 $('#case').style.backgroundImage='url(./'+p.team+'-rail.png)'
 const compact=page==='Стан'&&!p.dead
 const readback=compact?sensorLabel():sym('heart')+(p.last?.hp??p.hp)+'% '+sym('dose')+(p.last?.rad??p.rad)+'%'
 $('#phone').classList.toggle('moduleV4',!tactical)
 $('#phone').classList.toggle('walletOpen',page==='Гаманець'&&p.started&&!p.closed&&!p.dead&&!p.ended)
 $('#phone').classList.toggle('homeV4',!tactical&&p.started&&!p.closed&&!p.dead&&!p.ended)
 const identity=tactical&&compact?b('go:Профіль',esc(p.name),'fieldName')+'<span class="fieldPage">/　Стан</span><button data-do="edit" class="fieldEdit" aria-label="Змінити">'+sym('settings')+'</button>':''
 const fieldTitle=tactical&&p.started&&!p.closed&&!p.dead&&!p.ended&&['Мапа','Журнал'].includes(page)
 const route=fieldTitle?(page==='Мапа'||trail.length?'<button class="fieldBack" data-do="back" aria-label="Назад">'+icon('M20 12H4M11 5l-7 7 7 7')+page+'</button>':'<strong class="fieldBack">'+page+'</strong>'):''
 $('#bar').innerHTML=identity+route+b('go:Персонаж',readback,'link')+b('die','Мене вбили','die')+tag(clock(p.clock).slice(0,5))
 if(!p.started){role=3;page='Майстер гри'}
 const old=screen.querySelector('.viewport')
 const ox=old?.scrollLeft||0,oy=old?.scrollTop||0
 if(old?.closest('.fieldAtlas')){
  rememberFieldCenter(old)
  mapResize.unobserve(old)
 }
 stopPlayers(screen)
 screen.innerHTML=p.closed?endScreen():p.dead?deathView():p.ended?farewell():(page==='Стан'?'':fieldTitle||['Мапа','Сканер'].includes(page)?alertsView():alertsView()+line(!nav.includes(page)||page==='Журнал'&&trail.length?b('back','‹ Назад','link'):'',title(page)))+pageHTML()
 const view=screen.querySelector('.viewport')
 if(view&&tactical){
  view.parentElement.classList.add('fieldAtlas')
  restoreFieldCenter(view)
  view.addEventListener('scroll',()=>rememberFieldCenter(view))
  mapResize.observe(view)
 }else view?.scrollTo(ox,oy)
 gps.sync()
 connectPlayers(toast)
 $('nav').innerHTML=!p.started||p.closed||p.dead||p.ended?'':list(nav,(t,i)=>{
  const glyph=tactical?sym({'Стан':0,'Сканер':2,'Модулі':'layers'}[t]):icon(paths[i===3?4:i])
  return b('go:'+t,glyph+t,page===t?'active':'')
 })
 if(focused&&!modal.open)refocus(focused)
 if(previousPage===page&&previousTop&&!p.dead)screen.scrollTop=previousTop
 screen.dataset.page=page

 $('#bar').hidden=!!(!p.started||p.closed||p.ended||p.dead)
 const down=!!p.dead&&!p.closed
 const device=$('#phone')
 if(device.classList.contains('down')&&!down&&!p.closed&&!p.ended&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
  screen.animate([{opacity:.15},{opacity:1}],{duration:560})
 device.classList.toggle('down',down)
 $('#labTools').innerHTML='<a class="row" href="/guide/">Покроковий огляд ›</a>'+b('flows','Сценарії гри ›','row')+b('new','+ Ініціалізація','primary')+title('Вигляд фракції')+grid(list(teams,t=>b('team:'+t,symTeam(t)+teamName(t),p.team===t?'on':'')))+tacticalSwitch()+title('Доступ у демо')+list(roles,(n,i)=>b('role:'+i,n,role===i?'on row':'row'))+'<p>Проведіть по картці для звороту, по нижній панелі — для зміни екрана. Утримуйте віджет для налаштувань.</p>'+b('reset','Відновити приклад','row')
 $('#sim').innerHTML=tag('СЕКТОР 07　/　'+clock(p.clock))+title('Симулятор')+(down?b('jump',p.search?'Пропустити очікування':'+30 с','row'):'')+grid(list([['run',running?'Пауза':'Старт'],['tick','+1 хв'],['rad','Радіація +5'],['hit','Аномалія −10'],['safe','Чисто'],['storm','Викид'],['shelter','Укриття'],['heal','Лікування'],['reward','+500 ₴'],['bonus','Бонуси'],['samples','Скан QR'],['expelled','Виключення']],([k,n])=>b(k,n)))+envTools()+title('Перевірити')+grid(list(['Гаманець','Персонаж','Хронологія','Спорядження'],t=>b('go:'+t,t)))+(p.ended&&p.draft&&demoScanner()?b('demoActivate','Демо · активувати персонажа','row'):'')+'<p>Тестові дані. Платежі, повноваження й датчик змодельовані. Дані лишаються на пристрої.</p>'
 sceneControls()
 if(down)updateRevival()
 save()
}
const trail=[]
let origin,drag,oldScroll
const shade=$('#shade')
function block(on){
 for(const el of document.querySelectorAll('#bar,article,nav,aside,body>header'))el.inert=on
 shade.hidden=!on
}
function close(){
 cancelRetirement()
 cam++;stream?.getTracks().forEach(t=>t.stop());stream=null
 if(!modal.open)return
 dragWidget=null
 stopPlayers(modal)
 noticeMotion?.cancel();noticeMotion=noticeTouch=null
 modal.close();modal.innerHTML='';block(false)
 $('#phone').style.removeProperty('--entry-rail')
 modal.style.transform='';drag=null
 if(origin?.isConnected)origin.focus({preventScroll:true})
 screen.scrollTop=oldScroll
 queueMicrotask(syncHistory)
}
// One presentation policy for the PDA. Only immersive tasks occupy the entire glass.
function actionSheet(html){presentSheet('actions',html)}
function detailSheet(html,full=false){presentSheet('detail',html,full)}
function inputSheet(html,full=false){presentSheet('input',html,full)}
function entityPreview({name,id,team}){
 return '<div class="entityPreview">'+(teams.includes(team)?symTeam(team):sym('person'))+
 '<span><strong>'+esc(name)+'</strong>'+tag((teams.includes(team)?teamName(team)+' · ':'')+'ID '+esc(id))+'</span></div>'
}
function confirmSheet(heading,context,action,label,danger=false,art=''){
 presentSheet('confirm','<div class="reviewFlow'+(danger?' consequential':'')+'">'+art+title(heading)+context+b(action,label,'primary')+'</div>')
}
function presentSheet(kind,html,full=false){
 const manual=kind==='manual',overlay=kind==='notifications'
 full=full||manual||kind==='qr'||kind==='camera' 
 stopPlayers(screen)
 close()
 origin=document.activeElement;oldScroll=screen.scrollTop
 $('output').hidden=true
 if(manual)$('#phone').style.setProperty('--entry-rail',$('#case').offsetHeight+'px')
 modal.dataset.flow=kind
 modal.className=overlay?'notificationOverlay':manual?'fullpage codeEntry':full?'fullpage':''
 modal.innerHTML='<div class="sheetHead">'+(full||overlay?'':'<button class="handle" aria-label="Змінити висоту" data-do="expand"></button>')+b('close',full?'‹ Назад':'×','close')+'</div><div class="sheetBody">'+html+'</div>'
 const exit=modal.querySelector('.close')
 if(kind==='confirm')exit.textContent='Скасувати'
 exit.setAttribute('aria-label',kind==='confirm'?'Скасувати':'Закрити')
 modal.setAttribute('aria-label',manual?'Ввести код':modal.querySelector('h2,h1,.entityPreview strong')?.textContent||'КПК')
 modal.oninput=manual?null:()=>modal.querySelector('#msg')?.remove()
 if(manual){
  modal.querySelector('.sheetHead').insertAdjacentHTML('beforeend','<span id="msg" role="status"></span>')
  $('#manualCode').oninput=()=>{$('#msg').textContent=''}
 }
 for(const a of screen.querySelectorAll('audio'))a.pause()
 connectPlayers(toast);block(true);modal.show()
 if(!manual)modal.querySelector('.close').focus({preventScroll:true})
 queueMicrotask(syncHistory)
}
const glass=modal.parentElement
glass.addEventListener('touchstart',e=>{
 noticeTouch=null
 if(!modal.open||!modal.classList.contains('notificationOverlay')||e.touches.length!==1)return
 const body=e.target.closest('.sheetBody')
 if(body&&body.scrollTop+body.clientHeight<body.scrollHeight-1)return
 noticeTouch=e.touches[0]
},{passive:true})
glass.addEventListener('touchcancel',()=>noticeTouch=null)
glass.addEventListener('touchend',e=>{
 if(!noticeTouch)return
 const end=e.changedTouches[0],dy=noticeTouch.clientY-end.clientY,dx=Math.abs(end.clientX-noticeTouch.clientX)
 noticeTouch=null
 if(dy>52&&dy>dx*1.5){if(e.cancelable)e.preventDefault();action('close')}
},{passive:false})
shade.onclick=()=>action('close')
modal.onpointerdown=e=>{
 if(!e.target.closest('.handle'))return
 drag=e.clientY;e.target.setPointerCapture(e.pointerId)
}
modal.onpointermove=e=>{
 if(drag!=null)modal.style.transform='translateY('+Math.max(0,e.clientY-drag)+'px)'
}
modal.onpointercancel=()=>{drag=null;modal.style.transform=''}
modal.onpointerup=e=>{
 if(drag==null)return
 const dy=e.clientY-drag
 modal.onpointercancel()
 if(Math.abs(dy)<12)return
 e.target.addEventListener('click',ev=>ev.stopPropagation(),{once:true})
 if(dy>55)action('close')
 else if(dy<0)modal.classList.add('expanded')
}
function go(t){
 if(role===2&&t==='Завдання фракції')return
 if(t==='Журнал'){
  const latest=p.log.find(e=>e.k==='doc')
  if(latest?.unread){latest.unread=false;save()}
 }
 if(t!==page)trail.push({page,top:screen.scrollTop,focus:document.activeElement?.dataset.do});page=t;draw();screen.scrollTop=0}
function goBack(){
 const prev=trail.pop()
 page=prev?.page||'Стан';draw();screen.scrollTop=prev?.top||0;refocus(prev?.focus)
}
history.scrollRestoration='manual'
const inPanel=()=>document.body.matches('.lab,.sim')
let returning=false
function syncHistory(){
 if(returning)return
 const nested=modal.open||inPanel()||trail.length
 if(nested&&!history.state?.pda)history.pushState({pda:true},'')
 else if(!nested&&history.state?.pda){returning=true;history.back()}
}
function dismiss(){
 if(modal.open)action('close')
 else if(inPanel())document.body.classList.remove('lab','sim')
 else if(trail.length)goBack()
 queueMicrotask(syncHistory)
}
window.onpopstate=()=>{
 if(returning){returning=false;syncHistory()}
 else dismiss()
}
window.visualViewport?.addEventListener('resize',()=>{
 if(visualViewport.scale===1)document.body.style.setProperty('--view',visualViewport.height+'px')
 if(modal.open&&!modal.classList.contains('codeEntry'))document.activeElement.scrollIntoView({block:'nearest'})
})

let holdCancel
function cancelRetirement(){holdCancel?.();holdCancel=null}
function retirement(){
 if(p.ended||p.dead||p.closed||!p.started)return
 presentSheet('retire','<div class="retire">'+entityPreview(p)+title('Завершити історію персонажа?')+
 '<p>Це сюжетна смерть. Повернути цього персонажа до гри буде неможливо.</p>'+
 '<p>Фото, знахідки, досягнення й хронологія залишаться в архіві. Баланс, речі та прогрес завдання не перейдуть до нового персонажа.</p>'+
 tag('Для звичайного відродження скористайтеся «Мене вбили».')+
 '<button class="holdEnd"><span>Утримуйте 3 с, щоб завершити</span></button>'+b('close','Скасувати','link')+'</div>',true)
 const el=modal.querySelector('.holdEnd')
 function startHold(e){
  if(holdCancel||e.repeat||e.type==='pointerdown'&&(!e.isPrimary||e.button!==0))return
  if(e.type==='pointerdown')el.setPointerCapture(e.pointerId)
  const owner=p
  el.classList.add('holding')
  const timer=setTimeout(()=>{
   cancelRetirement()
   if(!el.isConnected||document.hidden||owner!==p||p.dead||p.ended||p.closed)return
   const last={name:p.name,id:p.id,team:p.team,photo:p.photo,bio:p.bio,time:p.clock}
   log('hp','Сюжетна смерть','Історію завершено')
   last.log=p.log.slice()
   archive.unshift(last);p.ended=true
   if(save()===false){p.log.shift();archive.shift();p.ended=false;return toast('Не вдалося зберегти архів. Персонаж залишається в грі.')}
   running=false;close();trail.length=0;page='Стан';draw();screen.scrollTop=0
  },3000)
  holdCancel=()=>{clearTimeout(timer);el.classList.remove('holding')}
 }
 el.onpointerdown=startHold
 el.onpointermove=e=>{
  const r=el.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)cancelRetirement()
 }
 el.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();startHold(e)}}
 el.oncontextmenu=e=>e.preventDefault()
 el.onblur=el.onkeyup=el.onpointerup=el.onpointercancel=el.onlostpointercapture=cancelRetirement
}
window.addEventListener('blur',cancelRetirement)
document.addEventListener('visibilitychange',cancelRetirement)
function legacy(record,live=false){
 const events=record.log,team=record.team||events[0]?.team||'free'
 const docs=uniqueDocs(events.filter(e=>e.k==='doc')),awards=events.filter(e=>e.k==='award')
 const duration=Math.max(0,(record.time??record.clock??0)-(events.at(-1)?.time??0))
 const portrait=record.photo
 const route=[...events].reverse().filter(e=>e.k==='team'&&teams.includes(e.team)).map(e=>teamName(e.team)).concat(teamName(team)).filter((t,i,a)=>t!==a[i-1])
 return '<div class="legacy" data-faction="'+team+'"><div class="finalPortrait">'+
 (tactical?symTeam(team):portrait?'<img alt="" src="'+esc(portrait)+'">':'')+
 '<div>'+tag('Сюжетна смерть · '+clock(record.time??record.clock))+title(record.name)+tag(teamName(team))+'</div></div>'+
 (live?'<p>Історію збережено в архіві. Ви можете повернутися до цієї гри з новим персонажем.</p>'+b('new','Створити персонажа','primary'):'')+
 (record.bio?'<p>'+esc(record.bio)+'</p>':'')+
 '<div class="legacyStats">'+[['Час у грі',duration<60?duration+' с':(duration>=3600?Math.floor(duration/3600)+' год ':'')+Math.floor(duration%3600/60)+' хв'],['Знахідки',docs.length],['Досягнення',awards.length]].map(([k,v])=>'<span>'+tag(k)+'<strong>'+v+'</strong></span>').join('')+'</div>'+
 (route.length>1?tag(route.join(' → ')):'')+
 list(awards,e=>'<p>'+sym('badge')+' '+esc(e.t)+'</p>')+
 (docs.length?title('Знахідки')+list(docs,e=>'<details><summary>'+esc(e.t)+'</summary>'+details(e,true,false)+'</details>'):'')+
 title('Хронологія')+list(events,e=>'<div class="legacyEvent">'+tag(clock(e.time))+'<span>'+esc(e.t)+(e.amount?' · '+signed(e.amount):'')+tag(esc(e.detail))+'</span></div>')+
 (live?b('archive','Архів персонажів ›','link'):'')+'</div>'
}
function farewell(){
 if(!p.draft)return legacy(p,true)
 return '<div class="retire">'+title('Активація персонажа')+entityPreview(p.draft)+
 '<p>Покажіть запит майстру гри. Потім відскануйте його QR активації.</p>'+
 b('requestActivation','Показати запит · QR','primary')+b('camera',sym(2)+' Сканувати відповідь','row')+
 b('new','Редагувати персонажа','link')+b('archive','Архів персонажів ›','link')+'</div>'
}
function activateCharacter(){
 const old=p,d=old.draft
 if(!old.ended||!d)return
 const next=fresh(d.name,d.team)
 Object.assign(next,d,{seen:old.seen})
 for(const key of ['round','clock','sensor','battery','bonus','sensorRules','storm','active','exposure','emissionDose','zone','base'])if(key in old)next[key]=old[key]
 if(old.office)next.office={...old.office,sales:[],devices:old.office.devices.map(device=>
  device.active&&device.owner===old.id?{...device,owner:d.id,person:d.name}:device)}
 if(old.offline){next.offline=old.offline;next.last={hp:next.hp,rad:next.rad};next.offlineLog=0}
 p=next;log('team',teamName(p.team),'Активація нового персонажа')
 if(save()===false){p=old;return toast('Не вдалося зберегти персонажа')}
 role=0;page='Стан';trail.length=0;back={};pending=packet=quote=null;selectLayout();draw();screen.scrollTop=0;ceremony(true)
}
function profile(start){
 if(start&&p.ended){
 const draft=p.draft
 photo=draft?.photo||''
 return inputSheet(title('Новий персонаж')+'<img id="portrait" class="face" '+(photo?'src="'+photo+'"':'hidden')+'>'+b('portrait',sym('person')+'Фото з камери ›','row')+input('name','Позивний',draft?.name||'',26)+'<label>Легенда<textarea id="bio" maxlength="420">'+esc(draft?.bio||'')+'</textarea></label>'+tag('Стартова фракція · Вільні')+b('save','До активації','primary'),true)
 }
 photo=start?'':p.photo
 inputSheet(title(start?'Ініціалізація':'Профіль')+'<img id="portrait" class="face" '+(photo?'src="'+photo+'"':'hidden')+'>'+b('portrait',sym('person')+'Фото з камери ›','row')+'<label>Позивний<input id="name" maxlength="26" value="'+(start?'':esc(p.name))+'"></label><label>Легенда<textarea id="bio" maxlength="420">'+(start?'':esc(p.bio))+'</textarea></label>'+
 (start?teamPick(true)+tag((role===3?'Інші фракції — за схваленням керівника. ':'')+'Поточну історію буде архівовано.'):'')+b('save','Зберегти','primary'),true)
}
async function camera(portrait){
 if(!portrait)presentSheet('camera','<div class="liveFinder"><div id="capture"></div>'+reticle+'</div>'+b('manual','Ввести код','row'))
 else if(!$('#capture'))$('#portrait').insertAdjacentHTML('afterend','<div id="capture"></div>')
 $('#capture').innerHTML='<div class="lens" role="status">'+sym(2)+tag('Очікуємо доступу до камери…')+'</div>'
 const id=++cam
 stream?.getTracks().forEach(t=>t.stop())
 try{
 const m=await navigator.mediaDevices.getUserMedia({video:{facingMode:portrait?'user':'environment'}})
 if(id!==cam||document.hidden){m.getTracks().forEach(t=>t.stop());return}
 stream=m;$('#capture').innerHTML='<video autoplay muted playsinline></video>'+(portrait?b('snap','Зробити фото','primary'):'')
 const v=$('video');v.srcObject=m;await v.play()
 if(!portrait){
 const scan=()=>{if(id!==cam)return;const c=frame(v,680),r=decode(c.getContext('2d').getImageData(0,0,c.width,c.height).data,c.width,c.height)
 if(r){close();receive(r.data)}else setTimeout(scan,160)}
 scan()
 }
 }catch{if(id===cam){stream?.getTracks().forEach(t=>t.stop());$('#capture').innerHTML=tag('Камера недоступна. Перевірте дозвіл браузера.')}}
}
function frame(v,w){const c=document.createElement('canvas');c.width=w;c.height=Math.max(1,w*v.videoHeight/v.videoWidth);c.getContext('2d').drawImage(v,0,0,w,c.height);return c}
let pending
function productArt(k){
 if(k==='RAD')return '<svg class="bottle" viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(14 32 32)"><rect x="21" y="4" width="22" height="9" rx="2" fill="#a59376"/><path fill="#926037" stroke="#c89e6c" d="M24 14h16v5l6 5v32l-4 3H22l-4-3V24l6-5Z"/><path fill="#dbcfae" d="M18 28h28v21H18z"/><circle cx="32" cy="38" r="6" stroke="#6d4323" stroke-width="4" fill="none"/></g></svg>'
 const art={MED:'props2',SUIT:'kit1',SECRET:'props3',OTHER:'fieldkit0'}[k]
 return art?'<img class="merch" alt="" src="./bundle/'+art+'.webp">':''
}
function stock(keys){
 return title('Товари')+list(keys,k=>b('stock:'+k,productArt(k)+'<span>'+goods[k]+tag(({MED:'Лікування',RAD:'Зниження дози',SUIT:'Захист',SECRET:'Текст після оплати',OTHER:'Власна назва'})[k])+'</span><b>'+money(prices[k])+'</b>›','stockChoice'))
}
function moneySheet(heading,id,value,fields,action,label,art=''){
 const amount='<label class="moneyValue">Сума, ₴<input type="text" inputmode="numeric" autocomplete="off" id="'+id+'" value="'+value+'" enterkeyhint="'+(id==='price'?'next':'done')+'"></label>'
 inputSheet('<div class="moneyForm">'+title(heading)+amount+fields+b(action,label,'primary')+'</div>')
 if(art)modal.querySelector('.moneyForm h2').insertAdjacentHTML('beforeend',art)
}
function readAmount(id){
 const raw=field(id)
 return /^[0-9]+$/.test(raw)?Number(raw):NaN
}
function invoiceSheet(k){
 const sale=k!=='PAY'
 const fields=(sale?'<input type="hidden" id="kind" value="'+k+'">':'')+
 input('reason',sale?'Назва':'Призначення',goods[k]||'Переказ',72)+
 (k==='SECRET'?'<label>Текст після оплати<textarea maxlength="180" id="secret"></textarea></label>'+tag('Демо · QR містить текст. Лише вигадані дані.'):'')
 moneySheet(sale?goods[k]:'Запит коштів','price',prices[k]||150,fields,'offer','Створити QR',sale?productArt(k):'')
}
function factionReview(team,action,inviter=''){
 const caption='Вступити до фракції «'+teamName(team)+'»?'
 confirmSheet(caption,'<div class="inviteArt">'+symTeam(team)+tag(teamName(p.team)+' → '+teamName(team))+
 (inviter?tag('Запрошує · '+esc(inviter)):'')+'</div>',action,'Підтвердити')
}
function moneyReview(heading,details,action,label,art=''){
 confirmSheet(heading,details,action,label,false,art)
}
function qrValue(data){
 return 'M5:'+JSON.stringify({game:eventId(),id:uid(),...data,from:p.id,name:p.name})
}
function qr(data,label,after=''){
 const value=qrValue(data)
 if(data.kind==='journal'&&value.length>1200)return toast('Запис завеликий для одного QR')
 presentSheet('qr',title(label)+matrix(value,'code')+tag('Демо · '+esc(p.name))+after)
}
function matrix(value,css){
 const q=QR.create(value),n=q.modules.size
 let d=''
 for(let i=0;i<n*n;i++)if(q.modules.data[i])d+='M'+i%n+' '+Math.floor(i/n)+'h1v1h-1z'

 return '<svg class="'+css+'" viewBox="-4 -4 '+(n+8)+' '+(n+8)+'" shape-rendering="crispEdges"><path d="'+d+'"/></svg>'
}
const examples=['MED','RAD','POST','LAB','CAMP','HQ','SALE','SHARE','JOIN',...Object.keys(clueStep)]
const exampleName=k=>docs[k]?.[0]||goods[k]||({HQ:'Звіт у штабі',SALE:'Рахунок Лиса',SHARE:'Копія журналу',JOIN:'Вступ · Привид'})[k]
let example=0
const demoScanner=()=>!matchMedia('(display-mode: standalone)').matches&&!navigator.standalone
const reticle='<div class="aim" aria-hidden="true"><i></i><i></i><i></i><i></i><em></em></div>'
function scanner(){
 if(flow&&transfer)return '<div class="scanner"><div class="finder">'+picture(0)+matrix(transfer,'paper')+reticle+'</div><div class="picker"><strong>Демо · '+(flow==='trade'?(paid?'Квитанція':'Рахунок'):scenarios[flow])+'</strong></div>'+actionBar('scannerActions',b('scanScene',sym(2)+'Сканувати','shutter'))+'</div>'

 const demo=demoScanner(),code=examples[example]
 const counter=demo?b('samples','ДЕМО · '+(example+1)+' / '+examples.length,'sampleIndex'):''
 const label=demo?'<div class="picker"><button data-do="prevCode" aria-label="Попередній код">‹</button><strong aria-live="polite">'+exampleName(code)+'</strong><button data-do="nextCode" aria-label="Наступний код">›</button></div>':''
 return '<div class="scanner"><div class="finder">'+picture(0)+counter+(demo?matrix(code,'paper'):'')+reticle+'</div>'+label+
 actionBar('scannerActions',b('manual',sym('keys')+'Ввести код','aux')+b(demo?'shutter':'camera',sym(2)+(demo?'Сканувати':'Камера'),'shutter')+
 (demo?b('camera','<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M2 7h5l2-3h6l2 3h5v14H2Z"/><circle cx="12" cy="13" r="4"/></svg>Камера','aux'):b('id',sym(2)+'Мій QR','aux')))+'</div>'
}
function samples(){
 actionSheet(title('Демо-коди')+list(examples,k=>b('scan:'+k,sym(({MED:'heart',RAD:'dose',SALE:'wallet',JOIN:'base',HQ:'quest'})[k]||3)+'<span>'+esc(exampleName(k))+'</span>›','sheetOption'))+b('id',sym(2)+'<span>Мій QR</span>›','sheetOption'))
}
function receive(raw){
 $('.scanError')?.remove()
 if(!flow&&!demoScanner()&&examples.includes(raw))return scanError('Демо-код недоступний у грі')
 let x
 try{x=raw.startsWith('M5:')?JSON.parse(raw.slice(3)):({HQ:{kind:'hq',team:p.team},SALE:{kind:'sale',key:'MED',sum:150,reason:'Аптечка',from:'demo',name:'Лис',id:uid()},JOIN:{kind:'join',team:'ghost'},SHARE:{kind:'doc',code:'POST'}})[raw]||{kind:'field',code:raw}
 if(!x||typeof x.kind!=='string'||raw.length>1200)throw Error()
 }catch{return scanError('Невідомий QR')}
 const {kind,code,team}=x
 if(raw.startsWith('M5:')&&x.game!==eventId())return scanError('Інша гра або старий QR')
 if(x.from===p.id)return scanError('Це ваш QR')
 if(p.ended){
 if(!p.draft||kind!=='activation'||x.to!==p.draft.id||x.game!==eventId())return scanError('Потрібен код активації цього персонажа')
 return activateCharacter()
 }
 if(kind==='reentry'&&x.game===eventId()&&role===3&&typeof x.callsign==='string'&&x.callsign.trim()&&x.callsign.length<=26&&typeof x.to==='string'&&/^[a-z0-9-]{1,40}$/i.test(x.to)){
 packet=x
 return confirmSheet('Активувати персонажа?',entityPreview({name:x.callsign,team:'free',id:x.to}),'authorize','Створити QR активації')
 }
 if(kind==='activation')return scanError('Персонаж уже активний')
 if(specialQR(x))return
 let e
 if(['field','doc'].includes(kind)&&typeof code==='string'&&Object.hasOwn(docs,code))e=discover(code,kind==='doc'?'Копія · '+(x.name||'Тінь'):'Полігон')
 else if(kind==='journal'&&typeof x.name==='string'){
  const sample=sampleDocuments().find(row=>row.time===x.sampleId)
  if(!sample&&!(typeof x.title==='string'&&x.title.trim()&&typeof x.text==='string'&&x.text.trim()))return scanError('Невідомий запис')
  const extra=sample?{img:sample.img,clip:sample.clip,sampleId:sample.time}:{}
  e=log('doc',sample?.t??x.title,sample?.detail??x.text,{...extra,via:'Копія · '+x.name,original:false})
 }
 else if(kind==='field'&&['MED','RAD'].includes(code)){
 packet={code,id:'sample-'+code}
 return detailSheet(title(goods[code])+(p.seen.includes(packet.id)?tag('Цей QR уже використано'):b('take','Додати до спорядження','primary')))
 }
 else if(raw==='HQ'&&kind==='hq'&&team===p.team&&step()===2){e=log('scan','Звіт прийнято',teamName(team));advance()}
 else if(raw==='JOIN'&&['join','expel'].includes(kind)&&teams.includes(team)&&(kind==='join'||team===p.team)){
 const target=kind==='join'?team:'free'
 if(kind==='join')return factionReview(target,'join:'+target)
 return confirmSheet('Перейти до '+teamName(target)+'?',tag(teamName(p.team)+' → '+teamName(target)),'join:'+target,'Підтвердити')
 }
 else if(kind==='sale'&&(!x.secret||typeof x.secret==='string')&&typeof x.key==='string'&&typeof x.reason==='string'&&typeof x.name==='string'&&typeof x.from==='string'&&typeof x.id==='string'&&Number.isInteger(x.sum)&&x.sum>0&&x.sum<=99999&&(x.key==='PAY'||Object.hasOwn(goods,x.key))){
 if(p.seen.includes(x.id))return scanError('Уже сплачено')
 pending=x;return moneyReview(x.reason,tag('Кому · '+esc(x.name))+
 (goods[x.key]&&goods[x.key]!==x.reason?tag(goods[x.key]):'')+
 tag('На рахунку · '+money(p.cash))+tag('Після оплати · '+money(p.cash-x.sum)),'buy','Сплатити '+money(x.sum),productArt(x.key))
 }
 else if(kind==='receipt'&&x.to===p.id&&p.bills?.some(b=>b.id===x.id&&b.sum===x.sum)&&typeof x.name==='string'){settle(x.name,x.id)
 if(flow==='trade'&&p===seller&&invoice?.id===x.id){received=true;swapPhone(seller,'Торгівля');return detailSheet(title('Зараховано '+money(x.sum))+tag(esc(invoice.reason))+b('purchase','До покупки ›','row')+b('switchActor','До покупця','primary'))}
 draw();return}
 else if(kind==='id')return detailSheet(entityPreview({name:x.name,id:x.from,team:x.team}))
 else if(kind==='field')e=log('scan','Невідома знахідка',raw.slice(0,250))
 else return scanError('Цей QR зараз не підходить')
 draw();detailSheet(details(e)+(e.advanced?b('go:Завдання фракції',sym('quest')+'<span>'+tag('Завдання оновлено')+esc(goal())+'</span>›','sceneStep'):'')+(e.k==='doc'?b('go:Журнал','У журналі ›','row'):''))

}
function settle(name,id){const s=p.bills.find(b=>b.id===id);if(!s)return;pay(s.sum,s.reason,'Від · '+name,true);p.log[0].invoiceId=s.id;if(s.key!=='PAY')ledger().sales.unshift(p.log[0].id);p.bills=p.bills.filter(b=>b.id!==id)}
function change(t,why){trail.length=0;
 const prev=teamName(p.team);p.team=t;selectLayout()
 log('team',teamName(t),prev+' → '+teamName(t)+' · '+why,{expelled:why.startsWith('Виключення')},why.startsWith('Виключення'))
 if(role===1)role=0
}
function damage(n){const effective=Math.round(n*(1-p.suit/100)),lost=Math.min(p.hp,effective);p.hp-=lost;log('hp','Аномалія · −'+lost+' HP',(n>effective?'Костюм поглинув '+(n-effective)+' HP · залишок ':'Залишок ')+p.hp+'%',{before:p.hp+lost,after:p.hp,hazard:'Аномалія'},p.hp>0);if(!p.hp)die()}
function base(){return teams.includes(p.base)}
function eligible(){return base()&&(p.team==='free'||p.base===p.team)}
function protectedZone(){return base()||!!(p.sensorRules&&p.zone==='Укриття')}
function place(zone='',team=null){
 if(p.zone!==zone||p.base!==team){p.healing=0;p.returnTime=0;p.hazardTime=0}
 p.zone=zone;p.base=team
 log('hp',zone||'Чисто','Зміна зони',{},false)
}
function die(){
 if(p.dead)return
 p.dead=true;p.hp=0;p.search=60;p.searching=false;p.wound=0;p.returnTime=0
 page='Стан';trail.length=0
 log('hp','Загибель','Залишайтеся на місці для обшуку. Прогрес збережено.')
}
function revive(){
 p.hp=100;p.rad=0;p.dead=false;p.returnTime=0;p.healing=0;p.drain=0
 log('hp','Відродження',p.zone+' · здоров’я 100%')
 page='Стан'
}
function dose(n,label){
 const was=p.rad
 p.rad=Math.min(100,p.rad+n)
 log('hp',label+' · +'+(p.rad-was)+'%','Доза '+p.rad+'%',{hazard:label})
 if(p.rad===100)die()
}
function endEmission(){
 log('hp','Викид минув',protectedZone()?'Можна залишити укриття':'Загроза минула',{emission:true},!p.dead)
}
function startStorm(){
 if(p.active||p.storm)return toast('Викид уже запущено')
 p.alerts=p.alerts.filter(id=>eventBy(id)?.t!=='Викид минув')
 p.storm=p.sensorRules?300:120
 log('hp','Тривога','До викиду '+p.storm/60+' хв',{},false)
}
function tick(n){
 while(n--&&!p.ended&&!p.closed){
  p.clock++
  if(p.storm&&!--p.storm){
   if(p.sensorRules){p.active=600;p.exposure=0;p.emissionDose=0;log('hp','Викид','Тривалість 10 хв')}
   else if(!protectedZone()&&!p.dead)die()
   else endEmission()
   continue
  }else if(p.active){
   p.active--
   if(!protectedZone()&&!p.dead&&++p.exposure>=60){p.exposure=0;p.emissionDose=(p.emissionDose||0)+Math.min(50,100-p.rad);dose(50,'Викид')}
   if(!p.active)endEmission()
  }
  if(p.dead){
   if(p.search>0){p.search--;continue}
   if(!p.searching&&eligible()&&++p.returnTime>=30)revive()
   continue
  }
  if(p.wound&&!--p.wound){die();continue}
  if(base()&&++p.healing>=180){
   p.healing=0
   if(p.hp<100){const h=Math.min(5,100-p.hp);p.hp+=h;log('hp','База · +'+h+' HP','Доза без змін')}
  }
  if(p.zone==='Радіація'&&++p.hazardTime>=180){p.hazardTime=0;radiate()}
  if(p.zone==='Аномалія'&&++p.hazardTime>=60){p.hazardTime=0;damage(p.force||10)}
  if(p.rad<50)p.drain=0
  else if(!p.dead&&(p.drain=(p.drain||0)+1)>=60){
   p.drain=0;p.hp=Math.max(0,p.hp-5);log('hp','Опромінення · −5 HP','Доза '+p.rad+'%');if(!p.hp)die()
  }
 }
}
function radiate(){dose(5,'Радіація')}
const left=n=>clock(n).slice(3)
function deathStage(){
 return p.search>0||p.searching?'search':eligible()?'revive':'travel'
}
function deathView(){
 const stage=deathStage(),wait=stage==='search',travel=stage==='travel'
 const baseName=p.team==='free'?'Будь-яка база':factions[p.team][1]
 const stamp=p.log.find(e=>e.k==='hp'&&e.t==='Загибель')?.time
 const label=wait?'Залишайтеся на місці':travel?'Поверніться на базу':'Відродження'
 const hint=wait?(p.searching?'Дочекайтеся завершення обшуку':'Час на обшук'):travel?'Залишайтеся на базі 30 секунд безперервно':'Залишайтеся в зоні до кінця відліку'
 return '<div class="revival '+stage+'"><div class="mist"></div><div class="unit">'+symTeam()+'<span>'+esc(teamName(p.team))+' · '+esc(p.name)+'</span></div>'+
 '<div class="revInfo">'+tag('Загибель'+(stamp!=null?' · '+clock(stamp):''))+'<h2>'+label+'</h2>'+
 (travel?'':'<div class="revClock" role="timer"></div><div class="revTrack"><i></i></div>')+
 (wait?'':'<div class="revBase">'+icon('M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0')+esc(travel?baseName:p.zone)+'</div>')+
 '<p>'+hint+'</p>'+(wait?b('search',p.searching?'Обшук завершено':'Триває обшук','link'):'')+
 '<svg class="pulse" viewBox="0 0 300 36" aria-hidden="true"><path d="M0 18H132L138 16L142 21L148 4L153 31L158 15L163 18H300"/></svg></div></div>'
}
function updateRevival(){
 const timer=screen.querySelector('.revClock')
 if(!timer)return
 const wait=deathStage()==='search',total=wait?60:30,remaining=wait?p.search:30-p.returnTime
 timer.textContent=left(remaining)
 timer.parentElement.style.setProperty('--progress',(1-remaining/total)*100+'%')
 timer.parentElement.style.setProperty('--beat',wait?'3s':(1+remaining/22)+'s')
}
function hazard(){return base()||p.zone==='Укриття'||(p.zone==='Монстр поруч'&&(p.offline||!p.sensor&&!demoScanner()))?'':p.zone}
function battery(){return p.battery??92}
function signal(){
 const rows=[]
 if(p.offline)rows.push('Датчик поза зв’язком · демо')
 if(!p.offline&&battery()<=10&&(p.sensor||demoScanner()))rows.push('Зарядіть датчик · '+battery()+'%')
 if(p.wound)rows.push('Перев’язка · '+left(p.wound))
 if(p.storm||p.active)rows.push((p.active?'Викид ':'До викиду ')+left(p.active||p.storm)+(protectedZone()?' · захищено':p.sensorRules?' · в укриття':' · на базу'))
 if(hazard())rows.push(hazard())
 if(p.rad>=50)rows.push('Критична доза '+p.rad+'%')
 return rows.join(' · ')
}
function alertsView(){
 if(!signal())return ''
 if(page==='Стан'&&(p.active||p.storm)&&!p.offline&&!p.wound&&battery()>10){
  const when=(p.active?'Викид':'До викиду')+' · '+left(p.active||p.storm)
  const instruction=protectedZone()?(p.active?'Залишайтеся в укритті':'Ви захищені'):p.sensorRules?'Прямуйте в укриття':'Прямуйте на базу'
  const extra=[p.active&&p.emissionDose?'Від викиду +'+p.emissionDose+'%':'',hazard(),p.rad>=50?'Критична доза '+p.rad+'%':''].filter(Boolean).join(' · ')
  return b('situation','<strong>'+when+'</strong><span>'+instruction+' ›</span>'+(extra?tag(esc(extra)):''),'warn live')
 }
 const guidance=page==='Стан'&&p.zone==='Радіація'&&!p.offline&&!p.wound&&!p.active&&!p.storm
 if(tactical&&guidance&&signal()==='Радіація'){
  return b('situation',icon('M12 3L2 21H22L12 3ZM12 9V14M12 17V18')+'<span>Радіація</span><span>'+radiationRate()+'</span><strong>Вийдіть із зони радіації</strong>','warn live fieldRadiation')
 }
 return b('situation',signal()+(guidance?'<strong>Вийдіть із зони радіації</strong>':' ›'),'warn live')
}
function situation(){
 actionSheet(title('Поточний стан')+vitals()+'<small id="now">'+esc(signal()||'Без загроз')+'</small>'+
 (p.wound?b('bandage','Перев’язку виконано','primary'):'')+
 (p.offline?b('connect','Відновити зв’язок · демо','primary'):'')+
 (page==='Мапа'?'':b('go:Мапа','Мапа укриттів','row'))+(page==='Персонаж'?'':b('go:Персонаж','Журнал стану','row')))
}
function envTools(){
 return title('Середовище')+b('rules',p.sensorRules?'Датчик · 5 + 10 хв':'Полігон · 2 хв','row')+
 grid(list([['half','+30 с'],['wound','Поранення'],['heavy','Аномалія −50'],['touch','Впритул'],['monster','Монстр'],['battery',battery()>10?'Заряд 10%':'Заряд 92%'],['connect',p.offline?'З’єднати':'Роз’єднати']],([a,t])=>b(a,t)))+
 title('Бази')+grid(list(teams,t=>b('base:'+t,factions[t][1],p.base===t?'on':'')))
}
function eventId(){return (flow?'rehearsal-'+flow+'-':'sector07-demo-')+(p.round||1)}
function ledger(){return p.office??={members:[],devices:[],issued:[],sales:[]}}
function input(id,label,value='',max=48){return '<label>'+label+'<input id="'+id+'" maxlength="'+max+'" value="'+esc(value)+'"></label>'}
function field(id){return $('#'+id)?.value.trim()||''}
function teamPick(start=false){
 const options=start&&role!==3?['free']:teams
 const legend=start?'Стартова фракція':'Фракція'
 return '<fieldset class="teamPick"'+(start?' id="team"':'')+'><legend>'+legend+'</legend>'+list(options,t=>
 '<label><input type="radio" name="group" value="'+t+'"'+(t==='free'?' checked':'')+'>'+symTeam(t)+teamName(t)+'</label>')+'</fieldset>'
}
const factionMembers=()=>ledger().members.filter(m=>m.team===p.team)
const inviteIcon='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 17.5h8m-4-4v8"/></svg>'
function commandWidget(){
 const members=factionMembers()
 const names=members.slice(0,3).map(m=>esc(m.name)).join(' · ')
 return '<div class="wide tile commandArt commandWidget" data-tile="leader">'+
 b('go:Керування фракцією','<span>'+symTeam()+' Склад фракції ›</span><strong>'+teamName(p.team)+' · '+members.length+'</strong>'+tag(names||'Список порожній'),'openRoster')+
 b('invite',inviteIcon+'Запросити','commandInvite')+'</div>'
}
function leader(){
 const members=factionMembers()
 return '<div class="commandDesk"><div class="commandArt commandCover"><span>'+symTeam()+teamName(p.team)+'</span><strong>'+esc(p.name)+'</strong>'+tag('Керівник фракції')+'</div>'+
 actionBar('commandActions',b('invite',inviteIcon+'Запросити через QR')+b('register',sym('person')+'Додати вручну'))+
 title('Склад фракції · '+members.length)+
 (list(members,m=>b('member:'+m.id,sym('person')+'<span>'+esc(m.name)+tag(m.pendingRemoval?'Очікує виключення':'ID · '+esc(m.id))+'</span><i>›</i>','commandMember'))||
 '<p>Після вступу відскануйте QR з профілю учасника, щоб додати його до списку.</p>')+'</div>'
}
function gameSummary(){
 const o=ledger()
 return '<strong>'+(p.started?'Гра триває':'Підготовка')+'</strong>'+tag('Учасники · '+o.members.length+'　Датчики · '+o.devices.filter(d=>d.active).length)
}
const registerIcon=()=>icon('M15 20v-2a6 4 0 0 0-12 0v2M9 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M19 7v8m-4-4h8')
const gameArt=()=>tactical?'':' style="--sector:url('+terrainTexture()+')"'
function masterWidget(){
 return '<div class="wide tile commandArt commandWidget masterArt" data-tile="master"'+gameArt()+'>'+
 b('go:Майстер гри','<span>'+sym('settings')+' Майстер гри ›</span>'+gameSummary(),'openRoster')+
 b('register',registerIcon()+'Додати','commandInvite')+'</div>'
}
function organizer(){
 const members=ledger().members
 return '<div class="commandDesk gameDesk"><div class="commandArt commandCover masterArt"'+gameArt()+'><span>Демо · '+esc(eventId())+'</span>'+gameSummary()+'</div>'+
 actionBar('commandActions',b('register',registerIcon()+'Додати')+b('devices',sym('dose')+'Датчики')+b('bonus',sym('badge')+'Бонус'+tag(money(p.bonus)))+b('stats',icon('M4 20V10m8 10V4m8 16v-7')+'Статистика'))+
 title('Сценарій')+
 b('new','Схвалити старт персонажа ›','link')+
 b('rules','Правила викиду'+tag((p.sensorRules?'Датчик':'Полігон')+' ›'),'link')+
 (p.started?b('announce','Оголосити викид ›','link'):'')+
 b('begin',p.started?'Завершити гру ›':'Почати гру',p.started?'link':'primary')+
 title('Учасники')+
 (list(members,m=>b('member:'+m.id,symTeam(m.team)+'<span>'+esc(m.name)+tag(teamName(m.team)+(m.device?' · '+esc(m.device):''))+'</span><i>›</i>','commandMember'))||
 '<p>Додайте учасника за позивним та ID або відскануйте QR з його профілю.</p>')+
 tag('Локальна сесія · без серверної синхронізації')+'</div>'
}
function registration(person){
 if(!person)return inputSheet(title('Учасник')+input('member','Позивний')+input('identity','ID з профілю','',40)+(role===3?teamPick():tag(teamName(p.team)))+b('addMember','Зареєструвати','primary'))
 const preview=entityPreview(person)
 if(teams.includes(person.team)&&(role===3||role===1&&person.team===p.team))
  return confirmSheet('Зареєструвати учасника?',preview,'enroll','Зареєструвати')
 return detailSheet(preview)
}
function memberSheet(m){
 actionSheet(entityPreview(m)+
 (role===3?b('bind:'+m.id,'Датчик · '+esc(m.device||'прив’язати'),'row'):'')+
 (role===1&&m.team===p.team?b('expel:'+m.id,'Виключення · адресний QR','row'):''))
}
function addMember(id,name,team){
 if(!/^[a-z0-9-]{1,40}$/i.test(id)||!name||!teams.includes(team))return
 const o=ledger()
 let m=o.members.find(m=>m.id===id)
 if(!m){m={id,name,team};o.members.push(m)}
 else Object.assign(m,{name,team,pendingRemoval:false})
 save();return m
}
function devices(){
 const o=ledger()
 actionSheet(title('Датчики · демо')+tag('Поточний КПК · '+esc(p.sensor||'не прив’язано'))+
 b('bind:self',p.sensor?'Замінити датчик':'Прив’язати датчик','row')+
 list(o.devices,d=>line('<span>'+esc(d.person)+tag(esc(d.serial))+'</span>',tag(d.active?'Активний':'Відключено'))))
}
function statistics(){
 detailSheet(title('Статистика')+tag('Сесія · '+clock(p.clock))+
 '<div class="sessionStats">'+list(Object.keys(type),k=>line('<span>'+sym(signs[k])+type[k]+'</span>','<strong>'+p.log.filter(e=>e.k===k).length+'</strong>'))+'</div>'+b('export','Експорт подій · JSON','link'))
}
function exportData(data,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='MARS-'+name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}

function exchange(){
 moneySheet('Обмін · демо','amount',100,tag('На КПК · '+money(p.cash)+' · Комісія 10%')+
 '<div class="exchangeChoice" role="radiogroup" aria-label="Напрям обміну">'+
 '<label><input type="radio" name="direction" value="in" checked><span>Готівка → КПК</span></label>'+
 '<label><input type="radio" name="direction" value="out"><span>КПК → готівка</span></label></div>','quote','Перевірити')
}
function report(){
 const proof=p.log.find(e=>e.code==='LAB'&&e.team===p.team&&e.original)
 if(step()!==2||!proof)return toast('Немає звіту для передачі')
 qr({kind:'proof',team:p.team,code:proof.code,ref:proof.id},'Звіт · '+docs.LAB[0])
}
let packet,quote
function specialQR(x){
 const {kind,team,from,to,id}=x
 if(!['proof','pass','remove','approval','id'].includes(kind))return false
 const valid=v=>typeof v==='string'&&/^[a-z0-9-]{1,40}$/i.test(v)
 if(!valid(from)||!valid(id)||x.game!==eventId()||typeof x.name!=='string'||x.name.length>32||p.seen.includes(id)||(to&&to!==p.id)){scanError('Чужий або використаний код');return true}
 packet=x
 if(kind==='id'){
 registration({name:x.name,id:from,team});return true
 }
 if(!teams.includes(team)){scanError('Невідома фракція');return true}
 if(kind==='pass'){factionReview(team,'accept',x.name);return true}
 if(team!==p.team){scanError('Інша фракція');return true}
 if(kind==='proof'&&role===1&&x.code==='LAB'&&valid(x.ref)){
 confirmSheet(docs.LAB[0],tag('Звіт · '+esc(x.name))+'<p>'+docs.LAB[1]+'</p>','approve','Підтвердити для '+esc(x.name));return true
 }
 if(kind==='remove'&&to===p.id){
 change('free','Виключення · '+x.name);p.seen.push(id);page='Стан';draw();return true
 }
 if(kind==='approval'&&to===p.id&&step()===2&&p.log.some(e=>e.team===team&&e.original&&e.code==='LAB'&&e.id===x.ref)){
 p.seen.push(id);advance();const e=log('scan','Звіт прийнято',x.name);draw();detailSheet(details(e));return true
 }
 scanError('Код не підходить для цього етапу');return true
}
function endScreen(){
 return '<div class="sessionSummary">'+tag('Гру завершено · '+clock(p.clock))+'<strong>'+esc(p.name)+'</strong>'+tag(symTeam()+teamName(p.team)+' · '+money(p.cash))+'</div>'+
 b('resume','Наступна гра · той самий персонаж','primary')+actionBar('profileActions',b('export',sym(3)+'Зберегти історію')+b('archive',sym('time')+'Архів'))+chronology()
}
let sound
function action(cmd){
 queueMicrotask(syncHistory)
 if(cmd==='expand'){modal.classList.toggle('expanded');return}
 const [a,k]=cmd.split(':')
 if($('.layoutEdit')&&['saveLayout','previewLayout','defaultLayout','toggle','size','side','up','down'].includes(a))return adjustLayout(a,k)
 const identity=field('identity'),memberName=field('member'),group=modal.querySelector('input[name=group]:checked')?.value,serial=field('serial'),amount=readAmount('amount')
 if(a==='tactical'){
  tactical=!tactical
  try{if(!flow)localStorage.setItem('mars.v5.tactical',tactical?'on':'off')}catch{}
  document.body.classList.remove('lab')
  selectLayout()
  return go('Стан')
 }
 if(a==='lab'||a==='sim'){
 const on=document.body.classList.contains(a)
 document.body.classList.remove('sim','lab')
 if(!on)document.body.classList.add(a)
 return
 }
 document.body.classList.remove('lab','sim')
 if(a==='flows')return flowMenu()
 if(a==='scanScene')return scanScene()
 if(a==='relay'&&flow==='trade'){relay=!relay;return draw()}
 if(a==='buyerScan'&&invoice){return swapPhone(buyer,'Сканер',qrValue(sceneCode(invoice)))}
 if(a==='purchase'&&received)return swapPhone(buyer,invoice.key==='SECRET'?'Журнал':invoice.key==='OTHER'?'Гаманець':'Спорядження')
 if(a==='switchActor'&&received)return swapPhone(p===buyer?seller:buyer,p===buyer?'Торгівля':'Гаманець')
 if(a==='expose'&&flow==='zone'){tick(180);p.log[0].sceneHit=true;draw();screen.scrollTop=0;return}
 if(a==='showReceipt'&&paid)return qr(sceneReceipt,'Квитанція',tag('Списано '+money(sceneReceipt.sum)+' · покажіть продавцю')+b('sellerScan','До сканера продавця','primary')+(invoice.key==='SECRET'&&invoice.secret?details(p.log.find(e=>e.k==='doc'&&e.batch===invoice.id)) :''))
 if(a==='sellerScan'&&paid)return swapPhone(seller,'Сканер',qrValue(sceneReceipt))
 if(a==='close'){
  const finish=()=>{close();if(running&&page!=='Торгівля')draw()}
  const motion=modal.open&&modal.classList.contains('notificationOverlay')&&moveNotices(true)
  if(motion)motion.onfinish=()=>{if(motion===noticeMotion)finish()}
  else finish()
  return
 }
 if(['camera','portrait'].includes(a))return camera(a==='portrait')
 if(a==='submitCode'){
  const raw=field('manualCode')
  if(!raw)return toast('Введіть код')
  close();return receive(raw)
 }
 if(a==='snap'){
 const v=$('video');if(!v?.videoWidth)return
 photo=frame(v,240).toDataURL('image/jpeg',.8);$('#portrait').src=photo;$('#portrait').hidden=false;stream.getTracks().forEach(t=>t.stop());$('#capture').remove();return
 }
 if(p.ended&&a==='demoActivate'&&p.draft&&demoScanner()){close();return activateCharacter()}
 if(p.ended&&a==='requestActivation'&&p.draft)return qr({kind:'reentry',to:p.draft.id,callsign:p.draft.name},'Запит · '+p.draft.name,tag('Покажіть код майстру гри.'))
 if(p.ended&&!['new','save','archive','old','reset','restore','manual'].includes(a))return toast('Історію завершено')
 if(!p.started&&!['new','save','bonus','bonusSave','stats','begin','devices','bind','attach','register','addMember','member','export','rules','mode','reset','restore'].includes(a))return toast('Спочатку почніть гру')
 if(a==='save'){
 const name=$('#name').value.trim();if(!name)return toast('Введіть позивний')
 if(p.ended){
 const previous=p.draft
 p.draft={id:uid(),name,team:'free',photo,bio:field('bio')}
 if(save()===false){p.draft=previous;return toast('Не вдалося зберегти персонажа. Перевірте вільне місце.')}
 close();draw();screen.scrollTop=0;return
 }
 if($('#team')){if(!p.ended&&!p.closed)archive.unshift({name:p.name,log:p.log});const office=p.office,bonus=p.bonus,round=p.round||1,started=p.started,seen=p.seen;p=fresh(name,group||'free');p.round=round;p.started=started;p.seen=seen;p.office=office?{...office,sales:[]}:undefined;p.bonus=bonus;running=false;log('team',teamName(p.team),'Реєстрація');role=p.started?0:3;selectLayout();page=p.started?'Стан':'Майстер гри';trail.length=0}
 p.name=name;p.photo=photo;p.bio=$('#bio').value
 }
 if(a==='offer'){
 const sum=readAmount('price'),reason=$('#reason').value.trim()
 if(!Number.isInteger(sum)||sum<1||sum>99999||!reason)return toast('Перевірте суму й призначення')
 const secret=$('#kind')?.value==='SECRET'?field('secret'):''
 if($('#kind')?.value==='SECRET'&&!secret)return toast('Введіть відомості для покупця')
 ;(p.bills??=[]).unshift({kind:'sale',sum,reason,secret,key:$('#kind')?.value||'PAY',id:uid()});save()
 }
 if(a==='bonusSave'){const n=readAmount('bonus');if(!Number.isInteger(n)||n<0||n>99999)return toast('Перевірте суму');p.bonus=n}
 if(a==='addPhysical'){const t=$('#physical').value.trim();if(!t)return toast('Введіть назву речі');(p.physical??=[]).push(t)}
 if(a==='ack'){
  forgetNotice(k);draw()
  if(modal.open&&modal.classList.contains('notificationOverlay'))refreshCenter()
  return
 }
 if(a==='buy'&&pending){
  if(p.seen.includes(pending.id))return toast('Уже сплачено')
  if(p.cash<pending.sum)return toast('Недостатньо коштів')
 }
 if(a==='attach'&&(!serial||ledger().devices.some(d=>d.active&&d.serial===serial)))return toast('Номер відсутній або зайнятий')
 if(a!=='quote'&&a!=='addMember'&&a!=='enroll')close()
 if(p.closed&&!['export','resume','archive','old','event','restore','reset'].includes(a))return
 if((p.dead||p.ended)&&!['base','jump','half','tick','fast','run','search','safe','new','archive','old','save','reset','restore','manual','revive'].includes(a))return toast('Персонаж неактивний')
 switch(a){
  case 'situation':return situation()
 case 'connect':
 if(!p.offline){p.offline=p.clock;p.offlineLog=p.log.length;p.last={hp:p.hp,rad:p.rad};log('hp','Зв’язок втрачено','Датчик працює автономно',{},false)}
 else{
  const missed=p.log.slice(0,p.offlineLog==null?p.log.findIndex(e=>e.t==='Зв’язок втрачено'):p.log.length-p.offlineLog-1)
  const n=missed.filter(e=>e.k==='hp'&&e.detail!=='Зміна зони').length
  p.offline=0;p.last=null;delete p.offlineLog
  log('hp','Зв’язок відновлено',n?'За час без зв’язку · подій '+n+' · здоров’я '+p.hp+'% · доза '+p.rad+'%':'Без змін',{},n>0)
  if(!n)toast('Зв’язок відновлено')
 }
 break
 case 'heavy':case 'touch':case 'hit':
 place('Аномалія');p.force=a==='heavy'?50:10
 if(a==='touch')die();else damage(p.force)
 break
 case 'wound':if(!p.wound){p.wound=60;log('hp','Поранення','Хвилина на перев’язку')}break
 case 'bandage':if(p.wound){p.wound=0;log('hp','Перев’язка','Кровотечу зупинено')}break
 case 'battery':p.battery=battery()>10?10:92;break
 case 'monster':place('Монстр поруч');break
 case 'rules':if(p.active||p.storm)return toast('Дочекайтеся завершення викиду')
 return actionSheet(title('Правила викиду')+
 choiceRow('mode:field',sym('base'),'Полігон',!p.sensorRules,'2 хв до викиду. Поза базою персонаж гине.')+
 choiceRow('mode:sensor',sym('dose'),'Датчик',!!p.sensorRules,'5 хв до викиду. Далі +50% за хвилину протягом 10 хв. Захист на базі й в укритті.'))
 case 'mode':p.sensorRules=k==='sensor';break
 case 'base':place(factions[k][1],k);break
 case 'fast':running=!running;break
 case 'search':p.searching=!p.searching;break
 case 'jump':tick(p.search||30);break
 case 'half':tick(30);break
 case 'begin':if(p.started)return confirmSheet('Завершити гру?',tag('Історія та персонаж збережуться.'),'complete','Завершити гру',true)
 p.started=true;log('team','Початок гри',teamName(p.team),{},true);break
 case 'complete':p.closed=true;running=false;log('team','Гру завершено',teamName(p.team));archive.unshift({name:p.name,log:p.log.slice()});break
 case 'resume':{
 const old=p;p={...fresh(old.name,old.team),id:old.id,photo:old.photo,bio:old.bio,widgets:old.widgets,bonus:old.bonus,sensor:old.sensor,started:false,round:(old.round||1)+1,office:{members:old.office?.members||[],devices:old.office?.devices||[],sales:[],issued:[]}}
 role=3;trail.length=0;page='Майстер гри';log('team','Нова гра','Історія доступна в архіві');break
 }
 case 'devices':return devices()
 case 'stats':return statistics()
 case 'export':return exportData(p.log,'history')
 case 'bind':{
 const member=k==='self'?p:ledger().members.find(m=>m.id===k)
 if(!member)return
 const replacing=k==='self'?p.sensor:member.device
 return inputSheet(title(replacing?'Заміна датчика':'Прив’язка датчика')+entityPreview(member)+input('serial','Серійний номер')+(replacing?tag('Баланс КПК зберігається'):'')+b('attach:'+k,'Підтвердити','primary'))
 }
 case 'attach':{
 const o=ledger(),m=k==='self'?p:o.members.find(x=>x.id===k)
 if(!m||!serial||o.devices.some(d=>d.active&&d.serial===serial))return toast('Номер відсутній або зайнятий')
 for(const d of o.devices)if(d.owner===m.id)d.active=false
 o.devices.push({owner:m.id,serial,person:m.name,active:true})
 if(m===p){delete p.battery;p.sensor=serial;p.offline=0;p.last=null}else m.device=serial
 log('kit','Прив’язка датчика',m.name+' · '+serial,{},false);break
 }
 case 'register':return registration()
 case 'addMember':
 case 'enroll':{
 const scanned=a==='enroll'
 const ok=scanned?addMember(packet.from,packet.name.trim(),packet.team):addMember(identity,memberName,group||p.team)
 if(!ok)return toast('Перевірте позивний та ID')
 close()
 if(scanned)page=role===1?'Керування фракцією':'Майстер гри'
 break
 }

 case 'member':return memberSheet(ledger().members.find(m=>m.id===k))
 case 'invite':return qr({kind:'pass',team:p.team},'Запрошення · '+teamName(p.team))
 case 'expel':{
 const m=ledger().members.find(m=>m.id===k)
 if(!m||m.team!==p.team)return
 return confirmSheet('Виключити учасника?',entityPreview(m)+'<p>Після створення QR учасник чекатиме на виключення. Перехід до Вільних відбудеться після сканування.</p>','issueRemoval:'+k,'Створити QR',true)
 }
 case 'issueRemoval':{
 const m=ledger().members.find(m=>m.id===k)
 if(role!==1||!m||m.team!==p.team)return
 m.pendingRemoval=true;save()
 return qr({kind:'remove',to:k,team:p.team},'Виключення · '+m.name)
 }

 case 'report':return report()
 case 'approve':{
 const x=packet;addMember(x.from,x.name,x.team)
 return qr({kind:'approval',team:p.team,to:x.from,ref:x.ref},'Для '+x.name)
 }
 case 'accept':p.seen.push(packet.id);change(packet.team,'Запрошення · '+packet.name);page='Стан';transfer='';draw();return ceremony()
 case 'take':if(!packet||p.seen.includes(packet.id))return toast('Цей QR уже використано')
 p.seen.push(packet.id);p.items.push(packet.code);log('scan',goods[packet.code],'Додано до спорядження через QR');page='Спорядження';break
 case 'exchange':return exchange()
 case 'quote':{
 const incoming=modal.querySelector('input[name=direction]:checked').value==='in'
 const fee=Math.ceil(amount*.1)
 if(!Number.isSafeInteger(amount)||amount<=fee||(!incoming&&amount>p.cash)||(incoming&&!Number.isSafeInteger(p.cash+amount-fee)))return toast('Перевірте суму та залишок')
 quote={amount,fee,incoming}
 return moneyReview('Отримати '+money(amount-fee)+(incoming?' на КПК':' готівкою'),tag((incoming?'Готівка':'КПК')+' −'+money(amount)+' · комісія '+money(fee)),'convert','Підтвердити обмін')
 }
 case 'convert':{
 if(!quote)return
 const {amount,fee,incoming}=quote
 if(!incoming&&amount>p.cash)return toast('Недостатньо коштів на КПК')
 pay(incoming?amount-fee:-amount,'Обмін · '+(incoming?'на КПК':'на готівку'),'Комісія '+money(fee))
 quote=null;break
 }
 case 'shareEntry':{
  const entry=p.log.find(e=>e.k==='doc'&&e.id===k)
  if(!entry||p.dead||p.closed||p.ended)return
  const sampleId=entry.sampleId??sampleDocuments().find(row=>row.t===entry.t&&row.detail===entry.detail)?.time
  const data=sampleId?{kind:'journal',sampleId}:{kind:'journal',title:entry.t,text:entry.detail}
  return qr(data,entry.t)
 }
 case 'findings':return go('Журнал')
 case 'go':return go(k)
 case 'back':return goBack()
 case 'authorize':if(role===3&&packet?.kind==='reentry')return qr({kind:'activation',to:packet.to},'Активація · '+packet.callsign);return
 case 'new':return profile(true)
 case 'profile':return profile(false)
 case 'team':if(p.team!==k)change(k,'Демо');page='Стан';break
 case 'role':role=+k;selectLayout();trail.length=0;page='Стан';return go(['Стан','Керування фракцією','Торгівля','Майстер гри'][role])
 case 'leave':return confirmSheet('Залишити фракцію?',tag('Ви перейдете до Вільних.'+(role===1?' Ви втратите доступ до керування фракцією.':'')),'join:free','Стати Вільним',true)
 case 'expelled':change('free','Виключення');page='Стан';break
 case 'join':change(k,k==='free'?'Вихід':'Запрошення / перехід');log('scan','Зміна фракції',teamName(k),{},false);page='Стан';draw();return ceremony()

 case 'id':return qr({kind:'id',team:p.team},p.name)
 case 'share':return qr({kind:'doc',code:k},docs[k][0])
 case 'request':return invoiceSheet('PAY')
 case 'stock':if(Object.hasOwn(prices,k)&&(role===2||p.team==='bandit'&&['SECRET','OTHER'].includes(k)))return invoiceSheet(k);return
 case 'offer':case 'pending':{const bill=k?p.bills.find(x=>x.id===k):p.bills[0];
 if(flow==='trade'&&p===seller&&!paid&&bill.key!=='PAY'){
  invoice=bill
  draw();return qr(sceneCode(bill),esc(bill.reason)+' · '+money(bill.sum),b('buyerScan','До сканера покупця','primary'))
 }
 return qr(bill,esc(bill.reason)+' · '+money(bill.sum),tag('Після оплати відкрийте «Сканер» і зчитайте квитанцію платника.')+b('mock:'+bill.id,'Демо · оплату отримано','row'))}
 case 'mock':settle('Верес',k);page='Гаманець';break
 case 'buy':{
 const x=pending
 pay(-x.sum,x.reason,'Кому · '+x.name);p.seen.push(x.id)
 const receipt={kind:'receipt',id:x.id,sum:x.sum,to:x.from}
 p.log[0].receipt=receipt;p.log[0].batch=x.id
 const content=flow==='trade'&&relay&&invoice?.id===x.id?invoice.secret:x.secret
 const secretDoc=x.key==='SECRET'&&content?log('doc',x.reason,content,{via:'Придбано · '+x.name,batch:x.id,unread:false}):null
 if(['MED','RAD','SUIT'].includes(x.key))p.items.push(x.key)
 log('scan','Рахунок · '+x.reason,x.name,{batch:x.id},false)
 if(flow==='trade'&&p===buyer&&invoice?.id===receipt.id){
  sceneReceipt=receipt;paid=true;transfer=''
  if(relay)finishTrade()
  page='Гаманець';trail.length=0;draw()
  return received?purchaseResult(secretDoc):action('showReceipt')
 }
 draw();return qr(receipt,'Квитанція для продавця',secretDoc?details(secretDoc):'')
 }
 case 'receipt':return qr(eventBy(k).receipt,'Квитанція')
 case 'manual':
 return presentSheet('manual','<label>Код з етикетки<input id="manualCode" autofocus enterkeyhint="go" maxlength="1200" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label>'+b('submitCode','Перевірити','primary'))
 case 'prevCode':case 'nextCode':example=(example+examples.length+(a==='nextCode'?1:-1))%examples.length;break
 case 'samples':if(demoScanner())return samples();return
 case 'shutter':if(demoScanner())return receive(examples[example]);return
 case 'scan':return receive(k)
 
 case 'notices':return notices()
 case 'read':p.alerts=p.alerts.filter(id=>p.offline&&eventBy(id)?.k==='hp');break
 case 'event':{
 const ev=eventBy(k)
 if(ev?.unread){ev.unread=false;save()}
 if(!p.closed&&p.alerts.includes(k)){forgetNotice(k);draw()}
 return detailSheet(details(ev,p.closed)+(!p.closed&&ev.receipt?b('receipt:'+k,'QR квитанції','row'):''),ev.k==='doc')
 }

 case 'edit':draft=structuredClone(layout());return editor()
 case 'flip':back[k]=!back[k];break

 case 'point':return actionSheet(title(points[k][0])+tag(['База Привида','База Х.І.М.І.К.','База Бандитів','База Вільних','Переправа','Торгівля',p.sensorRules?'Захист від викиду':'За правилами полігону потрібна база','Орієнтир','Орієнтир','Орієнтир'][k])+(+k<4?b('base:'+['ghost','chem','bandit','free'][k],'Демо · прибути','primary'):k==='6'?b('shelter','Демо · увійти','primary'):'')+b('mark:'+k,marked===+k?'Зняти позначку':'Позначити на мапі','row'))
 case 'zoom':return scaleMap(zoom+.5)
 case 'minus':return scaleMap(zoom-.5)
 case 'layers':return actionSheet(title('Шари мапи')+list(layers,(t,i)=>choiceRow('layer:'+i,sym(['layers','base','shelter','trade','quest'][i]),t,i===layer))+(tactical?gps.option():''))
 case 'checkUkraine':if(tactical)gps.toggle();break
 case 'layer':layer=+k;break
 case 'mark':marked=marked===+k?-1:+k;break
 case 'physical':return inputSheet(title('Фізична річ')+input('physical','Назва','',60)+b('addPhysical','Додати','primary'))
 case 'remove':return confirmSheet('Прибрати запис?',tag(esc(p.physical[+k]))+'<p>Запис зникне зі списку фізичних речей.</p>','removeItem:'+k,'Прибрати запис',true)
 case 'removeItem':p.physical.splice(+k,1);break
 case 'use':{
 const code=p.items[+k]
 if(!code||itemBlock(code))return toast('Стан не зміниться · річ збережено')
 const effect={MED:'Відновить до 25% здоров’я.',RAD:'Зменшить дозу на 20 відсоткових пунктів, але не нижче нуля.',SUIT:'Захист становитиме 20%.'}
 return confirmSheet(goods[code],tag(effect[code])+(code==='SUIT'?'':'<p>Після використання річ зникне зі спорядження.</p>'),'applyItem:'+k,code==='SUIT'?'Одягти':'Використати')
 }
 case 'applyItem':{
 const code=p.items[+k]
 if(!code||itemBlock(code))return toast('Стан не зміниться · річ збережено')
 const previous=itemValue(code)
 const [item]=p.items.splice(+k,1)
 if(item==='SUIT')p.suit=20
 if(item==='MED')p.hp=Math.min(100,p.hp+25)
 if(item==='RAD')p.rad=Math.max(0,p.rad-20)
 log('kit',goods[item],p.offline&&item!=='SUIT'?'Використано без зв’язку з датчиком':({MED:'Здоров’я',RAD:'Доза',SUIT:'Захист'})[item]+' '+previous+'% → '+itemValue(item)+'%');break
 }
 case 'sound':p.sound=!p.sound;break
 case 'die':return confirmSheet('Підтвердити загибель?',tag('Прогрес і речі збережуться.'),'dead','Мене вбили',true)
 case 'dead':die();break

 case 'end':return retirement()
 case 'archive':return actionSheet(title('Архів персонажів')+(list(archive,(r,i)=>b('old:'+i,'<span>'+esc(r.name)+tag('Записів · '+r.log.length)+'</span>›','row'))||tag('Поки немає записів')))
 case 'old':if(archive[k].time!=null)return detailSheet(legacy(archive[k]),true);return detailSheet(title(archive[k].name)+list(archive[k].log,e=>'<div class="archiveRecord">'+details(e,true)+'</div>'))
 case 'bonus':return moneySheet('Бонус майстра','bonus',p.bonus,tag('За досягнення «Дослідник»'),'bonusSave','Зберегти')
 case 'reset':return confirmSheet('Замінити поточний приклад?',tag('Поточні зміни в демо буде втрачено.'),'restore','Відновити приклад',true)
 case 'restore':fixture();selectLayout();page='Стан';running=false;role=0;break
 case 'run':running=!running;break
 case 'tick':tick(60);break
 case 'announce':
 if(p.active||p.storm)return toast('Викид уже запущено')
 return confirmSheet('Оголосити викид?',tag(p.sensorRules?'Через 5 хв почнеться опромінення. Захист на базі або в укритті.':'Через 2 хв персонажі поза базою загинуть.'),'storm','Оголосити викид',true)
 case 'storm':startStorm();page='Стан';break
 case 'reward':pay(500,'Доставка вантажу','Торговець Лис',true);break

 case 'rad':place('Радіація');radiate();page='Стан';break
 case 'safe':case 'shelter':place(a==='safe'?'':'Укриття');break
 case 'heal':{const was=p.hp;p.hp=Math.min(100,p.hp+25);if(p.hp!==was)log('hp','Лікування','Здоров’я '+was+'% → '+p.hp+'%');break}
 }
 draw()
}
let start,press,skip=false,slide
document.addEventListener('pointerdown',e=>{
 skip=false
 const row=e.target.closest('[data-swipe]')
 if(row&&e.isPrimary&&e.button===0){
  slide={row,id:e.pointerId,x:e.clientX,y:e.clientY}
  start=null;return
 }
 if(!e.target.closest('section')||modal.open||e.target.closest('.viewport,input,textarea,select'))return
 start=[e.clientX,e.clientY,e.target.closest('#bar,.tile,nav,.feed,.ticket')?.className||e.target.closest('#bar,nav')?.tagName,e.target.closest('[data-tile]')?.dataset.tile,e.target.closest('#bar,nav')?.id]
 if(e.target.closest('.tile,.status,.assignment'))press=setTimeout(()=>{skip=true;action('edit')},650)
})
document.onpointermove=e=>{
 if(slide&&slide.id===e.pointerId){
  const {row,x,y}=slide,dx=e.clientX-x
  if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(e.clientY-y)*1.5){
   row.setPointerCapture(e.pointerId)
   row.style.transform='translateX('+dx+'px)'
   row.style.opacity=Math.max(.25,1-Math.abs(dx)/row.offsetWidth)
  }
 }
 if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>10)clearTimeout(press)}
document.onpointercancel=()=>{
 if(slide){slide.row.style.transform='';slide.row.style.opacity='';slide=null}
 start=null;clearTimeout(press)
}
document.onpointerup=e=>{
 if(slide&&slide.id===e.pointerId){
  const {row,x,y}=slide,dx=Math.abs(e.clientX-x)
  document.onpointercancel()
  if(dx>10)skip=true
  if(dx>56&&dx>Math.abs(e.clientY-y)*1.5)action('ack:'+row.dataset.swipe)
  return
 }
 clearTimeout(press);if(!start)return
 const dx=e.clientX-start[0],dy=e.clientY-start[1],[,,area,key,bar]=start;start=null
 if(skip||modal.open||p.dead||p.ended||p.closed||!p.started)return
 if(bar==='bar'&&dy>55&&dy>Math.abs(dx)*1.5){skip=true;return action('notices')}
 const nav=dock()
 if(area==='NAV'&&dy< -55&&-dy>Math.abs(dx)*1.5){skip=true;return go('Модулі')}
 if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*2&&!modal.open&&!p.dead&&!p.ended&&!p.closed){skip=true
 if(key&&key!=='goal'){
  const size=layout().sizes[key]
  return !twoFaces(key,size)||size===3?undefined:action('flip:'+key)
 }
 if(area==='NAV')return go(nav[(Math.max(0,nav.indexOf(page))+(dx<0?1:nav.length-1))%nav.length])
 if(page==='Сканер'&&demoScanner()&&e.target.closest('article'))return action(dx<0?'nextCode':'prevCode')
 if(!nav.includes(page)){if(dx>0&&trail.length)dismiss();return}
 go(nav[(Math.max(0,nav.indexOf(page))+(dx<0?1:nav.length-1))%nav.length])}
}
document.onclick=e=>{
 if(skip&&e.detail){skip=false;return}
 const cmd=e.target.closest('[data-do]')?.dataset.do
 if(!cmd)return
 if(p.sound&&window.AudioContext){sound??=new AudioContext();const o=sound.createOscillator(),g=sound.createGain();g.gain.value=.025;o.connect(g).connect(sound.destination);o.start();o.stop(sound.currentTime+.035)}
 action(cmd)
}
document.onkeydown=e=>{
 if(e.key==='Enter'&&e.target.matches('.moneyForm input')){
  e.preventDefault()
  if(e.target.id==='price')$('#reason').focus()
  else e.target.blur()
  return
 }
 if(e.key==='Enter'&&e.target.id==='manualCode'){e.preventDefault();return action('submitCode')}
 if(e.key==='Escape'){e.preventDefault();dismiss()}
 if(e.key==='Tab'&&modal.open){
 const nodes=[...modal.querySelectorAll('button,input,select,textarea,a[href]')].filter(el=>el.offsetWidth&&!el.disabled)
 if(document.activeElement===(e.shiftKey?nodes[0]:nodes.at(-1))){
 e.preventDefault();(e.shiftKey?nodes.at(-1):nodes[0]).focus()
 }
 }
}
document.onvisibilitychange=()=>{if(document.hidden&&$('#capture')){
 cam++;stream?.getTracks().forEach(t=>t.stop());stream=null
 if($('#portrait'))$('#capture').remove()
 else close()
 }}
let lastTick=Date.now()
setInterval(()=>{
 const now=Date.now(),seconds=Math.floor((now-lastTick)/1000)
 if(!running){lastTick=now;return}
 if(seconds<1)return
 lastTick+=seconds*1000
 const wasDead=p.dead,stage=wasDead&&deathStage(),before=p.log.length,prior=signal()
 tick(Math.min(seconds,86400))
 if(wasDead!==p.dead){close();screen.scrollTop=0;draw();return}
 if(p.dead&&stage===deathStage()){
  updateRevival();save()
  $('#sim small').textContent='СЕКТОР 07 / '+clock(p.clock)
  return
 }
 if(p.dead||before!==p.log.length||prior!==signal()){
 if(!modal.open&&page!=='Торгівля'&&(p.dead||before!==p.log.length))draw()
 else {
  const live=$('.live')
  if(live)live.outerHTML=alertsView()
 if(modal.open&&modal.classList.contains('notificationOverlay')&&before!==p.log.length)refreshCenter()
  if(modal.open&&$('#now'))$('#now').textContent=signal()||'Без загроз'
  save()
 }
 }else if(p.clock%10===0)save()
 $('#sim small').textContent='СЕКТОР 07 / '+clock(p.clock)
},1000)
draw()

if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>toast('Офлайн-кеш недоступний'))




const tapeInk=document.querySelector('.callsignTape span')
new ResizeObserver(()=>{
 if(tapeInk.offsetWidth)tapeInk.style.setProperty('--fit',Math.min(1,.9*tapeInk.parentElement.clientWidth/tapeInk.offsetWidth))
}).observe(tapeInk)
