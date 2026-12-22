import {useEffect,useRef,useState} from 'react'
import QRCode from 'qrcode'
import {deflateSync,inflateSync,strFromU8,strToU8} from 'fflate'
import {Scanner} from './scanner'

export function Code({value}:{value:string}){
  const [image,set]=useState('')
  useEffect(()=>{
    let active=true
    QRCode.toDataURL(value,{width:960,margin:4,errorCorrectionLevel:'M'})
      .then(x=>{if(active)set(x)}).catch(()=>{if(active)set('error')})
    return ()=>{active=false}
  },[value])
  if(image==='error')return <p>Не вдалося сформувати QR.</p>
  return image?<img className="transferCode" alt="QR для передачі" src={image}/>:<p>Підготовка QR…</p>
}

const prefix='MARS:LINK:1:'
export const isLink=(value:string)=>value.startsWith(prefix)
const limit=64*1024*1024
async function signal(pc:RTCPeerConnection,type:'offer'|'answer',nonce:string){
  await pc.setLocalDescription(type==='offer'?await pc.createOffer():await pc.createAnswer())
  if(pc.iceGatheringState!=='complete')await new Promise<void>(resolve=>{
    const timeout=setTimeout(resolve,3500)
    pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timeout);resolve()}}
  })
  const sdp=pc.localDescription?.sdp
  if(!sdp?.includes('a=candidate:'))throw Error()
  return prefix+btoa(String.fromCharCode(...deflateSync(strToU8(JSON.stringify({type,sdp,nonce})))))
}
function parse(value:string,type:'offer'|'answer'){
  if(!value.startsWith(prefix)||value.length>3000)throw Error()
  const decoded=inflateSync(Uint8Array.from(atob(value.slice(prefix.length)),c=>c.charCodeAt(0)),{out:new Uint8Array(16384)})
  const data=JSON.parse(strFromU8(decoded))
  if(data.type!==type||typeof data.sdp!=='string'||!data.sdp.includes('m=application ')||
    /m=(audio|video) /.test(data.sdp)||!/^\w{32}$/.test(data.nonce))throw Error()
  return data
}

type Props={send?:ArrayBuffer,offer?:string,receive:(file:File)=>void,close:()=>void}
export function Transfer({send,offer,receive,close}:Props){
  const [qr,display]=useState('')
  const [scan,camera]=useState(!send&&!offer)
  const [error,fail]=useState('')
  const [progress,set]=useState('')
  const peer=useRef<RTCPeerConnection|null>(null)
  const session=useRef('')
  const locked=useRef(false)
  const timeout=useRef<number>(0)
  const done=useRef(false)
  function stop(){
    clearTimeout(timeout.current)
    const p=peer.current
    peer.current=null
    p?.close()
  }
  function broken(){
    if(!peer.current||done.current)return
    stop()
    fail('Немає з’єднання. Перевірте спільну Wi-Fi мережу або точку доступу. Спробуйте ще раз.')
  }
  function watchdog(ms=30000){
    clearTimeout(timeout.current)
    timeout.current=window.setTimeout(broken,ms)
  }
  useEffect(()=>{
    let pc:RTCPeerConnection
    try{pc=new RTCPeerConnection({iceServers:[]})}
    catch{fail('Цей браузер не підтримує локальну передачу.');return}
    peer.current=pc
    pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')broken()}
    if(send){
      session.current=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
      const dc=pc.createDataChannel('mars')
      let offset=0
      dc.bufferedAmountLowThreshold=65536
      const pump=()=>{
        if(dc.readyState!=='open')return
        try{
          watchdog()
          while(offset<send.byteLength&&dc.bufferedAmount<262144){
            const end=Math.min(offset+16384,send.byteLength)
            dc.send(send.slice(offset,end))
            offset=end
          }
          set('Передача · '+Math.floor(offset*100/send.byteLength)+'%')
        }catch{broken()}
      }
      dc.onopen=()=>{dc.send(String(send.byteLength));pump()}
      dc.onbufferedamountlow=pump
      dc.onmessage=e=>{if(e.data==='received'&&offset===send.byteLength){done.current=true;stop();set('Файл передано. Перевірте встановлення на другому телефоні.')}}
      dc.onerror=broken
      signal(pc,'offer',session.current).then(x=>{if(peer.current)display(x)}).catch(broken)
    }else{
      pc.ondatachannel=e=>{
        pc.ondatachannel=null
        const dc=e.channel
        dc.binaryType='arraybuffer'
        const chunks:ArrayBuffer[]=[]
        let total=0,count=0
        dc.onmessage=event=>{
          if(done.current||!peer.current)return
          watchdog()
          const data=event.data
          if(!total){
            if(typeof data!=='string'||!/^\d{1,8}$/.test(data)||+data<80||+data>limit)return broken()
            total=+data
            return
          }
          if(!(data instanceof ArrayBuffer)||!data.byteLength||count+data.byteLength>total||chunks.length>=4096)return broken()
          count+=data.byteLength
          chunks.push(data)
          set('Отримання · '+Math.floor(count*100/total)+'%')
          if(count===total){
            done.current=true
            clearTimeout(timeout.current)
            dc.send('received')
            set('Перевірка підпису…')
            timeout.current=window.setTimeout(()=>receive(new File(chunks,'game.mars')),250)
          }
        }
        dc.onerror=broken
      }
    }
    if(offer)void read(offer)
    return stop
  },[])
  async function read(value:string){
    const pc=peer.current
    if(!pc||locked.current)return
    let data
    try{data=parse(value,send?'answer':'offer')
      if(send&&session.current!==data.nonce)throw Error()
    }catch{camera(true);fail('Потрібен QR з іншого телефона для цієї передачі.');return}
    locked.current=true
    fail('');camera(false);display('');set('З’єднання…')
    watchdog(send?30000:120000)
    try{
      await pc.setRemoteDescription({type:data.type,sdp:data.sdp})
      if(!send){
        const answer=await signal(pc,'answer',data.nonce)
        if(!done.current&&pc.connectionState!=='connected'){display(answer);set('')}
      }
    }catch{broken()}
  }
  return <section className="transfer">
    <h2>{send?'Передати гру':'Отримати гру'}</h2>
    {error&&<p role="alert">{error}</p>}
    {peer.current||!error?<>{scan?<><p>{send?'Зчитайте QR-відповідь одержувача.':'Зчитайте QR відправника. Обидва пристрої мають бути в одній мережі Wi-Fi.'}</p><Scanner read={read} manual={false}/></>
      :progress?<p role="status">{progress}</p>:qr?<><p>{send?'Покажіть код одержувачу в спільній мережі Wi-Fi.':'Покажіть цей QR відправнику. Не закривайте екран.'}</p><Code value={qr}/>
      {send&&<button className="import" onClick={()=>camera(true)}>Зчитати QR-відповідь</button>}</>:<p>Підготовка…</p>}</>:null}
    <button onClick={close}>{location.protocol==='file:'?'Новий сеанс':'До пакетів'}</button>
  </section>
}
