import {Field} from './ui/Field'
import {useCallback,useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Library} from './games'
import type {Game} from './packages/files'
import '@fontsource-variable/oswald'
import '@fontsource-variable/roboto-condensed'
import './ui/terminal.css'
import './pilot.css'
import {canReport} from './domain/pilot'
import {usePilot,type Page} from './ui/usePilot'
import * as Screens from './ui/screens'
import {icon,icons,emblems,orders,factions,skins} from './ui/identity'
function Clock(){
  const [now,tick]=useState(new Date())
  useEffect(()=>{const id=setInterval(()=>tick(new Date()),15000);return ()=>clearInterval(id)},[])
  return <time>{now.toLocaleTimeString('uk-UA',{hour:'2-digit',minute:'2-digit'})}</time>
}
function App(props:{game:Game|null,library:(offer?:string)=>void}){
  const [fallback,setFallback]=useState(false)
  const failField=useCallback(()=>setFallback(true),[])
  const pilot=usePilot(props)
  const {game,page,notice,run,team,phase,finished,view,share,go,open,intro,radio,photo,firstType,secondType}=pilot
  const [size,resize]=useState([innerWidth,innerHeight])
  useEffect(()=>{
    const update=()=>resize([innerWidth,innerHeight])
    window.addEventListener('resize',update)
    return ()=>window.removeEventListener('resize',update)
  },[])
  const task=orders[team]
  const skin=skins[team]
  const horizontal=size[0]>size[1]&&size[0]>=500
  const received=(view==='radio'&&!phase)||(view==='post'&&phase<2)
  const shareButton=(view==='radio'||view==='post')&&!finished&&<><button onClick={()=>{share(view);go('share')}}>Поділитися за QR</button>
    {received&&<small>Від гравця · Для завдання зчитайте оригінальну мітку.</small>}</>
  const report=game&&canReport(run)&&<button className="primary" onClick={()=>go('report')}>Скласти донесення</button>
  const art=<img className="fieldArt" src={'/'+skin+'-art.png'} alt=""/>
  const item=(dest:Page,name:string,subtitle:string)=>
    <button className="item" onClick={()=>open(dest)}>
      {dest==='post'&&!game&&<img className="evidence" src="/post.png" alt=""/>}
      {icon(dest==='post'?(game?'M2 10V14M6 6V18M10 2V22M14 8V16M18 5V19M22 10V14':icons.photo):dest==='radio'&&game?icons.photo:icons.text)}
      <span>{name}<small>{subtitle}</small></span>›
    </button>
  const active=['home','quest','tasks'].includes(page)?'tasks':['radio','post','brief'].includes(page)?'journal':page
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
  const screen=
    view==='register'?<Screens.Register pilot={pilot} art={art}/>:
    view==='scan'?<Screens.Scan pilot={pilot}/>:
    view==='tasks'?<Screens.Tasks pilot={pilot} task={task} art={art}/>:
    (view==='quest'||view==='home')?<Screens.Quest pilot={pilot} art={art} questFiles={questFiles}/>:
    view==='report'&&report?<Screens.Report pilot={pilot}/>:
    view==='share'?<Screens.Share pilot={pilot}/>:
    view==='journal'?<Screens.Journal pilot={pilot} item={item}/>:
    view==='finish'?<Screens.Finish pilot={pilot}/>:
    view==='modules'?<Screens.Modules pilot={pilot}/>:
    view==='device'||view==='boot'?<Screens.Device pilot={pilot}/>:
    <Screens.Reader pilot={pilot} shareButton={shareButton} report={report}/>

  if(team&&!finished&&!fallback)return <Field pilot={pilot} onFailure={failField}>
    {notice&&<p role="alert">{notice}</p>}
    {screen}
  </Field>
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
            {fallback&&!!team&&!finished&&<div role="alert">
              Не вдалося відкрити панель КПК. Гра доступна в базовому режимі.
              <button onClick={()=>setFallback(false)}>Повторити запуск КПК</button>
            </div>}
            {notice&&<p role="alert">{notice}</p>}
            {screen}
          </div>
        </div>
      </section>
      {!!team&&<nav className="dock">{dock('tasks',task)}{!finished&&dock('scan','Сканер')}{dock('journal','Журнал')}{dock('modules','Модулі')}</nav>}
    </div>
  </main>
}
createRoot(document.getElementById('root')!).render(<Library>{(game,open)=><App key={game?.id??'P1'} game={game} library={open}/>}</Library>)
