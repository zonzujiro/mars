function pdaClock(){
 const clock=document.querySelector('.pdaTime')
 if(clock)clock.textContent=new Date().toLocaleTimeString('uk-UA',{hour:'2-digit',minute:'2-digit'})
}
setInterval(pdaClock,10000)
function horizon(){
 const trees=Array.from({length:96},(_,i)=>{
  const x=i*5,h=9+(i*37%29)+Math.max(0,65-x*.45)
  return '<use href="#fir" transform="translate('+x+' '+(200-h+Math.round(Math.sin(i*.2)*8))+') scale('+(h/50).toFixed(2)+')"/>'
 }).join('')
 return `<svg class="ridge" viewBox="0 0 460 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs><path id="fir" d="M0 0L-5 18H-3L-9 32H-6L-13 49H-2V65H2V49H13L6 32H9L3 18H5Z"/><linearGradient id="dawn" x2="0" y2="1"><stop stop-color="#172329"/><stop offset=".74" stop-color="currentColor"/></linearGradient></defs>
 <path fill="url(#dawn)" d="M0 0H460V220H0Z"/>
 <circle cx="322" cy="104" r="64" fill="currentColor"/>
 <path fill="#21343a" opacity=".38" d="M0 63L35 75 63 67 118 106 142 100 185 130 245 107 261 111 299 98 372 133 460 81V220H0Z"/>
 <path fill="#263537" d="M0 91L62 117 82 111 155 144 236 152 296 137 317 144 370 136 460 107V220H0Z"/>
 <g stroke="#10191c" fill="none"><path d="M209 190L353 64 455 170M353 50V12M340 72H366M336 107H370M329 152H377"/>
 <path stroke-width="3" d="M328 196L351 46H355L378 196M338 70H368M334 104H372M328 149H378"/>
 <path stroke-width="2" d="M348 70L364 104 337 149 378 190M358 70L342 104 369 149 328 190M349 45V29M357 45V29"/>
 <path d="M405 116Q422 121 460 92M405 120Q422 130 460 96M405 114V175M399 117H411" /></g>
 <circle cx="353" cy="13" r="3" fill="#ff704d"/>
 <g fill="#11191c">${trees}<path d="M0 198H460V220H0Z"/></g>
 </svg>`
}
function pda(){
 if(role!=='phone')return
 const d=document.querySelector('.device'),inner=d.querySelector('.inner'),left=d.querySelector('.bodyGrid').firstElementChild
 d.classList.add('pda')
 const keys={quest:'M5 4H19V21H5ZM9 2H15V6H9ZM8 13L11 16L16 10',journal:'M2 6H10L12 8H22V20H2ZM3 6V4H11L13 6H20V8',scan:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M3 12H21',profile:'M12 3A4 4 0 1 0 12 11A4 4 0 1 0 12 3M4 21Q4 14 12 14T20 21Z',progress:'M4 4V20H21M8 16V12M13 16V6M18 16V9'}
 d.querySelector('.dock [data-a=finish]')?.remove()
 if(s.saved){
  d.querySelector('.dock [data-a=quest]')?.remove()
  if(view==='journal')inner.insertAdjacentHTML('beforeend',b('Переглянути завдання','quest','wide'))
 }
 for(const el of d.querySelectorAll('.dock button')){
  el.insertAdjacentHTML('afterbegin','<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="'+keys[el.dataset.a]+'"/></svg>')
 }
 const top=d.querySelector('.top'),badge=top.querySelector('svg')?.outerHTML||''
 top.innerHTML=badge+'<strong>'+(s.joined?esc(s.call):'M.A.R.S.')+'</strong><span>'+(s.joined?teams[s.team]:'Польовий термінал')+'</span><time class="pdaTime"></time>'
 pdaClock()
 const story=view==='quest'
 left.className='panorama'
 left.innerHTML=horizon()+'<div><small>СЕКТОР 07</small><strong>'+esc(story?'Зникла зміна':s.title)+'</strong></div>'
 if(!story&&!['register','install','manual','receive'].includes(view))left.classList.add('compact')
 if(story){
  inner.querySelector('.station')?.remove()
  if(!s.finished)inner.querySelector('[data-a=scan]')?.remove()
 }
 if(phoneOnly){
  $('bar').innerHTML=''
  d.closest('.stage').insertAdjacentHTML('beforeend','<div class="utility"><button type="button" id="restartPreview">Нова сесія</button></div>')
  d.insertAdjacentHTML('beforeend','<dialog aria-label="Нова сесія"><p>Почати заново? Прогрес цієї демонстрації буде втрачено.</p><button autofocus id="resumePreview">Продовжити гру</button>'+b('Скинути прогрес','reset')+'</dialog>')
  const dialog=d.querySelector('dialog')
  $('restartPreview').onclick=()=>dialog.showModal()
  $('resumePreview').onclick=()=>dialog.close()
 }
}
