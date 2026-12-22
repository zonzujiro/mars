import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Capacitor} from '@capacitor/core'
import {Scanner} from './scanner'
import {Code,isLink} from './transfer'
import {Library,type Game} from './games'
import '@fontsource-variable/oswald'
import '@fontsource-variable/roboto-condensed'
import './prototypes/terminal.css'
import './pilot.css'

const factions=['М.А.Р.С.','Привид','Х.І.М.І.К.','Вільні','Бандити']
const skins=['neutral','ghost','chem','free','bandit']
const orders=['','Накази','Завдання','Завдання','Муткі']
const emblems=['','M3 20V10L8 4H16L21 10V20L17 17L13 20L9 17L5 20Z M7 10L10 12 M17 10L14 12','M8 3H16M10 3V10L3 20H21L14 10V3M7 15H17M11 17H13','M5 21H19M8 21L10 10H14L16 21M8 10H16V6L12 3L8 6ZM2 5L6 7M22 5L18 7M2 11L6 9M22 11L18 9','M3 5L21 19M21 5L3 19M4 9V4H9M15 4H20V9M4 15V20H9M15 20H20V15']
const icons={
 tasks:'M8 5H4V22H20V5H16M8 3H16V7H8ZM8 14L11 17L16 11',
 scan:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M2 12H22',
 journal:'M2 5H10L13 8H22V21H2ZM2 9H22',
 modules:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
 text:'M4 2H15L20 7V22H4ZM8 11H16M8 15H16M8 19H13',
 photo:'M3 3H21V21H3ZM3 17L9 10L14 15L17 12L21 16'
}
function icon(path:string){
  return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={path}/></svg>
}
function Clock(){
  const [now,tick]=useState(new Date())
  useEffect(()=>{const id=setInterval(()=>tick(new Date()),15000);return ()=>clearInterval(id)},[])
  return <time>{now.toLocaleTimeString('uk-UA',{hour:'2-digit',minute:'2-digit'})}</time>
}
const empty={call:'',team:0,phase:0,finished:false,brief:false,reported:false,receivedFirst:false,receivedSecond:false}
type Run=typeof empty
function restore(key:string):Run{
  try {
    const r=JSON.parse(localStorage.getItem(key)||'null')
    if(r && typeof r.call==='string' && Number.isInteger(r.team) && factions[r.team]
      && [0,1,2].includes(r.phase) && typeof r.finished==='boolean')return r
  } catch {}
  return empty
}

