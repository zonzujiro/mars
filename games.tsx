import {Instrument} from './ui/Instrument'
import {icon,icons} from './ui/identity'
import {useEffect,useRef,useState} from 'react'
import {Transfer} from './transfer'
import {invalid,type Info} from './contracts/package'
import {install,load,listGames,conflict,media,releaseMedia,type Game,type Package} from './packages/files'
const active='mars.active-game'
export function Library({children}:{children:(game:Game|null,open:(offer?:string)=>void)=>React.ReactNode}){
  const [game,select]=useState<Game|null>(null)
  const [list,setList]=useState<Info[]>([])
  const [busy,setBusy]=useState(true)
  const [visible,show]=useState(false)
  const [error,setError]=useState('')
  const input=useRef<HTMLInputElement>(null)
  const [transfer,connect]=useState<ArrayBuffer|string|null>(null)
  useEffect(()=>()=>{if(game)releaseMedia(game)},[game])
  useEffect(()=>{
    (async()=>{
      const id=localStorage.getItem(active)
      if(id&&id!=='P1')select(media(await load(id)))
    })().catch(()=>{show(true);setError('Не вдалося відновити пакет. Виберіть гру або імпортуйте файл знову.')}).finally(()=>setBusy(false))
  },[])
  async function refresh(){
    setList(await listGames())
  }
  useEffect(()=>{if(visible)refresh().catch(()=>setError('Сховище пакетів недоступне.'))},[visible])
  async function choose(id:string,file?:File){
    setBusy(true);setError('')
    try{
      let pack:Package|undefined
      if(file){
        pack=await install(file)
        id=pack.info.id
      }else if(id!=='P1')pack=await load(id)
      localStorage.setItem(active,id)
      select(pack?media(pack):null)
      show(false)
    }catch(e){
      setError(e instanceof Error&&[invalid,conflict].includes(e.message)?e.message:'Не вдалося відкрити пакет. Перевірте файл і вільне місце.')
    }finally{setBusy(false)}
  }
  if(!visible&&!busy)return children(game,offer=>{setError('');if(offer)connect(offer);show(true)})
  if(!visible&&busy)return <Instrument view="loading"><p role="status">Завантаження КПК…</p></Instrument>
  if(transfer)return <Instrument view="transfer"><Transfer
    send={typeof transfer==='string'?undefined:transfer}
    offer={typeof transfer==='string'&&transfer!=='receive'?transfer:undefined}
    receive={file=>{connect(null);choose('',file)}} close={()=>connect(null)}/></Instrument>
  return <Instrument view="library"><div className="packages">
    <h1>Пакети ігор</h1>
    <p>Передавайте гру через спільну Wi-Fi мережу або точку доступу. Позивний і прогрес залишаються у вас.</p>
    {error&&<p role="alert">{error}</p>}
    <input hidden ref={input} type="file" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)choose('',f)}}/>
    <button disabled={busy} className="import" onClick={()=>connect('receive')}>{icon(icons.scan)}{busy?'Перевірка…':'Отримати гру за QR'}</button>
    <button disabled={busy} onClick={()=>input.current?.click()}>{icon(icons.journal)}Імпортувати .mars</button>
    <h2>На пристрої</h2>
    {[{id:'P1',title:'Тиша в ефірі'},...list].map(g=><div key={g.id} className="gameRow" data-selected={g.id===(game?.id??'P1')}>
      <button disabled={busy} aria-pressed={g.id===(game?.id??'P1')} onClick={()=>choose(g.id)}>{g.id===(game?.id??'P1')&&icon('M4 12L10 18L20 6')}{g.id} · {g.title}</button>
      {g.id!=='P1'&&<button disabled={busy} onClick={async()=>{
        setBusy(true)
        try{connect((await load(g.id)).bytes)}catch{setError(invalid)}finally{setBusy(false)}
      }}>Передати</button>}</div>)}
    <button disabled={busy} onClick={()=>show(false)}>Назад</button>
  </div></Instrument>
}
