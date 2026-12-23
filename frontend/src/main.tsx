import {useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import './style.css'
import {type Source,type Plan,type ResponseData,type Entry,type Rule,request,defaults,entry,toggle,time,codes,days,hours} from './model'
import Calendar from './Calendar'
import {RuleEditor,Settings} from './Rules'

function SubjectType({elective}:{elective:boolean}){
  return <span className={elective?'typeBadge elective':'typeBadge'}>{elective?'Elective':'Required'}</span>
}

function App(){
  const [dark,setDark]=useState(()=>matchMedia('(prefers-color-scheme: dark)').matches)
  const [source,setSource]=useState<Source>()
  const [error,setError]=useState('')
  async function load(demo?:boolean){
    setSource(undefined);setError('')
    try{setSource(await request<Source>({demo}))}catch(e){setError(String(e))}
  }
  useEffect(()=>{void load()},[])
  return <div className={dark?'app dark':'app'}>
    <header><div className="wrap row">
      <strong className="text-2xl tracking-tight">Sched<span>NU</span></strong>
      <small>{source?.demo?'Demo':'Local planner'}</small>
      <button className="ml-auto" onClick={()=>setDark(!dark)}>{dark?'Light':'Dark'} mode</button>
    </div></header>
    <main className="wrap">
      {source?<Planner {...source} swap={()=>{if(confirm('Switching datasets clears the current plan. Continue?'))void load(!source.demo)}}/>:
        error?<article className="p-5"><p role="alert">{error}</p><button onClick={()=>load(true)}>Try demo</button></article>:<p>Reading local offerings…</p>}
      <footer>Independent student project · Plans stay in this tab and reset on reload · Verify sections before enrollment</footer>
    </main>
  </div>
}

function Planner({catalog,demo,local,revision,swap}:Source & {swap:()=>void}){
  const available=Object.keys(catalog)
  const [plan,setPlan]=useState<Plan>(()=>({...defaults,entries:available.filter(c=>catalog[c][0].sample).map((c,i)=>entry(c,i))}))
  const history=useRef<{past:Plan[],future:Plan[]}>({past:[],future:[]})
  const [input,type]=useState('')
  const [elective,setElective]=useState(false)
  const [active,select]=useState('')
  const [editing,editRule]=useState<{i:number,r:Rule}|null>(null)
  const [live,setLive]=useState(true)
  const [idx,show]=useState(0)
  const [data,setData]=useState<ResponseData>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [trigger,run]=useState({plan:defaults,extended:false})
  function change(patch:Partial<Plan>){
    const next={...plan,...patch}
    if(next.choose>next.entries.filter(e=>e.elective).length)next.choose=0
    history.current={past:[...history.current.past.slice(-49),plan],future:[]}
    setData(undefined)
    setPlan(next)
  }
  function travel(redo:boolean){
    const {past,future}=history.current
    const next=(redo?future:past).pop()
    if(next){(redo?past:future).push(plan);setData(undefined);setPlan(next);select('');editRule(null)}
  }
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){select('');editRule(null)}
      if((e.target as HTMLElement).matches('input,select,textarea'))return
      const k=e.key.toLowerCase()
      if((e.ctrlKey||e.metaKey)&&['z','y'].includes(k)){e.preventDefault();travel(k==='y'||e.shiftKey)}
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  useEffect(()=>{
    setData(undefined);setError('');show(0);setBusy(false)
    if(!plan.entries.length||(!live&&trigger.plan!==plan))return
    const controller=new AbortController()
    setBusy(true)
    const timer=setTimeout(async()=>{
      try{
        const response=await request<ResponseData>({plan,demo,revision,extended:trigger.plan===plan&&trigger.extended},controller.signal)
        if(!controller.signal.aborted)setData(response)
      }catch(e){if(!controller.signal.aborted)setError(String(e))}
      finally{if(!controller.signal.aborted)setBusy(false)}
    },trigger.plan===plan?0:300)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[plan,live,trigger,demo,revision])
  const code=input.toUpperCase().replace(/\s/g,'')
  const duplicate=plan.entries.some(e=>e.code===code)
  const update=(c:string,patch:Partial<Entry>)=>change({entries:plan.entries.map(e=>e.code===c?{...e,...patch}:e)})
  const result=data?.results[idx]
  const sections=Object.entries(result?.picks||{}).flatMap(([c,id])=>catalog[c]?.filter(s=>s.section===id)||[])
  const current=plan.entries.find(e=>e.code===active)
  const edit=(i:number,r:Rule)=>editRule({i,r})
  const tba=sections.filter(s=>s.meetings.some(m=>m.start===null))
  const asyncs=sections.filter(s=>!s.meetings.length)
  const omitted=result?.omitted.filter(c=>!plan.choose||!plan.entries.find(e=>e.code===c)?.elective)
  const teachers=Array.from(new Set(plan.entries.flatMap(e=>catalog[e.code]||[]).flatMap(s=>s.meetings.map(m=>m.instructor)).filter((s):s is string=>!!s)))
  return <>
    <div className="toolbar heading">
      <div><p className="eyebrow">{demo?'Fictional data':'offerings.csv'} · {available.length} subjects</p><h1>Schedule planner</h1></div>
      <div className="row">
        {local&&<button onClick={swap}>{demo?'Use local CSV':'Try demo'}</button>}
        <button disabled={!history.current.past.length} onClick={()=>travel(false)}>Undo</button>
        <button disabled={!history.current.future.length} onClick={()=>travel(true)}>Redo</button>
        <label><input type="checkbox" checked={live} onChange={()=>setLive(!live)}/> Live generation</label>
        <button className="primary" disabled={busy||!plan.entries.length} onClick={()=>run({plan,extended:false})}>{busy?'Searching…':'Generate'}</button>
      </div>
    </div>
    {plan.experimental&&<div className="alert">Experimental mode · {plan.gap} minute reset. Short gaps can make a schedule ineligible. <button onClick={()=>change({gap:60,experimental:false})}>Restore standard rules</button></div>}
    <section>
      <aside className="stack">
        <h2>Subjects · {plan.entries.length}</h2>
        <form className="stack" onSubmit={e=>{
          e.preventDefault()
          if(!code||duplicate)return
          change({entries:[...plan.entries,entry(code,plan.entries.length,elective)]})
          type('')
        }}>
          <input placeholder={'Code, e.g. '+available[0]} list="codes" aria-label="Subject code" value={input} onChange={e=>type(e.target.value)}/>
          <datalist id="codes">{available.filter(c=>c.includes(code)).slice(0,60).map(c=><option key={c} value={c}>{catalog[c][0].title}</option>)}</datalist>
          <div className="row"><select aria-label="Subject type" value={Number(elective)} onChange={e=>setElective(e.target.value==='1')}><option value="0">Required</option><option value="1">Elective</option></select>
          <button className="primary" disabled={!code||duplicate}>+ Add</button></div>
          {duplicate&&<p>Already listed</p>}
        </form>
        {plan.entries.map(e=><div className="row subjectline" key={e.code}>
          <button className="subject" onClick={()=>select(e.code)}><i className={'c'+e.color}/><div><strong>{e.code}</strong> <SubjectType elective={e.elective}/>
          <p>{!catalog[e.code]?'No offerings found':e.pin?'Pinned · '+e.pin:(result?.picks[e.code]||catalog[e.code].length+' sections')}{e.must?' · Must include':''}</p></div></button>
          <button aria-label={'Remove '+e.code} onClick={()=>change({entries:plan.entries.filter(x=>x!==e)})}>×</button>
        </div>)}
        {!!plan.entries.length&&<p>Select a subject to pin or exclude sections.</p>}
        <Settings plan={plan} change={change} edit={edit}/>
        {!!teachers.length&&<details><summary>Instructor preferences</summary><div className="stack">
          {teachers.map(t=><label key={t}>{t}<select value={plan.excluded.includes(t)?'Exclude':plan.preferred.includes(t)?'Prefer':'Neutral'} onChange={e=>{
            const remove=(list:string[])=>list.filter(x=>x!==t)
            change({preferred:remove(plan.preferred).concat(e.target.value==='Prefer'?[t]:[]),excluded:remove(plan.excluded).concat(e.target.value==='Exclude'?[t]:[])})
          }}><option>Neutral</option><option>Prefer</option><option>Exclude</option></select></label>)}
        </div></details>}
      </aside>
      <div className="stack center">
        {error&&<div role="alert" className="alert">{error}</div>}
        {data&&!data.complete&&<div className="alert">Search paused. More schedules may exist. <button onClick={()=>run({plan,extended:true})}>Search for 12 seconds</button></div>}
        {!!result?.warnings.length&&<div role="alert" className="danger"><h2>NOT ENROLLABLE</h2>Violates the 60-minute class rule.{result.warnings.map(w=><div key={w}>{w}</div>)}<button onClick={()=>change({gap:60,experimental:false})}>Restore compatible settings</button></div>}
        {!!omitted?.length&&<div className="alert">Partial schedule · Missing {omitted.join(', ')}</div>}
        {!!tba.length&&<div className="alert">Time unverified · {tba.map(s=>s.code+' '+s.section).join(', ')}. Conflicts may exist.</div>}
        {sections.some(s=>!s.slots)&&<div className="alert">Full sections · {sections.filter(s=>!s.slots).map(s=>s.code).join(', ')}</div>}
        {result?<Calendar plan={plan} result={result} sections={sections} select={select} edit={edit}/>:
          <article className="empty" aria-live="polite">
            <h2>{busy?'Checking section combinations…':!plan.entries.length?'Add your first subject':data?data.complete?'No schedule fits these settings':'No match yet':error?'Check your settings':'Ready to generate'}</h2>
            {!plan.entries.length&&<p>Enter a subject code on the left or try the demo. Choose a subject to see its sections.</p>}
            {data&&<><p>Constraints encountered during search</p>{data.reasons.map(r=><div key={r}>{r}</div>)}
              {data.suggestions.map(i=><div key={i}>A schedule fits without {plan.rules[i].name} ({time(plan.rules[i].start)} – {time(plan.rules[i].end)}). <button onClick={()=>edit(i,plan.rules[i])}>Review rule</button></div>)}
              {!plan.partial&&<button onClick={()=>change({partial:true})}>Try partial schedules</button>}</>}
          </article>}
        {!!asyncs.length&&<p>Asynchronous · {asyncs.map(s=>s.code).join(', ')}</p>}
        {sections.some(s=>s.bracketed)&&<p>Bracketed units are included at face value. Verify credit with the university.</p>}
        {sections.length>0&&<article className="p-4"><h2>Selected sections</h2>{sections.map(s=><button className="summary" key={s.code} onClick={()=>select(s.code)}>
          <span>{s.code} · {s.section}　{s.title}　{s.units} units</span>
          <SubjectType elective={plan.entries.find(e=>e.code===s.code)!.elective}/>
        </button>)}</article>}
      </div>
      <aside className="stack results">
        <h2>Schedules</h2>
        <p aria-live="polite">{data?data.count+' found · '+(data.complete?'Search complete':'Best so far'):'Waiting for results'}</p>
        {data?.results.map((r,i)=><button key={i} className="rank" aria-pressed={i===idx} onClick={()=>show(i)}>
          <strong>#{i+1} · {r.metrics.days} days</strong><br/>{hours(r.metrics.idle)} idle · {r.metrics.units} units
          {!!r.warnings.length&&<div>⚠ NOT ENROLLABLE</div>}
        </button>)}
        {data&&data.count>plan.limit&&plan.limit<100&&<button onClick={()=>{
          const next={...plan,limit:plan.limit+10}
          setPlan(next);run({plan:next,extended:trigger.extended})
        }}>Show more</button>}
      </aside>
    </section>
    {(current||editing)&&<dialog ref={node=>{if(node&&!node.open)node.showModal()}} onCancel={()=>{select('');editRule(null)}}>
      {editing?<><h2>Time rule</h2><RuleEditor initial={editing.r} cancel={()=>editRule(null)} remove={editing.i<0?undefined:()=>{change({rules:plan.rules.filter((_,j)=>j!==editing.i)});editRule(null)}} save={r=>{
        const rules=plan.rules.slice();rules[editing.i<0?rules.length:editing.i]=r;change({rules});editRule(null)
      }}/></>:current&&<div className="stack">
        <div className="toolbar"><h2>{active} · {catalog[active]?.[0]?.title||'No offerings'}</h2><button onClick={()=>select('')}>Done</button></div>
        <label><input type="checkbox" checked={current.elective} onChange={()=>update(active,{elective:!current.elective})}/> Elective</label>
        <label><input type="checkbox" checked={current.must} onChange={()=>update(active,{must:!current.must})}/> Must include in partial plans</label>
        <div className="row">{Array.from({length:6},(_,i)=><button key={i} className={'swatch c'+i} aria-label={'Subject color '+(i+1)} aria-pressed={i===current.color} onClick={()=>update(active,{color:i})}/>)}</div>
        {catalog[active]?.map(s=><div className="sectionCard" key={s.section}>
          <strong>{s.section} · {s.slots} open {result?.picks[active]===s.section?'· Current':''}</strong>
          {!s.meetings.length&&<p>Asynchronous</p>}
          {s.meetings.map((m,i)=><p key={i}>{m.day?days[codes.indexOf(m.day)]:''} {m.start===null?'Time TBA':time(m.start)+' – '+time(m.end!)} · {m.room||'Room TBA'} · {m.instructor||'Instructor TBA'}</p>)}
          <div className="row">
            <button onClick={()=>update(active,{pin:current.pin===s.section?'':s.section,omit:current.omit.filter(v=>v!==s.section)})}>{current.pin===s.section?'Unpin':'Pin'}</button>
            <button onClick={()=>update(active,{pin:current.pin===s.section?'':current.pin,omit:toggle(current.omit,s.section)})}>{current.omit.includes(s.section)?'Restore':'Exclude'}</button>
          </div>
        </div>)}
      </div>}
    </dialog>}
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
