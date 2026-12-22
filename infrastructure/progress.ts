import {empty,type Run} from '../domain/pilot.ts'

const key=(id:string)=>'mars.pilot.'+id.toLowerCase()
export function restore(id:string):Run{
  try{
    const raw=JSON.parse(localStorage.getItem(key(id))||'null')
    if(!raw)return empty
    const r=raw.version===1||raw.version===undefined?raw:null
    if(!r||typeof r.call!=='string'||![0,1,2,3,4].includes(r.team)||
      ![0,1,2].includes(r.phase)||typeof r.finished!=='boolean')return empty
    const flag=(value:unknown)=>value===true
    return {...(typeof r.session==='string'?{session:r.session}:{}),call:r.call,team:r.team,phase:r.phase,finished:r.finished,brief:flag(r.brief),
      reported:flag(r.reported),receivedFirst:flag(r.receivedFirst),receivedSecond:flag(r.receivedSecond)}
  }catch{return empty}
}
export function persist(id:string,run:Run){
  localStorage.setItem(key(id),JSON.stringify({version:1,...run}))
}
export function clearSimulation(code:string,session='legacy'){
  for(const suffix of ['','.sandbox']){
    localStorage.removeItem('mars.simulation.'+code+'.'+session+suffix)
  }
}
