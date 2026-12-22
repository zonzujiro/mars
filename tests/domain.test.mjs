import {test} from 'node:test'
import assert from 'node:assert/strict'
import {empty,interact,submitReport,finishOrReset} from '../domain/pilot.ts'
import {restore,persist} from '../infrastructure/progress.ts'

test('a received post is distinct from visiting it, including after repeats',()=>{
  const joined=interact(empty,null,'mars-p1-pass-4',' Test ').run
  assert.equal(joined.team,4)
  assert.equal(joined.call,'Test')
  assert.ok(interact(joined,null,'MARS:DOC:1:P1:B').error)
  const first=interact(joined,null,'MARS-P1-R07').run
  const received=interact(first,null,'MARS:DOC:1:P1:B').run
  assert.equal(received.phase,1)
  assert.equal(received.receivedSecond,true)
  assert.ok(interact(received,null,'MARS:DOC:1:T1:A').error)
  const complete=interact(received,null,'MARS-P1-POST').run
  assert.equal(complete.phase,2)
  assert.deepEqual(interact(complete,null,'MARS-P1-R07').run,complete)
  assert.ok(interact(finishOrReset(first),null,'MARS-P1-POST').error)
})

test('reports require both original scans and cannot be submitted twice',()=>{
  const game={answer:'123',correct:1}
  const run={...empty,team:2,phase:1,receivedSecond:true}
  const report=r=>submitReport(r,game,'123',1)
  assert.ok(report(run).error)
  const second={...run,phase:2}
  assert.ok(report(finishOrReset(second)).error)
  assert.ok(submitReport(second,game,'124',1).error)
  const result=report(second)
  assert.equal(result.run.reported,true)
  assert.ok(report(result.run).error)
})

test('legacy progress upgrades on save and remains isolated per game',()=>{
  const values=new Map([['mars.pilot.p1',JSON.stringify({team:3,call:'Test',phase:1,finished:false})]])
  const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)
  }})
  try{
    const run=restore('P1')
    assert.deepEqual(run,{...empty,team:3,call:'Test',phase:1})
    persist('P1',run)
    assert.equal(JSON.parse(values.get('mars.pilot.p1')).version,1)
    assert.deepEqual(restore('P1'),run)
    assert.deepEqual(restore('T1'),empty)
  }finally{
    if(prior)Object.defineProperty(globalThis,'localStorage',prior)
    else delete globalThis.localStorage
  }
})
