function pdaClock(){
 const clock=document.querySelector('.pdaTime')
 if(clock)clock.textContent=new Date().toLocaleTimeString('uk-UA',{hour:'2-digit',minute:'2-digit'})
}
setInterval(pdaClock,10000)
function pda(){
 if(role!=='phone')return
 const d=document.querySelector('.device'),inner=d.querySelector('.inner'),grid=d.querySelector('.bodyGrid')
 d.classList.add('pda')
 const keys={quest:'M4 4H20V21H4ZM8 2H16V6H8ZM8 12L11 15L17 9',journal:'M3 6H10L12 8H21V20H3ZM4 6V4H11L13 6H19V8',scan:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M3 12H21',finish:'M6 22V3M6 4Q10 1 14 4T21 4V15Q17 18 14 15T6 15',profile:'M12 3A4 4 0 1 0 12 11A4 4 0 1 0 12 3M4 21V19Q4 14 12 14T20 19V21Z',progress:'M4 4V20H21M8 16V12M13 16V6M18 16V9'}
 const icons=k=>'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="'+keys[k]+'"/></svg>'
 for(const el of d.querySelectorAll('.dock button'))el.insertAdjacentHTML('afterbegin',icons(el.dataset.a))
 const top=d.querySelector('.top')
 top.innerHTML='<span class="unit">'+(s.joined?esc(s.call):'M.A.R.S.')+'</span><span class="pdaTime"></span><span class="status">'+(s.finished?'АРХІВ':'LOCAL')+' <i></i></span>'
 pdaClock()
 d.insertAdjacentHTML('afterbegin','<div class="bezel"><i></i><b>M.A.R.S. <span>PD–7</span></b><div class="vents"></div><em></em><i></i></div>')
 const left=grid.firstElementChild
 const radio='<svg viewBox="0 0 340 112" class="instrument" aria-hidden="true"><g fill="none" stroke="currentColor"><path opacity=".35" d="M1 55H339M170 0V112M115 12H225V101H115Z" stroke-dasharray="3 5"/><g stroke-width="1.5"><rect x="145" y="34" width="50" height="71" rx="4"/><path d="M150 34V6H154V34M165 33V28H174V33M181 33V25H190V33M142 48V61M142 69V75M153 43H187V57H153ZM153 66H187M153 71H187M153 76H187M153 81H187M153 86H187M153 91H187"/><path d="M134 35Q119 53 134 71M125 26Q102 53 125 80M115 17Q85 53 115 89M206 35Q221 53 206 71M215 26Q238 53 215 80M225 17Q255 53 225 89"/><path d="M5 52h16l5 -8 5 17 7 -27 5 43 7 -60 7 76 5 -55 6 25 6 -15 6 4h13M247 52h12l6 -8 5 17 7 -27 5 43 7 -60 7 76 5 -55 6 25 6 -15 6 4h16"/></g></g></svg>'
 const seal='<svg class="instrument" viewBox="0 0 340 112" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="170" cy="56" r="48" stroke-dasharray="2 4"/><circle cx="170" cy="56" r="41"/><path d="M132 56H60M208 56H280M149 45V34H160M180 34H191V45M191 67V78H180M160 78H149V67M144 56H196"/><path d="M159 43h7v7h-7zM174 43h7v7h-7zM159 62h7v7h-7zM174 62h7v7h-7z"/></g></svg>'
 const title=left.querySelector('h1')?.textContent||s.title
 const factionName=s.team==null?'ТЕРМІНАЛ':teams[s.team]
 if(!['entry','found','scan'].includes(view)){
  left.className='readout'
  left.innerHTML='<div class="channel"><b>'+factionName+'</b><span>SECTOR / 07</span></div>'+(view==='quest'?radio:seal)+'<div class="subject">'+esc(title)+'</div>'
 }
 if(view==='register'&&s.team==null){
  inner.querySelector('h1').textContent='Вхід у систему'
  inner.querySelector('p').textContent='Введіть позивний і зчитайте перепустку.'
 }
 if(view==='quest')inner.querySelector('.eyebrow').textContent=s.scanned?'✓ ЗАПИС ВІДКРИТО':s.finished?'АРХІВ':'● АКТИВНЕ ЗАВДАННЯ'
 if(s.team!=null&&['entry','found','scan'].includes(view))inner.insertAdjacentHTML('afterbegin','<div class="channel">'+factionName+'</div>')
 if(!d.querySelector('.dock'))d.insertAdjacentHTML('beforeend','<div class="grip"><i></i><span>FIELD TERMINAL · 07</span><i></i></div>')
 if(phoneOnly){
  $('bar').innerHTML=''
  d.closest('.stage').insertAdjacentHTML('beforeend','<div class="utility">'+b('↻ Нова сесія','reset')+'</div>')
 }
}
