import {useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import './style.css'
import {type Source,type Plan,type ResponseData,type Entry,type Rule,request,defaults,entry,names,requiredCount,target,pools,pinError,fulfills,toggle,time,codes,days,hours} from './model'
import Calendar from './Calendar'
import {RuleEditor,Settings} from './Rules'

import {Badge,Subjects,PreferencePicker,Swap} from './Subjects'
import {loadDraft,saveDraft,draftKey,changedOfferings,archiveKey,archives} from './draft'

function App(){
  const [dark,setDark]=useState(()=>matchMedia('(prefers-color-scheme: dark)').matches)
  const [source,setSource]=useState<Source>()
  const [error,setError]=useState('')
  async function load(demo?:boolean){
    setError('')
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
      {source&&error&&<p role="alert" className="alert">{error}</p>}
      {source?<Planner key={String(source.demo)} {...source} swap={()=>load(!source.demo)} reload={()=>load(false)}/>:
        error?<article className="p-5"><p role="alert">{error}</p><button onClick={()=>load(true)}>Try demo</button></article>:<p>Reading local offerings…</p>}
      <footer>Independent student project · Drafts stay in this browser · Verify sections before enrollment</footer>
    </main>
  </div>
}

function Planner({catalog,demo,local,revision,swap,reload}:Source & {swap:()=>void,reload:()=>Promise<void>}){
  const available=Object.keys(catalog)
  const [initial]=useState(()=>loadDraft(demo))
  const [copies,setCopies]=useState(()=>archives(demo))
  const [plan,setPlan]=useState<Plan>(()=>initial?.plan??({...defaults,entries:available.filter(c=>catalog[c][0].sample).map((c,i)=>entry(c,i))}))
  const [saved,status]=useState('')
  const [refresh,setRefresh]=useState('')
  const [prelim,tab]=useState(false)
  const [revisionNotice,notice]=useState(()=>changedOfferings(initial?.before,plan,catalog))
  const [message,warn]=useState('')
  const history=useRef<{past:Plan[],future:Plan[]}>({past:[],future:[]})
  const [active,setActive]=useState('')
  const [swapping,swapMode]=useState(false)
  const select=(code:string)=>{setActive(code);swapMode(false)}
  const [editing,editRule]=useState<{i:number,r:Rule}|null>(null)
  const [live,setLive]=useState(initial?.live??true)
  const previous=useRef(catalog)
  useEffect(()=>{
    if(previous.current!==catalog){
      notice(changedOfferings(previous.current,plan,catalog))
      previous.current=catalog
      setRefresh('Loaded '+new Date().toLocaleTimeString())
      run({plan,extended:false})
    }
    status('Saving…')
    const save=()=>status(saveDraft(demo,plan,live,catalog)?'Draft saved':'Draft could not be saved')
    const timer=setTimeout(save,250)
    window.addEventListener('pagehide',save)
    return ()=>{clearTimeout(timer);window.removeEventListener('pagehide',save)}
  },[plan,live,catalog,demo])
  function reset(clear:boolean,copy=false,restore=-1){
    if(!confirm(clear?'Clear all saved drafts and previous plans in this browser? Your CSV is unchanged.':
      restore>=0?'Switch drafts and keep the current one under Previous plans?':
      copy?'Copy elective pools to a new plan and keep the original under Previous plans?':'Start a blank plan and keep the current draft under Previous plans?'))return
    if(clear){
      try{
        for(const mode of [true,false]){
          localStorage.removeItem(draftKey(mode))
          localStorage.removeItem(archiveKey(mode))
        }
        setCopies([])
      }
      catch{warn('Draft storage unavailable.');return}
    }else{
      const remaining=copies.filter((_,i)=>i!==restore)
      if(plan.entries.length||requiredCount(plan)||plan.rules.length){
        remaining.unshift({plan,live,name:new Date().toLocaleString()+' · '+requiredCount(plan)+' subjects'})
      }
      try{localStorage.setItem(archiveKey(demo),JSON.stringify(remaining));setCopies(remaining)}
      catch{warn('Could not preserve the current draft. No changes made.');return}
    }
    history.current={past:[],future:[]}
    const next=copy?{...defaults,slots:plan.slots,entries:plan.entries.filter(e=>e.kind!=='required')
      .map(e=>({...entry(e.code,e.color,e.kind),preference:e.preference}))}:copies[restore]?.plan??{...defaults}
    setData(undefined);setPlan(next);notice('');warn('');setLive(copies[restore]?.live??true)
  }
  const [idx,show]=useState(0)
  const [data,setData]=useState<ResponseData>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [trigger,run]=useState({plan:defaults,extended:false})
  function change(patch:Partial<Plan>){
    const next={...plan,...patch}
    const invalid=pinError(next)
    if(invalid){warn('Unpin a '+invalid+' section or increase the additional target first.');return}
    warn('')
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
      if(document.querySelector('dialog')||(e.target as HTMLElement).matches('input,select,textarea'))return
      const k=e.key.toLowerCase()
      if((e.ctrlKey||e.metaKey)&&['z','y'].includes(k)){e.preventDefault();travel(k==='y'||e.shiftKey)}
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  useEffect(()=>{
    setData(undefined);setError('');show(0);setBusy(false)
    if(!requiredCount(plan)||(!live&&trigger.plan!==plan))return
    const controller=new AbortController()
    setBusy(true)
    const timer=setTimeout(async()=>{
      try{
        const response=await request<ResponseData>({plan,demo,revision,extended:trigger.plan===plan&&trigger.extended},controller.signal)
        if(!controller.signal.aborted){setData(response);tab(!response.full.count&&!!response.preliminary.count)}
      }catch(e){if(!controller.signal.aborted)setError(String(e))}
      finally{if(!controller.signal.aborted)setBusy(false)}
    },trigger.plan===plan?0:300)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[plan,live,trigger,demo,revision])
  const update=(c:string,patch:Partial<Entry>)=>change({entries:plan.entries.map(e=>e.code===c?{...e,...patch}:e)})
  const page=prelim?data?.preliminary:data?.full
  const result=page?.results[idx]
  function assign(slot:string,code:string){
    if(!data||!page||!result)return
    const assignments={...result.assignments}
    const previous=fulfills(result,code)
    if(previous){
      if(assignments[slot])assignments[previous]=assignments[slot]
      else delete assignments[previous]
    }
    assignments[slot]=code
    const results=page.results.map((r,i)=>i===idx?{...r,assignments}:r)
    setData({...data,[prelim?'preliminary':'full']:{...page,results}})
  }
  const sections=Object.entries(result?.picks||{}).flatMap(([c,id])=>catalog[c]?.filter(s=>s.section===id)||[])
  const current=plan.entries.find(e=>e.code===active)
  const edit=(i:number,r:Rule)=>editRule({i,r})
  const tba=sections.filter(s=>s.meetings.some(m=>m.start===null))
  const asyncs=sections.filter(s=>!s.meetings.length)
  const omitted=result?[...result.omitted,...pools.flatMap(k=>plan.slots[k].filter(c=>!result.assignments[c]))]:[]
  const assignment=fulfills(result,active)
  const activePool=current?.kind==='required'?undefined:current?.kind
  const pinnedAtLimit=activePool&&plan.entries.filter(e=>e.kind===activePool&&(e.pin||e.must)).length>=target(plan,activePool)
  const stale=plan.entries.filter(e=>(e.kind==='required'||plan.slots[e.kind].length)&&e.pin&&!catalog[e.code]?.some(s=>s.section===e.pin))
  const teachers=Array.from(new Set(plan.entries.flatMap(e=>catalog[e.code]||[]).flatMap(s=>s.meetings.map(m=>m.instructor)).filter((s):s is string=>!!s)))
  return <>
    <div className="toolbar heading">
      <div><p className="eyebrow">{demo?'Fictional data':'offerings.csv'} · {available.length} subjects</p><h1>Schedule planner</h1></div>
      <div className="row">
        <span role="status">{saved}</span>
        {local&&<button onClick={()=>{saveDraft(demo,plan,live,catalog);swap()}}>{demo?'Use local CSV':'Try demo'}</button>}
        {(!demo||!local)&&<button onClick={()=>{saveDraft(demo,plan,live,catalog);void reload()}}>Reload CSV</button>}
        <button onClick={()=>reset(false)}>New plan</button>
        <button disabled={!history.current.past.length} onClick={()=>travel(false)}>Undo</button>
        <button disabled={!history.current.future.length} onClick={()=>travel(true)}>Redo</button>
        <label><input type="checkbox" checked={live} onChange={()=>setLive(!live)}/> Live generation</label>
        <button className="primary" disabled={busy||!requiredCount(plan)} onClick={()=>run({plan,extended:false})}>{busy?'Searching…':'Generate'}</button>
      </div>
    </div>
    {refresh&&<p>{refresh}</p>}
    {revisionNotice&&<p className="alert">{revisionNotice}</p>}
    {message&&<p className="alert" role="alert">{message}</p>}
    {stale.map(e=><p key={e.code} className="alert">{e.code} · Pinned {e.pin} is unavailable. <button onClick={()=>update(e.code,{pin:''})}>Unpin</button></p>)}
    {plan.experimental&&<div className="alert">Experimental mode · {plan.gap} minute reset. Short gaps can make a schedule ineligible. <button onClick={()=>change({gap:60,experimental:false})}>Restore standard rules</button></div>}
    <section>
      <aside className="stack">
        <Subjects plan={plan} catalog={catalog} result={result} change={change} select={select} assign={assign}/>
        <Settings plan={plan} change={change} edit={edit}/>
        {!!teachers.length&&<details><summary>Instructor preferences</summary><div className="stack">
          {teachers.map(t=><label key={t}>{t}<select value={plan.excluded.includes(t)?'Exclude':plan.preferred.includes(t)?'Prefer':'Neutral'} onChange={e=>{
            const remove=(list:string[])=>list.filter(x=>x!==t)
            change({preferred:remove(plan.preferred).concat(e.target.value==='Prefer'?[t]:[]),excluded:remove(plan.excluded).concat(e.target.value==='Exclude'?[t]:[])})
          }}><option>Neutral</option><option>Prefer</option><option>Exclude</option></select></label>)}
        </div></details>}
        {pools.some(k=>plan.slots[k].length>0)&&<button onClick={()=>reset(false,true)}>New plan with these pools</button>}
        {copies.length>0&&<details><summary>Previous plans · {copies.length}</summary>
          {copies.map((c,i)=><button className="summary" key={i} onClick={()=>reset(false,false,i)}>{c.name}</button>)}
        </details>}
        <button onClick={()=>reset(true)}>Clear saved drafts</button>
      </aside>
      <div className="stack center">
        {error&&<div role="alert" className="alert">{error}</div>}
        {data&&!data.complete&&<div className="alert">Search paused. More schedules may exist. <button onClick={()=>run({plan,extended:true})}>Search for 12 seconds</button></div>}
        {!!result?.warnings.length&&<div role="alert" className="danger"><h2>NOT ENROLLABLE</h2>Violates the 60-minute class rule.{result.warnings.map(w=><div key={w}>{w}</div>)}<button onClick={()=>change({gap:60,experimental:false})}>Restore compatible settings</button></div>}
        {!!omitted.length&&<div className="alert"><strong>Preliminary schedule</strong> · {omitted.length} unresolved · {omitted.join(', ')}. Units shown cover selected subjects only.</div>}
        {result?.substitutions.map(f=><div key={f.kind} className="alert"><strong>{names[f.kind]} substitution</strong> · Using {f.replacements.join(', ')}. Priority options left out: {f.unused.join(', ')}. {data?.complete?'Current constraints or pins limit the priority choices.':'Search incomplete. A better match may exist.'}</div>)}
        {result&&pools.map(k=>plan.slots[k].length>0&&plan.extra[k]>0&&result.selected[k].length<target(plan,k)?<p key={k}>Optional {k} electives filled · {Math.max(0,result.selected[k].length-plan.slots[k].length)}/{plan.extra[k]}</p>:null)}
        {!!tba.length&&<div className="alert">Time unverified · {tba.map(s=>s.code+' '+s.section).join(', ')}. Conflicts may exist.</div>}
        {sections.some(s=>!s.slots)&&<div className="alert">Full sections · {sections.filter(s=>!s.slots).map(s=>s.code).join(', ')}</div>}
        {result?<Calendar plan={plan} result={result} sections={sections} select={select} edit={edit}/>:
          <article className="empty" aria-live="polite">
            <h2>{busy?'Checking section combinations…':!requiredCount(plan)?'Add your first subject':data?data.complete?'No schedule fits these settings':'No match yet':error?'Check your settings':'Ready to generate'}</h2>
            {!requiredCount(plan)&&<p>Enter a subject code on the left or try the demo. Choose a subject to see its sections.</p>}
            {data&&<><p>Constraints encountered during search</p>{data.reasons.map(r=><div key={r}>{r}</div>)}
              {data.suggestions.map(i=><div key={i}>A schedule fits without {plan.rules[i].name} ({time(plan.rules[i].start)} – {time(plan.rules[i].end)}). <button onClick={()=>edit(i,plan.rules[i])}>Review rule</button></div>)}
              {!plan.partial&&<button onClick={()=>change({partial:true})}>Try partial schedules</button>}</>}
          </article>}
        {!!asyncs.length&&<p>Asynchronous · {asyncs.map(s=>s.code).join(', ')}</p>}
        {sections.some(s=>s.bracketed)&&<p>Bracketed units are included at face value. Verify credit with the university.</p>}
        {sections.length>0&&<article className="p-4"><h2>Selected sections</h2>{sections.map(s=><button className="summary" key={s.code} onClick={()=>select(s.code)}>
          <span>{s.code} · {s.section}　{s.title}　{s.units} units</span>
          <Badge kind={plan.entries.find(e=>e.code===s.code)!.kind}/>
        </button>)}</article>}
      </div>
      <aside className="stack results">
        <h2>Schedules</h2>
        {data&&<div className="tabs">{[false,true].map(v=><button key={String(v)} aria-pressed={prelim===v} disabled={!(v?data.preliminary:data.full).count} onClick={()=>{tab(v);show(0)}}>{v?'Preliminary':'Complete'} ({(v?data.preliminary:data.full).count})</button>)}</div>}
        <p aria-live="polite">{data&&page?page.distinct+' combinations · '+(data.complete?'Search complete':'Best so far'):'Waiting for results'}</p>
        {page&&page.count>page.distinct&&<p>Counts include assignment variants. Reassign any selected elective under Sections & extras.</p>}
        {page?.results.map((r,i)=><button key={i} className="rank" aria-pressed={i===idx} onClick={()=>show(i)}>
          <strong>#{i+1} · {r.metrics.days} days</strong><br/>{hours(r.metrics.idle)} idle · {r.metrics.units} units
          {pools.map(k=>plan.slots[k].length?<div key={k} className="rankGroup"><strong>{names[k]}s</strong>
            {plan.slots[k].map(c=><div key={c}>{c} → {r.assignments[c]||'Pending'}</div>)}
            {r.selected[k].filter(c=>!fulfills(r,c)).map(c=><div key={c}>Extra · {c}</div>)}
          </div>:null)}
          {r.preliminary&&<div>Preliminary</div>}
          {!!r.warnings.length&&<div>⚠ NOT ENROLLABLE</div>}
        </button>)}
        {page&&page.count>plan.limit&&plan.limit<100&&<button onClick={()=>{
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
        <div><Badge kind={current.kind}/> {assignment&&'Fulfills '+assignment}</div>
        {activePool?<><PreferencePicker item={current} update={patch=>update(active,patch)}/>
          {current.paused?<button onClick={()=>update(active,{paused:false})}>Resume paused option</button>:
            <label><input type="checkbox" checked={current.must} disabled={!!pinnedAtLimit&&!current.pin&&!current.must} onChange={()=>update(active,{must:!current.must})}/> Must take this subject</label>}
          {result?.picks[active]&&!current.pin&&(!swapping?<button onClick={()=>swapMode(true)}>Change elective</button>:
            <Swap plan={plan} demo={demo} revision={revision} code={active} result={result} replace={next=>{
              change({entries:plan.entries.map(e=>e.code===active?{...e,must:false,paused:true}:e.code===next?{...e,must:true,paused:false}:e)})
              select('')
            }}/>)}
          {pinnedAtLimit&&!current.pin&&!current.must&&<p className="alert">All requested slots are pinned. Release a pin or add an extra slot first.</p>}
        </>:<label><input type="checkbox" checked={current.must} onChange={()=>update(active,{must:!current.must})}/> Must include in partial plans</label>}
        <div className="row">{Array.from({length:6},(_,i)=><button key={i} className={'swatch c'+i} aria-label={'Subject color '+(i+1)} aria-pressed={i===current.color} onClick={()=>update(active,{color:i})}/>)}</div>
        {catalog[active]?.map(s=><div className="sectionCard" key={s.section}>
          <strong>{s.section} · {s.slots} open {result?.picks[active]===s.section?'· Current':''}</strong>
          {!s.meetings.length&&<p>Asynchronous</p>}
          {s.meetings.map((m,i)=><p key={i}>{m.day?days[codes.indexOf(m.day)]:''} {m.start===null?'Time TBA':time(m.start)+' – '+time(m.end!)} · {m.room||'Room TBA'} · {m.instructor||'Instructor TBA'}</p>)}
          <div className="row">
            <button disabled={!!pinnedAtLimit&&!current.pin&&!current.must} onClick={()=>update(active,{paused:false,pin:current.pin===s.section?'':s.section,omit:current.omit.filter(v=>v!==s.section)})}>{current.pin===s.section?'Unpin':'Pin'}</button>
            <button onClick={()=>update(active,{pin:current.pin===s.section?'':current.pin,omit:toggle(current.omit,s.section)})}>{current.omit.includes(s.section)?'Restore':'Exclude'}</button>
          </div>
        </div>)}
      </div>}
    </dialog>}
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
