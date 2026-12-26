import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import type {Overview} from '../src/watch.ts'

type Card=Overview['tasks'][number]
const issue=location.pathname.split('/')[2]
const labels=['Needs you','Over budget','Paused','Running','Queued','Finished']
const agentName=(name?:string)=>name==='claude'?'Claude':name
function time(ms:number) {
  const s=Math.floor(ms/1000)
  return s>=60 ? Math.floor(s/60)+' min '+s%60+' s':s+' s'
}

function Activity({task:t}:{task:Card}) {
  if (!('current' in t) || !t.current) return <p>{t.message || t.phase}</p>
  const agent=agentName(t.agent)
  const clock=t.until && new Date(t.until).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})
  return <>
    {t.lane && <span>Lane {t.lane}</span>}
    {t.setupNotice && <p className="message">{t.setupNotice}</p>}
    {t.startCopy && <p className="message">Copy of main: {t.startCopy}</p>}
    {t.stopped && <p>App stopped while waiting for you</p>}
    <div className="meta">{t.current.name} · {agent && agent+' · '}{time(t.current.ms)} of {t.current.budget} min</div>
    {t.phase==='paused'?<p>Paused: {agent} usage limit, until {clock}</p>
      :t.live?<p>{t.message && <>{t.message}<br/></>}{t.current.name}: {t.live.text}, {t.live.seconds} s ago</p>
      :<p className="message">{t.phase==='queued'?'Queued':issue?t.message || t.phase.replaceAll('_',' '):t.leftovers?.length?'Review cleanup leftovers':t.message?.split('\n')[0] || t.phase.replaceAll('_',' ')}</p>}
  </>
}

function Heading({task:t}:{task:Card}) {
  return <div className="line"><strong>#{t.id}</strong><span className={'tag rank'+t.rank}>{labels[t.rank]}</span></div>
}

function Board({data}:{data:Overview}) {
  return <>
    <h1>Tasks <small>{data.tasks.length}</small></h1>
    {!data.tasks.length && <p>No tasks yet.</p>}
    <section className="grid">{data.tasks.map(t=>
      <article key={t.id}><a href={'/task/'+t.id}><Heading task={t}/><Activity task={t}/></a></article>)}
    </section>
    <footer><h2>Pipeline working copies without a card</h2>
      {data.copies.length?data.copies.map(c=><p key={c.name}>
        {c.task?<a href={'/task/'+c.task}>Task #{c.task}</a>:c.name} · {c.clean?'Clean and merged':'Inspect before cleanup'}</p>):'None'}
      <h2>Other project working copies</h2>
      {data.unavailable?<p>Cannot list working copies.</p>:data.others.length?data.others.map(c=>
        <p key={c.path}>{c.label} · {c.branch} · {c.summary}</p>):data.checking?"Checking…":"None"}
    </footer>
  </>
}

function Detail({task:t}:{task?:Card}) {
  if (!t) return <h1>Task unavailable</h1>
  return <>
    <h1>Task #{t.id}</h1>
    <section className="panel"><Heading task={t}/><Activity task={t}/>
      {'port' in t && t.port && <a className="app" href={'http://127.0.0.1:'+t.port+'/'}>Open app</a>}
    </section>
    {'steps' in t && t.steps && <>
      <h2>Step times{t.total!==undefined && ' · '+time(t.total)+' total'}</h2>
      <section className="panel">{t.steps.map(s=>
        <div key={s.name} className="step"><b>{s.name}</b>
          <meter min="0" max={s.budget*60000} value={s.ms} />
          <span className={s.ms>s.budget*60000?'over':''}>{time(s.ms)} of {s.budget} min</span>
        </div>)}
      </section>
      <h2>Criteria</h2>
      {t.rows.length?<section className="panel scroll"><table>
        <thead><tr>{['ID','Criterion','Proof','Check'].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{t.rows.map(row=><tr key={row[0]}>{row.map((v,i)=><td key={i}>{v || '—'}</td>)}</tr>)}</tbody>
      </table></section>:<p>No complete criteria table yet.</p>}
      <h2>Record and logs</h2>
      <section className="links">{t.links.map(l=><a key={l.file} href={'/files/'+t.id+'/'+l.file}>{l.name}</a>)}</section>
    </>}
  </>
}

function App() {
  const [data,setData]=useState<Overview>()
  const [offline,setOffline]=useState(false)
  useEffect(()=>{
    const controller=new AbortController()
    async function refresh() {
      try {
        const result=await fetch(issue?'/overview/'+issue:'/overview',{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(3000)])})
        if (!result.ok) throw new Error('Website unavailable')
        const snapshot=await result.json()
        if (![snapshot.tasks,snapshot.copies,snapshot.others].every(Array.isArray)) {
          throw new Error('Unexpected website response')
        }
        document.title=snapshot.project+' · '+(issue?'Task #'+issue:'Pipeline')
        setData(snapshot)
        setOffline(false)
      } catch { setOffline(true) }
      if (!controller.signal.aborted) setTimeout(refresh,1000)
    }
    refresh()
    return ()=>controller.abort()
  },[])
  return <main>
    <header className="line"><a href="/">{data?.project ?? 'Pipeline'}{issue && ' / All tasks'}</a>
      <span className={offline?'over':'live'}>● {offline?'Reconnecting':data?'Live':'Connecting'}</span></header>
    {data?.profileError && <p role="alert" className="over">{data.profileError}</p>}
    {data && (issue?<Detail task={data.tasks.find(t=>t.id===issue)}/>:<Board data={data}/>)}
  </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
