import {useEffect,useRef,useState} from 'react'
import publicKey from './pack-key.json'
import {Transfer} from './transfer'

type Info={
  id:string,edition:number,title:string,mapCode:string,audioCode:string,decoys:string[],wrong:string,
  brief:string,steps:string[],mapTitle:string,audioTitle:string,mapText:string,audioText:string,hint:string,
  question:string,answer:string,choices:string[],correct:number,result:string,mapBytes:number
}
export type Game=Info & {map:string,audio:string}
type Package={bytes:ArrayBuffer,info:Info}
const active='mars.active-game'
const invalid='Пакет пошкоджено або версія несумісна.'
async function verify(bytes:ArrayBuffer):Promise<Package>{
  const fail=()=>{throw Error(invalid)}
  if(bytes.byteLength<80||bytes.byteLength>64*1024*1024)fail()
  const key=await crypto.subtle.importKey('jwk',publicKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,new Uint8Array(bytes,0,64),new Uint8Array(bytes,64)))fail()
  const text=new TextDecoder()
  if(text.decode(new Uint8Array(bytes,64,6))!=='MARS01')fail()
  const length=new DataView(bytes).getUint32(70)
  if(length>65536||length+74>=bytes.byteLength)fail()
  const info:Info=JSON.parse(text.decode(new Uint8Array(bytes,74,length)))
  const {id,edition,mapBytes,steps,choices,correct,decoys,mapCode,audioCode}=info
  const strings=[id,info.title,info.brief,info.wrong,info.mapTitle,info.audioTitle,info.mapText,info.audioText,info.hint,info.question,info.answer,info.result]
  if(strings.some(v=>typeof v!=='string'||!v.trim())||!/^([A-Z0-9]{2,12})$/.test(id)||id==='P1'||edition!==1)fail()
  if(![steps,choices,decoys].every(Array.isArray)||steps.length!==3||choices.length<2||
    !Number.isInteger(correct)||!choices[correct]||[...steps,...choices].some(v=>typeof v!=='string'||!v.trim()))fail()
  const codes=[mapCode,audioCode,...decoys]
  if(new Set(codes).size!==codes.length||codes.some(v=>typeof v!=='string'||!(/^[A-Z0-9]+$/).test(v)))fail()
  if(!Number.isSafeInteger(mapBytes)||mapBytes<8||74+length+mapBytes+3>=bytes.byteLength)fail()
  const view=new DataView(bytes),audio=74+length+mapBytes
  if(view.getUint32(74+length)!==0x89504e47||!(view.getUint32(audio)>>>8===0x494433||(view.getUint16(audio)&0xffe0)===0xffe0))fail()
  return {info,bytes}
}
function media({bytes,info}:Package):Game{
  const start=74+new DataView(bytes).getUint32(70)
  const file=new Blob([bytes])
  return {...info,map:URL.createObjectURL(file.slice(start,start+info.mapBytes,'image/png')),
    audio:URL.createObjectURL(file.slice(start+info.mapBytes,undefined,'audio/mpeg'))}
}
// Store one complete signed file per game. A failed write never replaces a good copy.
function library<T>(fn:(store:IDBObjectStore)=>IDBRequest<T>,write=false){
  return new Promise<T>((resolve,reject)=>{
    const open=indexedDB.open('mars.packages',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('files')
    open.onerror=()=>reject(open.error)
    open.onsuccess=()=>{
      const db=open.result
      const tx=db.transaction('files',write?'readwrite':'readonly')
      tx.onabort=()=>{db.close();reject(tx.error)}
      const req=fn(tx.objectStore('files'))
      tx.oncomplete=()=>{db.close();resolve(req.result)}
    }
  })
}
const load=async(id:string)=>{
  const p=await verify(await library(s=>s.get(id)))
  if(p.info.id!==id)throw Error(invalid)
  return p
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
    const keys=await library(s=>s.getAllKeys())
    const entries:Info[]=[]
    for(const id of keys)try{entries.push((await load(String(id))).info)}catch{}
    setList(entries)
  }
  useEffect(()=>{if(visible)refresh().catch(()=>setError('Сховище пакетів недоступне.'))},[visible])
  async function choose(id:string,file?:File){
    setBusy(true);setError('')
    try{
      let pack:Package|undefined
      if(file){
        if(file.size>64*1024*1024)throw Error(invalid)
        pack=await verify(await file.arrayBuffer())
        id=pack.info.id
        const prior=await library(s=>s.get(id))
        if(prior){
          const old=await verify(prior).catch(()=>null)
          if(old){
            const a=new Uint8Array(old.bytes),b=new Uint8Array(pack.bytes)
            if(a.length!==b.length||!a.subarray(64).every((v,i)=>b[i+64]===v))throw Error('Інша версія гри вже встановлена.')
          }
        }
        const data=pack.bytes
        await library(s=>s.put(data,id),true)
      }else if(id!=='P1')pack=await load(id)
      localStorage.setItem(active,id)
      select(pack?media(pack):null)
      show(false)
    }catch(e){
      setError(e instanceof Error&&[invalid,'Інша версія гри вже встановлена.'].includes(e.message)?e.message:'Не вдалося відкрити пакет. Перевірте файл і вільне місце.')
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
