import {useEffect,useState} from 'react'
import {Capacitor} from '@capacitor/core'
import {isLink} from '../contracts/link'
import type {Game} from '../packages/files'
import {interact,submitReport,finishOrReset,type Evidence,type Run} from '../domain/pilot'
import {openProgress} from '../infrastructure/progress'
export type Page='home'|'quest'|'scan'|'tasks'|'journal'|'brief'|'radio'|'post'|'report'|'share'|'modules'|'finish'|'boot'|'device'
const native=Capacitor.isNativePlatform()
export function usePilot({game,library}:{game:Game|null,library:(offer?:string)=>void}){
  const code=game?.id??'P1'
  const [progress]=useState(()=>openProgress(code))
  const [run,setRun]=useState(progress.initial)
  const [answer,setAnswer]=useState('')
  const [call,setCall]=useState('')
  const [page,show]=useState<Page>(run.team&&!run.finished?'home':'quest')
  const [back,returnTo]=useState<Page>('quest')
  const [notice,message]=useState(progress.unavailable?'Не вдалося прочитати прогрес. Перевірте сховище й перезавантажте КПК.':'')
  const [offline,status]=useState(native?'APK · Офлайн':'Перевірка офлайн-доступу…')
  const {team,phase,finished}=run
  const [sharing,share]=useState<Evidence>('radio')
  useEffect(()=>{
    if(native)return
    if(!import.meta.env.PROD||!navigator.serviceWorker){status('Лише онлайн');return}
    navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready)
      .then(()=>status('Готово офлайн')).catch(()=>status('Офлайн недоступний'))
  },[])
  function go(p:Page){message('');show(p)}
  function save(r:Run,p:Page){
    try{if(!progress.persist(r)){message('Прогрес недоступний або змінений. Перезавантажте КПК.');return}}
    catch{message('Немає доступу до сховища. Прогрес не збережено.');return}
    setRun(r);go(p);return true
  }
  function read(value:string){
    if(isLink(value.trim()))return library(value.trim())
    const result=interact(run,game,value,call)
    if('error' in result)return message(result.error)
    const {event}=result
    returnTo(event==='receivedFirst'||event==='receivedSecond'?'journal':'quest')
    save(event==='registered'?{...result.run,session:crypto.randomUUID()}:result.run,({registered:'home',foundFirst:'radio',foundSecond:'post',receivedFirst:'radio',receivedSecond:'post'} as const)[event])
  }
  const view=!team&&page!=='scan'?'register':page
  const label=(game?run.reported:phase===2)?'✓ Виконано':finished?'Не завершено':'Активне'
  const objective=game?(run.reported?game.result:finished?'Розслідування закрито.':game.steps[phase]):phase===2?'Зв’язок відновлено.':phase?'Зчитайте мітку на посту.':'Знайдіть рацію в черговій кімнаті. Зчитайте її мітку.'
  const title=game?.title??'Зникла зміна'
  const intro='Вступ до гри'
  const radio=game?.mapTitle??'Останній сеанс'
  const photo=game?.audioTitle??'Фото з поста'
  const firstType=game?'Карта':'Текст · R-07'
  const secondType=game?'Аудіо':'Зображення · Пост'
  const open=(dest:Page)=>{
    returnTo(page)
    if(dest==='brief'&&!run.brief)save({...run,brief:true},dest)
    else go(dest)
  }
  function reset(){
    if(save(finishOrReset(run),'journal')){
      setCall('');setAnswer('')
      if(run.finished&&!progress.clearSimulation(run.session))message('Не вдалося очистити дані попередньої симуляції.')
    }
  }
  function reportChoice(i:number){
    if(!game)return
    const result=submitReport(run,game,answer,i)
    if('error' in result)return message(result.error)
    save(result.run,'quest')
  }
  return {objective,game,library,code,run,answer,setAnswer,call,setCall,page,back,notice,offline,team,phase,finished,
    sharing,share,go,read,view,label,title,intro,radio,photo,firstType,secondType,open,reset,reportChoice}
}
export type Pilot=ReturnType<typeof usePilot>
