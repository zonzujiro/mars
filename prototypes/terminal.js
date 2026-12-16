// Source rectangles on the approved 1536 × 1024 boards. Each view has
// a housing, a glass aperture and (where present) a physical keypad.
const boardData={}
const plateUrls={}
const tooling={
 ghost:{
  p:[[10,12,526,978],[49,103,453,802]],
  l:[[560,190,969,637],[612,257,858,493]],
  art:[66,264,416,306], photos:[[801,417,200,85],[801,516,200,86],[800,654,201,78]]},
 chem:{
  p:[[9,6,533,1004],[74,111,403,715],[66,847,418,109]],
  l:[[553,179,973,667],[623,265,710,497],[1352,265,126,509]],
  art:[93,349,361,384],photos:[[691,443,136,67],[683,530,151,57],[701,668,137,63]]},
 free:{
  p:[[12,8,510,996],[66,132,413,691],[57,855,423,106]],
  l:[[527,203,988,651],[607,289,740,481],[1368,282,118,501]],
  art:[82,254,380,341],photos:[[1094,483,191,55],[1091,550,191,58],[1097,694,196,60]]},
 bandit:{
  p:[[13,12,510,985],[62,122,414,689],[55,831,429,113]],
  l:[[548,186,979,652],[667,247,682,524],[1362,259,119,505]],
  art:[85,284,378,255],photos:[[711,438,195,67],[711,526,195,64],[711,683,195,75]]}
}
function imageWindow(el,[x,y,w,h]){
 el.style.backgroundSize=153600/w+'% '+102400/h+'%'
 el.style.backgroundPosition=100*x/(1536-w)+'% '+100*y/(1024-h)+'%'
}
function mountTerminal(d,inner){
 const spec=tooling[faction], stage=d.closest('.stage')
 if(boardData[faction]){
  if(!plateUrls[faction]){
   const bytes=Uint8Array.from(atob(boardData[faction]),c=>c.charCodeAt(0))
   plateUrls[faction]=URL.createObjectURL(new Blob([bytes],{type:'image/png'}))
  }
  stage.style.setProperty('--plate','url('+plateUrls[faction]+')')
 }
 d.classList.add('rig')
 const dock=d.querySelector('.dock'),grid=d.querySelector('.bodyGrid'),top=d.querySelector('.top')
 const patch=document.createElement('span')
 if(faction==='free'&&s.call.toUpperCase()!=='ХОРТ'){
  patch.className='tape'
  patch.textContent=s.call.toUpperCase()
  d.append(patch)
 }
 const blank=document.createElement('div')
 if(!dock&&spec.p[2]){
  blank.className='keyCover'
  blank.textContent='M.A.R.S.'
  d.append(blank)
 }
 const lcd=document.createElement('section')
 lcd.className='glass'
 d.prepend(lcd)
 lcd.append(top,grid)
 grid.querySelector('.panorama').remove()
 grid.className='liveArea'
 inner.className='pageBody'
 top.innerHTML='<span>'+teams[s.team].toUpperCase()+'</span><strong>'+esc(s.call.toUpperCase())+'</strong><time class="pdaTime"></time>'
 pdaClock()
 if(dock){
  const labels={quest:'Накази',scan:'Скан',journal:'Журнал',modules:'Модулі'}
  for(const key of dock.children){
   const label=labels[key.dataset.a]||key.textContent
   key.setAttribute('aria-label',label)
   key.title=label
   key.lastChild.textContent=label
   if(['found','entry','linked'].includes(view)&&key.dataset.a==='journal')key.classList.add('on')
  }
 }
 if(view==='quest'){
  const action=inner.querySelector('[data-a=linked]')
  const story=inner.querySelector('p').textContent
  inner.innerHTML='<div class="missionArt"></div><div class="orders"><h1>Зникла зміна</h1><div class="objective">'+(s.scanned?'☑':'☐')+' Знайти рацію</div><div class="objective">'+(s.scanned?'☑':'☐')+' Зчитати мітку рації</div></div>'
  imageWindow(inner.querySelector('.missionArt'),spec.art)
  const detail=document.createElement('p')
  detail.className='brief'
  detail.textContent=story
  inner.querySelector('.orders').append(detail)
  if(action)inner.append(action)
  else if(!s.finished&&!s.scanned){
   inner.insertAdjacentHTML('beforeend',go('Сканер','scan'))
   inner.querySelector('.primary').prepend(dock.querySelector('[data-a=scan] svg').cloneNode(true))
  }
  else inner.insertAdjacentHTML('beforeend',go('Журнал','journal'))
 }
 if(['journal','found','linked'].includes(view)){
  const entries=[...inner.querySelectorAll('button.item')]
  const rest=[...inner.querySelectorAll('button:not(.item)')]
  const header=view==='journal'?'Польовий архів':view==='found'?'Рація · R-07':questLabel.shift
  const list=document.createElement('section')
  list.className='records'
  list.innerHTML='<h1>'+esc(header)+'</h1>'
  const groups=new Map()
  for(const row of entries){
   const f=s.files[Number(row.dataset.a.slice(5))]
   const title=linkFor(f)||(f[2]==='start'?'Вступ':'Зв’язок невідомий')
   if(!groups.has(title))groups.set(title,[])
   groups.get(title).push(row)
   row.querySelector('small').remove()
   const icon=row.querySelector('.icon')
   const mark={IMG:'M3 3H21V21H3ZM3 17L9 10L14 15L17 12L21 16',AUD:'M2 10V14M6 6V18M10 2V22M14 8V16M18 5V19M22 10V14',VID:'M2 5H15V19H2ZM15 10L22 6V18L15 14Z',TXT:'M4 2H15L20 7V22H4ZM8 11H16M8 15H16M8 19H13'}
   icon.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="'+(mark[f[0]]||mark.TXT)+'"/></svg>'
   const idx=['IMG','AUD','VID'].indexOf(f[0])
   if(idx>=0&&f[2]==='qr'&&!f[4]){
    const photo=document.createElement('i')
    photo.className='evidence'
    imageWindow(photo,spec.photos[idx])
    row.prepend(photo)
   }
   row.setAttribute('aria-label',f[1]+' · '+title)
  }
  for(const [title,rows] of groups){
   const label=document.createElement('h2')
   label.textContent=title
   list.append(label,...rows)
  }
  if(!entries.length)list.insertAdjacentHTML('beforeend','<p>Записів ще немає.</p>')
  const status=inner.querySelector('[role=status]')
  inner.replaceChildren(list,...rest)
  if(status)inner.prepend(status)
 }
 function position(){
  const land=stage.classList.contains('land')&&innerWidth>=560
  const [shell,screen,pad]=spec[land?'l':'p']
  imageWindow(d,shell)
  const [x,y,w,h]=shell
  function place(el,[a,b,c,e]){
   Object.assign(el.style,{left:100*(a-x)/w+'%',top:100*(b-y)/h+'%',width:100*c/w+'%',height:100*e/h+'%'})
  }
  const glass=[...screen]
  if(patch.isConnected)place(patch,land?[1212,212,180,57]:[262,55,150,66])
  if(blank.isConnected)place(blank,pad)
  const physical=pad&&dock&&!s.finished
  d.classList.toggle('hard',!!physical)
  if(dock){
   const axis=land?2:3
   const scale=land?d.clientWidth/w:d.clientHeight/h
   const keypad=[...(pad||glass)]
   if(!pad){
    keypad[axis]=(land?86:70)/scale
    if(land)glass[0]+=keypad[axis]
    else keypad[1]+=glass[3]-keypad[3]
    glass[axis]-=keypad[axis]
   }else if(keypad[axis]*scale<64){
    const extra=64/scale-keypad[axis]
    keypad[axis]+=extra
    keypad[axis-2]-=extra/2
   }
   const cross=land?3:2
   const crossScale=land?d.clientHeight/h:d.clientWidth/w
   const needed=dock.children.length*64/crossScale
   if(needed>keypad[cross]){
    keypad[cross-2]-=(needed-keypad[cross])/2
    keypad[cross]=needed
   }
   place(dock,keypad)
  }
  place(lcd,glass)
  d.classList.toggle('horizontal',land)
  d.classList.toggle('smallPanel',lcd.clientHeight<320)
  d.classList.toggle('tight',lcd.clientHeight<540||lcd.clientWidth<285)
  d.classList.toggle('micro',lcd.clientHeight<280)
 }
 position()
 fitObserver=new ResizeObserver(position)
 fitObserver.observe(d)
 fitObserver.observe(stage)
}
