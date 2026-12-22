export type Info={
  id:string,edition:number,title:string,mapCode:string,audioCode:string,decoys:string[],wrong:string,
  brief:string,steps:string[],mapTitle:string,audioTitle:string,mapText:string,audioText:string,hint:string,
  question:string,answer:string,choices:string[],correct:number,result:string,mapBytes:number
}
export const maxBytes=64*1024*1024
export const invalid='Пакет пошкоджено або версія несумісна.'

// Both the publisher and reader pass the complete envelope, including 64 signature bytes.
export function decode(bytes:ArrayBuffer){
  const fail=()=>{throw Error(invalid)}
  if(bytes.byteLength<80||bytes.byteLength>maxBytes)fail()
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
  return {...info,answer:info.answer.trim()}
}