const native=Capacitor.isNativePlatform()
function App({game,library}:{game:Game|null,library:(offer?:string)=>void}){
  const code=game?.id??'P1'
  const key='mars.pilot.'+code.toLowerCase()
  const [run,setRun]=useState(()=>restore(key))
  const [answer,setAnswer]=useState('')
  const [call,setCall]=useState('')
  const [page,show]=useState('quest')
  const [back,returnTo]=useState('quest')
  const [size,resize]=useState([innerWidth,innerHeight])
  useEffect(()=>{
    const update=()=>resize([innerWidth,innerHeight])
    window.addEventListener('resize',update)
    return ()=>window.removeEventListener('resize',update)
  },[])
  const [notice,message]=useState('')
  const [offline,status]=useState(native?'APK · Офлайн':'Перевірка офлайн-доступу…')
  const {team,phase,finished}=run
  const [sharing,share]=useState('')
  const documentCode=(item:string)=>'MARS:DOC:1:'+code+':'+(item==='radio'?'A':'B')
  useEffect(()=>{
    if(native)return
    if(!import.meta.env.PROD||!navigator.serviceWorker){status('Лише онлайн');return}
    navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready)
      .then(()=>status('Готово офлайн')).catch(()=>status('Офлайн недоступний'))
  },[])
  function go(p:string){message('');show(p)}
  function save(r:Run,p:string){
    try{localStorage.setItem(key,JSON.stringify(r))}
    catch{message('Немає доступу до сховища. Прогрес не збережено.');return}
    setRun(r);go(p)
  }
  function read(value:string){
    if(isLink(value.trim()))return library(value.trim())
    const id=value.trim().toUpperCase()
    if(finished)return
    if(!team){
      const pass=new RegExp('^MARS-'+code+'-PASS-([1-4])$').exec(id)
      if(!pass||!call.trim())return message('Потрібна перепустка '+code+'.')
      return save({...empty,team:Number(pass[1]),call:call.trim()},'quest')
    }
    returnTo('quest')
    if(id.startsWith('MARS:DOC:')){
      if(id===documentCode('radio')){
        returnTo('journal')
        return save({...run,receivedFirst:true},'radio')
      }
      if(id===documentCode('post')&&phase>0){
        returnTo('journal')
        return save({...run,receivedSecond:true},'post')
      }
      return message('Інша гра або ще не виконано умови доступу.')
    }
    const prefix='MARS-'+code+'-'
    if(id===prefix+(game?.mapCode??'R07'))return save({...run,phase:Math.max(1,phase)},'radio')
    if(id===prefix+(game?.audioCode??'POST')&&phase)return save({...run,phase:2},'post')
    if(game&&phase&&game.decoys.some(d=>id===prefix+d))return message(game.wrong)
    message('Мітка недоступна. Перевірте поточне завдання.')
  }
  const task=orders[team]
  const skin=skins[team]
  const horizontal=size[0]>size[1]&&size[0]>=500
  const view=!team&&page!=='scan'?'register':page
  const label=(game?run.reported:phase===2)?'✓ Виконано':finished?'Не завершено':'Активне'
  const title=game?.title??'Зникла зміна'
  const intro='Вступ до гри'
  const radio=game?.mapTitle??'Останній сеанс'
  const photo=game?.audioTitle??'Фото з поста'
  const firstType=game?'Карта':'Текст · R-07'
  const secondType=game?'Аудіо':'Зображення · Пост'
  const received=(view==='radio'&&!phase)||(view==='post'&&phase<2)
  const shareButton=(view==='radio'||view==='post')&&!finished&&<><button onClick={()=>{share(view);go('share')}}>Поділитися за QR</button>
    {received&&<small>Від гравця · Для завдання зчитайте оригінальну мітку.</small>}</>
  const report=game&&phase===2&&!run.reported&&!finished&&<button className="primary" onClick={()=>go('report')}>Скласти донесення</button>
  const art=<img className="fieldArt" src={'/'+skin+'-art.png'} alt=""/>
  const open=(dest:string)=>{
    returnTo(page)
    if(dest==='brief'&&!run.brief)save({...run,brief:true},dest)
    else go(dest)
  }
  const item=(dest:string,name:string,subtitle:string)=>
    <button className="item" onClick={()=>open(dest)}>
      {dest==='post'&&!game&&<img className="evidence" src="/post.png" alt=""/>}
      {icon(dest==='post'?(game?'M2 10V14M6 6V18M10 2V22M14 8V16M18 5V19M22 10V14':icons.photo):dest==='radio'&&game?icons.photo:icons.text)}
      <span>{name}<small>{subtitle}</small></span>›
    </button>
  const active=['quest','tasks'].includes(page)?'tasks':['radio','post','brief'].includes(page)?'journal':page
  const dock=(dest:'tasks'|'scan'|'journal'|'modules',name:string)=>
    <button data-a={dest} className={active===dest?'on':''} aria-pressed={active===dest}
      onClick={()=>go(dest)}>{icon(icons[dest])}{name}</button>
  const questFiles=<div className="orderFiles">
    <h2>{phase?'Відкриті матеріали':'Інструктаж'}</h2>
    {phase===0&&item('brief',intro,run.brief?'Прочитано':'Текст')}
    {(phase>0||run.receivedFirst)&&item('radio',radio,phase?firstType:'Від гравця')}
    {(phase===2||run.receivedSecond)&&item('post',photo,phase===2?secondType:'Від гравця')}
    {report}
  </div>
  const reset=()=>{setCall('');save(finished?empty:{...run,finished:true},'journal')}
  const stageClass=['device pda rig',horizontal?'horizontal':'',size[1]<650||size[0]<360?'tight':'',size[1]<390?'smallPanel':''].join(' ')
  return <main className={'stage '+skin}>
    <div className={stageClass} data-view={view}>
      <div aria-hidden="true" className="rim" style={{width:horizontal?size[1]:size[0],height:horizontal?size[0]:size[1]}}>
        {['','-left','-right','-foot'].map((part,i)=><i key={part} style={{backgroundImage:'url(/'+skin+part+'.png)'}}>
          {team===3&&!i&&run.call.toUpperCase()!=='ХОРТ'&&<b>{run.call}</b>}
        </i>)}
      </div>
      <section className="glass">
        {!!team&&<header className="top">{icon(emblems[team])}<span>{factions[team]}</span><strong>{run.call}</strong><Clock/></header>}
        <div className="liveArea" key={view}>
          <div className={'pageBody '+(view==='register'?'onboard':view==='tasks'?'orderList':view==='quest'?'orderDetail':'')}>
            {notice&&<p role="alert">{notice}</p>}
            {view==='register'?<>
              <div className="missionArt">{art}</div><h1>Вхід у сектор</h1>
              <label>Позивний<input value={call} maxLength={24} onChange={e=>setCall(e.target.value)} placeholder="Наприклад, Хорт"/></label>
              <button className="primary" disabled={!call.trim()} onClick={()=>go('scan')}>{icon(icons.scan)} Сканувати QR</button>
              <small>{code} · {game?.title??'Тиша в ефірі'} · {offline}</small>
              <button onClick={()=>library()}>Пакети ігор</button>
            </>:view==='scan'?<>
              <h1>{team?'Ігрова мітка':'Перепустка організатора'}</h1>
              <Scanner read={read}/>
              <button onClick={()=>go('quest')}>Назад</button>
            </>:view==='tasks'?<>
              <h1>{task}</h1>
              <button className="orderCard" onClick={()=>go('quest')}>{art}
                <span><small>{label}</small>{title}{phase>0&&<em>Відкрито · {radio}{phase===2?' · '+photo:''}</em>}</span>›</button>
              <button className="orderCard" onClick={()=>open('brief')}>{icon(icons.text)}<span><small>{run.brief?'Прочитано':'До перегляду'}</small>Інструктаж</span>›</button>
            </>:view==='quest'?<>
              <div className="orders"><h1>{title}</h1><small>{label} · Сектор 07</small>
                <div className="objective">{game?(run.reported?game.result:finished?'Розслідування закрито.':game.steps[phase]):phase===2?'Зв’язок відновлено.':phase?'Зчитайте мітку на посту.':'Знайдіть рацію в черговій кімнаті. Зчитайте її мітку.'}</div>
              </div>
              <div className="missionArt">{art}</div>{questFiles}
            </>:view==='report'&&game&&report?<><h1>Донесення · {code}</h1>
              <label>{game.question}<input value={answer} onChange={e=>setAnswer(e.target.value)} placeholder="Ваша відповідь"/></label>
              <p>Що передасте черговому?</p>
              {game.choices.map((v,i)=><button key={i} onClick={()=>{
                if(answer.trim()!==game.answer)return message('Звірте відповідь із записом.')
                if(i!==game.correct)return message('Відокремте свідчення від припущень.')
                save({...run,reported:true},'quest')
              }}>{v}</button>)}
              <button onClick={()=>go('post')}>До запису</button>
            </>:view==='share'?<>
              <h1>{sharing==='radio'?radio:photo}</h1>
              <Code value={documentCode(sharing)}/>
              <p>Інший гравець відкриває «Сканер» у грі {code}. Передається лише цей матеріал.</p>
              <button onClick={()=>go(sharing)}>Назад</button>
            </>:view==='journal'?<div className="records">
              <h1>Польовий архів</h1>
              <section className="scanLibrary"><h2>Матеріали з QR-міток</h2>
                {phase===0&&!run.receivedFirst?<p>Поки немає знахідок.</p>:<><h3>{title}</h3>{item('radio',radio,phase?firstType:'Від гравця')}</>}
                {(phase===2||run.receivedSecond)&&item('post',photo,phase===2?secondType:'Від гравця')}
              </section>
              <section className="startLibrary"><h2>Матеріали на старті</h2>{item('brief',intro,run.brief?'Відкрито':'Нове')}</section>
              <button onClick={()=>go('finish')}>{finished?'Нова сесія':'Завершити гру'}</button>
            </div>:view==='finish'?<>
              <h1>{finished?'Стерти історію тесту?':'Завершити гру?'}</h1>
              <p>{finished?'Локальні записи цієї сесії буде видалено.':'Знахідки залишаться в журналі. Нові мітки більше не прийматимуться.'}</p>
              <button onClick={()=>go('journal')}>Назад</button><button onClick={reset}>{finished?'Стерти й почати знову':'Підтвердити завершення'}</button>
            </>:view==='modules'?<div className="tools">
              <h1>Модулі</h1>
              <button onClick={()=>library()}>Пакети ігор</button>
              <div className="toolsGrid">
                <button onClick={()=>go('device')}>{icon(icons.modules)} Мій КПК</button>
                <button onClick={()=>go('boot')}>{icon('M6 3L21 12L6 21Z')} Запуск</button>
                <button disabled>{icon('M2 5L9 2L15 5L22 2V19L15 22L9 19L2 22ZM9 2V19M15 5V22')} Мапа · пізніше</button>
                <button disabled>{icon('M7 7Q2 12 7 17M17 7Q22 12 17 17M4 4Q-4 12 4 20M20 4Q28 12 20 20')} Сигнали · пізніше</button>
              </div>
            </div>:view==='device'||view==='boot'?<>
              <h1>М.А.Р.С. / {code}</h1>
              {view==='boot'&&<div className="startup">{icon(emblems[team])}<div/></div>}
              <p>{offline} · {finished?'Гру завершено':game?.title??'Тиша в ефірі'}</p>
              <p>Тестова сесія. Прогрес зберігається лише на цьому пристрої.</p>
              <button onClick={()=>go('modules')}>До модулів</button>
            </>:game?<div className="caseReader">
              <small>{code} / {view==='radio'?firstType:view==='post'?secondType:'Текст'}</small>
              <h1>{view==='radio'?radio:view==='post'?photo:intro}</h1>
              {view==='radio'?<><p>{game.mapText}</p><div className="chart"><img src={game.map} alt={radio}/></div><small>Гортайте карту в обидва боки</small></>
                :view==='post'?<><p>{game.audioText}</p><audio controls preload="metadata" src={game.audio}/>
                  <details><summary>Текстова підказка для гри без звуку</summary><p>{game.hint}</p></details>{report}</>:<p>{game.brief}</p>}
              {shareButton}
              <button onClick={()=>go('quest')}>До завдання · {title}</button>
              {back!=='quest'&&<button onClick={()=>go(back)}>Назад</button>}
            </div>:<div className="reader">
              {view==='post'&&<img src="/post.png" alt="Пост у секторі 07"/>}
              <div><small>{view==='post'?'IMG / Пост':view==='radio'?'TXT / R-07':'TXT / Інструктаж'}</small>
              <h1>{view==='post'?photo:view==='radio'?radio:intro}</h1>
              <p>{view==='post'?'Знімок отримано. Зв’язок із постом відновлено.':view==='radio'?'«Сьомий, озовися. Зміна на посту. Перевір журнал біля входу».':'Зв’язок обірвався. Знайдіть рацію в черговій кімнаті та зчитайте її мітку.'}</p>
              {shareButton}
              <button className="primary" onClick={()=>go('quest')}>До завдання · {title}</button>
              {back!=='quest'&&<button onClick={()=>go(back)}>Назад</button>}</div>
            </div>}
          </div>
        </div>
      </section>
      {!!team&&<nav className="dock">{dock('tasks',task)}{!finished&&dock('scan','Сканер')}{dock('journal','Журнал')}{dock('modules','Модулі')}</nav>}
    </div>
  </main>
}
createRoot(document.getElementById('root')!).render(<Library>{(game,open)=><App key={game?.id??'P1'} game={game} library={open}/>}</Library>)
