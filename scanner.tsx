import {useEffect,useRef,useState} from 'react'
import jsQR from 'jsqr'
export function Scanner({read,manual=true}:{read:(s:string)=>void,manual?:boolean}){
  const v=useRef<HTMLVideoElement>(null)
  const [error,setError]=useState('')
  const [attempt,retry]=useState(0)
  const current=useRef(read)
  current.current=read
  useEffect(()=>{
    let closed=false,stream:MediaStream|undefined,timer:number
    const video=v.current!
    const canvas=document.createElement('canvas')
    const ctx=canvas.getContext('2d',{willReadFrequently:true})!
    function stop(){
      closed=true
      clearTimeout(timer)
      stream?.getTracks().forEach(t=>t.stop())
      video.srcObject=null
    }
    function detect(){
      if(closed)return
      if(video.readyState>=2 && video.videoWidth){
        const size=Math.min(video.videoWidth,video.videoHeight)
        canvas.width=canvas.height=Math.min(600,size)
        ctx.drawImage(video,(video.videoWidth-size)/2,(video.videoHeight-size)/2,size,size,0,0,canvas.width,canvas.height)
        const {data,width,height}=ctx.getImageData(0,0,canvas.width,canvas.height)
        const hit=jsQR(data,width,height,{inversionAttempts:'dontInvert'})
        if(hit){current.current(hit.data);timer=window.setTimeout(detect,1200);return}
      }
      timer=window.setTimeout(detect,180)
    }
    async function start(){
      try{
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
        if(closed){stream.getTracks().forEach(t=>t.stop());return}
        video.srcObject=stream
        await video.play()
        detect()
      }catch{if(closed)return;stop();setError('Камера недоступна. Дозвольте доступ до камери.')}
    }
    function hide(){if(document.hidden){stop();setError('Камеру вимкнено. Відкрийте сканер знову.')}}
    document.addEventListener('visibilitychange',hide)
    start()
    return ()=>{stop();document.removeEventListener('visibilitychange',hide)}
  },[attempt])
  return <><div className="cameraFeed">{error?<><p>{error}</p><button type="button" onClick={()=>{setError('');retry(n=>n+1)}}>Повторити доступ</button></>:<video muted playsInline ref={v}/>}</div>
    {manual&&<form className="manualCode" onSubmit={e=>{e.preventDefault();read(String(new FormData(e.currentTarget).get('code')))}}><input name="code" aria-label="Код" placeholder="Код під QR" required autoComplete="off"/><button>Ввести</button></form>}</>
}
