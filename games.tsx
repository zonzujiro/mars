import {useEffect,useRef,useState} from 'react'
import {Transfer} from './transfer'
import {invalid,type Info} from './contracts/package'
import {install,load,listGames,conflict,type Package} from './packages/files'
export type Game=Info & {map:string,audio:string}
const active='mars.active-game'
function media({bytes,info}:Package):Game{
  const start=74+new DataView(bytes).getUint32(70)
  const file=new Blob([bytes])
  return {...info,map:URL.createObjectURL(file.slice(start,start+info.mapBytes,'image/png')),
    audio:URL.createObjectURL(file.slice(start+info.mapBytes,undefined,'audio/mpeg'))}
}
export function Library({children}:{children:(game:Game|null,open:(offer?:string)=>void)=>React.ReactNode}){
  const [game,select]=useState<Game|null>(null)
  const [list,setList]=useState<Info[]>([])
  const [busy,setBusy]=useState(true)
  const [visible,show]=useState(false)
  const [error,setError]=useState('')
  const input=useRef<HTMLInputElement>(null)
  const [transfer,connect]=useState<ArrayBuffer|string|null>(null)
  useEffect(()=>()=>{if(game){URL.revokeObjectURL(game.map);URL.revokeObjectURL(game.audio)}},[game])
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
  if(transfer)return <main className="library"><div><Transfer
    send={typeof transfer==='string'?undefined:transfer}
    offer={typeof transfer==='string'&&transfer!=='receive'?transfer:undefined}
    receive={file=>{connect(null);choose('',file)}} close={()=>connect(null)}/></div></main>
  return <main className="library"><div>
    <small>M.A.R.S.　/　КПК</small><h1>Пакети ігор</h1>
    <p>Передавайте гру через спільну Wi-Fi мережу або точку доступу. Позивний і прогрес залишаються у вас.</p>
    {error&&<p role="alert">{error}</p>}
    <input hidden ref={input} type="file" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)choose('',f)}}/>
    <button disabled={busy} className="import" onClick={()=>connect('receive')}>{busy?'Перевірка…':'Отримати гру за QR'}</button>
    <button disabled={busy} onClick={()=>input.current?.click()}>Імпортувати .mars</button>
    <h2>На пристрої</h2>
    {[{id:'P1',title:'Тиша в ефірі'},...list].map(g=><div key={g.id} className="gameRow">
      <button disabled={busy} onClick={()=>choose(g.id)}>{g.id===(game?.id??'P1')?'✓ ':''}{g.id} · {g.title}</button>
      {g.id!=='P1'&&<button disabled={busy} onClick={async()=>{
        setBusy(true)
        try{connect((await load(g.id)).bytes)}catch{setError(invalid)}finally{setBusy(false)}
      }}>Передати</button>}</div>)}
    <button disabled={busy} onClick={()=>show(false)}>Назад</button>
  </div></main>
}
