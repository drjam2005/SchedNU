import {type CSSProperties,useState,useEffect,useRef,useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import './style.css'
import {type Source,type Plan,type ResponseData,type Entry,type Rule,defaults,entry,names,requiredCount,target,pools,pinError,fulfills,toggle,time,codes,days,hours} from './model'
import Calendar from './Calendar'
import {RuleEditor,Settings} from './Rules'

import {Badge,Subjects,PreferencePicker,Swap} from './Subjects'
import {loadDraft,saveDraft,draftKey,changedOfferings,archiveKey,archives} from './draft'

import {Icon,Tool} from './Icons'
import {Pager,Results} from './Results'
import './workspace.css'
import {paletteVars} from './palette'

const defaultLayout={left:294,right:278,density:'spacious'}
function readLayout():typeof defaultLayout{
  try{return {...defaultLayout,...JSON.parse(localStorage.getItem('schednu:layout')||'{}')}}catch{return defaultLayout}
}
import {importFile,loadSource,runJob} from './browser'
import {age} from './catalog'

function DatasetStatus({label,updatedAt,sessionOnly,kind}:Pick<Source,'label'|'updatedAt'|'sessionOnly'|'kind'>){
  const [now,tick]=useState(Date.now)
  useEffect(()=>{const timer=setInterval(()=>tick(Date.now()),60000);return ()=>clearInterval(timer)},[])
  const stale=updatedAt&&now-Date.parse(updatedAt)>86400000
  return <div className="dataset">
    <strong>{label}</strong>
    {updatedAt&&<time className={stale?'stale':''} dateTime={updatedAt} title={new Date(updatedAt).toLocaleString()+' · '+(kind==='csv'?'File modification time':'Snapshot time')}>
      Dataset updated {age(updatedAt,now)}</time>}
    {sessionOnly&&<small>Session only · Browser storage unavailable</small>}
  </div>
}

import {ProgramStart,ProgramSelect,programCatalog,planCatalog,savedProgram,rememberProgram} from './Programs'
import {recordVisit} from './visits'

const counterCode=import.meta.env.VITE_GOATCOUNTER_CODE||'drjam'
const visits=import.meta.env.PROD&&counterCode!=='off'&&location.hostname==='drjam2005.github.io'&&location.pathname.startsWith('/SchedNU/')
  ?recordVisit(counterCode):undefined

function VisitCount(){
  const [count,setCount]=useState<string>()
  useEffect(()=>{void visits?.then(setCount)},[])
  return count?<span title="Estimated visits via GoatCounter">{count} visits</span>:null
}

function App(){
  const [program,setProgram]=useState(savedProgram)
  function choose(value:string){rememberProgram(value);setProgram(value)}
  const [dark,setDark]=useState(()=>{
    try{const value=localStorage.getItem('schednu:theme');if(value)return value==='dark'}catch{}
    return matchMedia('(prefers-color-scheme: dark)').matches
  })
  useEffect(()=>{try{localStorage.setItem('schednu:theme',dark?'dark':'light')}catch{}},[dark])
  const [source,setSource]=useState<Source>()
  const [error,setError]=useState('')
  const picker=useRef<HTMLInputElement>(null)
  const loadId=useRef(0)
  async function load(mode:'default'|'demo'|'shared'='default',file?:File){
    const id=++loadId.current
    setError('')
    try{
      const next=await (file?importFile(file):loadSource(mode))
      if(id===loadId.current)setSource(next)
    }catch(e){if(id===loadId.current)setError(String(e))}
  }
  useEffect(()=>{void load()},[])
  const upload=()=>picker.current?.click()
  return <div className={dark?'app dark':'app'} style={paletteVars(dark) as CSSProperties}>
    <main>
      <input hidden ref={picker} type="file" accept=".csv,text/csv" aria-label="Choose offerings CSV" onChange={e=>{
        const file=e.target.files?.[0];e.target.value=''
        if(file)void load('default',file)
      }}/>
      {source&&error&&<p role="alert" className="alert">{error} <button onClick={()=>setError('')}>Dismiss</button></p>}
      {source&&!source.demo&&program===undefined?<ProgramStart choose={choose}/>:source?<Planner program={source.demo?'':program||''} choose={choose} dark={dark} theme={()=>setDark(!dark)} key={String(source.demo)} {...source} upload={upload} swap={()=>load(source.demo?'default':'demo')} reload={()=>load('shared')}/>:
        error?<article className="p-5"><p role="alert">{error}</p><button onClick={upload}>Import CSV</button><button onClick={()=>load('demo')}>Try demo</button></article>:<p>Reading local offerings…</p>}
    </main>
  </div>
}

import {Guide} from './Guide'
import {flag,welcome,type Lesson} from './lessons'

function Planner({program,choose,catalog:all,demo,local,revision,swap,reload,dark,theme,upload,label,updatedAt,kind,sessionOnly}:Source & {program:string,choose:(value:string)=>void,upload:()=>void,dark:boolean,theme:()=>void,swap:()=>void,reload:()=>Promise<void>}){
  const available=Object.keys(all)
  const requiredCatalog=useMemo(()=>programCatalog(all,program),[all,program])
  const [refresh,setRefresh]=useState('')
  const [leftTab,setLeftTab]=useState('Subjects')
  const [palette,setPalette]=useState(false)
  const [menu,setMenu]=useState('')
  const [tour,showTour]=useState<Lesson|'help'|null>(null)
  const [intro,setIntro]=useState(()=>!demo&&welcome())
  useEffect(()=>{if(intro)flag('session',true)},[intro])
  const [disabled,disable]=useState(()=>flag('disabled'))
  function finishTour(finish=false,preset?:string){
    showTour(null)
    disable(flag('disabled'))
    if(preset&&preset!==plan.preset)change({preset})
    if(finish){
      if(!requiredCount(plan))openPalette()
      setRefresh('Replay tutorials anytime from Help.')
    }
  }
  const [focus,setFocus]=useState(false)
  const [left,hideLeft]=useState(false)
  const [right,hideRight]=useState(()=>matchMedia('(max-width:1050px)').matches)
  const [mobile,go]=useState('calendar')
  const [layout,layoutSet]=useState(readLayout)
  const openPalette=()=>{setLeftTab('Subjects');setPalette(true);setMenu('');setFocus(false);hideLeft(false);go('subjects')}
  function resize(side:'left'|'right',size:number){
    const width=Math.round(Math.max(side==='left'?248:224,Math.min(innerWidth*.32,size)))
    layoutSet(prev=>({...prev,[side]:width}))
  }
  function handle(side:'left'|'right'){
    const sign=side==='left'?1:-1
    const hidden=side==='left'?left:right
    const hide=side==='left'?hideLeft:hideRight
    return <div className={'grip '+side} role="separator" aria-label={'Resize '+side+' panel'} aria-orientation="vertical" tabIndex={0}
      onPointerDown={e=>{if(!hidden&&e.target===e.currentTarget)e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))resize(side,side==='left'?e.clientX-20:innerWidth-e.clientX-20)}}
      onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();resize(side,layout[side]+(e.key==='ArrowRight'?10:-10)*sign)}}}>
      <Tool name={(side==='left')!==hidden?'left':'right'} label={(hidden?'Show ':'Hide ')+side+' panel'} onClick={()=>hide(!hidden)}/>
    </div>
  }
  useEffect(()=>{try{localStorage.setItem('schednu:layout',JSON.stringify(layout))}catch{}},[layout])
  useEffect(()=>{if(!refresh)return;const t=setTimeout(()=>setRefresh(''),3500);return ()=>clearTimeout(t)},[refresh])
  const [initial]=useState(()=>loadDraft(demo))
  const [copies,setCopies]=useState(()=>archives(demo))
  const [plan,setPlan]=useState<Plan>(()=>initial?.plan??({...defaults,entries:available.filter(c=>all[c][0].sample).map((c,i)=>entry(c,i))}))
  const previousPicks=useRef<Record<string,string>>({})
  const catalog=useMemo(()=>planCatalog(all,requiredCatalog,plan.entries),[all,requiredCatalog,plan.entries])
  const outside=program?plan.entries.filter(e=>e.kind==='required'&&all[e.code]&&!requiredCatalog[e.code]):[]
  function switchProgram(value:string){
    previousPicks.current={}
    select('');setData(undefined);choose(value)
  }
  const [saved,status]=useState('')

  const [prelim,tab]=useState(false)
  const [revisionNotice,notice]=useState(()=>changedOfferings(initial?.before,plan,all))
  const [message,warn]=useState('')
  const history=useRef<{past:Plan[],future:Plan[]}>({past:[],future:[]})
  const [active,setActive]=useState('')
  const selectedCard=useRef<HTMLDivElement>(null)
  const revealCard=()=>selectedCard.current?.scrollIntoView?.({block:'nearest'})
  const [swapping,swapMode]=useState(false)
  const select=(code:string)=>{
    setActive(code);swapMode(false)
    if(code){
      hideRight(false);setFocus(false);go('results')
      if(code===active)requestAnimationFrame(revealCard)
    }
  }
  const [editing,editRule]=useState<{i:number,r:Rule}|null>(null)
  const [live,setLive]=useState(initial?.live??true)
  const previous=useRef(all)
  useEffect(()=>{
    if(previous.current!==all){
      previousPicks.current={}
      notice(changedOfferings(previous.current,plan,all))
      previous.current=all
      setRefresh('Checked '+new Date().toLocaleTimeString())
      run({plan,extended:false})
    }
    status('Saving…')
    const save=()=>status(saveDraft(demo,plan,live,all)?'Draft saved':'Draft could not be saved')
    const timer=setTimeout(save,250)
    window.addEventListener('pagehide',save)
    return ()=>{clearTimeout(timer);window.removeEventListener('pagehide',save)}
  },[plan,live,all,demo])
  function reset(clear:boolean,copy=false,restore=-1,duplicate=false){
    if(!confirm(clear?'Clear all saved drafts and previous plans in this browser? Your CSV is unchanged.':
      duplicate?'Create a separate copy of this plan?':restore>=0?'Switch drafts and keep the current one under Previous plans?':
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
        remaining.unshift({plan,live,name:(plan.name||'My semester')+' · '+new Date().toLocaleString()+' · '+requiredCount(plan)+' subjects'})
      }
      try{localStorage.setItem(archiveKey(demo),JSON.stringify(remaining));setCopies(remaining)}
      catch{warn('Could not preserve the current draft. No changes made.');return}
    }
    history.current={past:[],future:[]}
    const next=duplicate?{...plan,name:(plan.name||'My semester')+' copy'}:copy?{...defaults,slots:plan.slots,entries:plan.entries.filter(e=>e.kind!=='required')
      .map(e=>({...entry(e.code,e.color,e.kind),preference:e.preference}))}:copies[restore]?.plan??{...defaults}
    previousPicks.current={}
    setData(undefined);setPlan(next);notice('');warn('');setLive(duplicate?live:copies[restore]?.live??true);select('');setLeftTab('Subjects')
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
    const addingRequired=next.entries.some(e=>e.kind==='required'&&!plan.entries.some(old=>old.code===e.code))
    previousPicks.current=addingRequired?(result?.picks??previousPicks.current):{}
    warn('')
    history.current={past:[...history.current.past.slice(-49),plan],future:[]}
    setData(undefined)
    setPlan(next)
  }
  function travel(redo:boolean){
    const {past,future}=history.current
    const next=(redo?future:past).pop()
    if(next){previousPicks.current={};(redo?past:future).push(plan);setData(undefined);setPlan(next);select('');editRule(null)}
  }
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'&&!document.querySelector('dialog')){select('');setFocus(false)}
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog')){e.preventDefault();openPalette();return}
      if(document.querySelector('dialog')||(e.target as HTMLElement).matches('input,select,textarea'))return
      const k=e.key.toLowerCase()
      if(k==='f'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){select('');setFocus(v=>!v)}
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
        const hints={previous:previousPicks.current,manual:!demo&&!program}
        const response=await runJob<ResponseData>(catalog,{plan,hints,extended:trigger.plan===plan&&trigger.extended},controller.signal)
        if(!controller.signal.aborted){setData(response);tab(!response.full.count&&!!response.preliminary.count)}
      }catch(e){if(!controller.signal.aborted)setError(String(e))}
      finally{if(!controller.signal.aborted)setBusy(false)}
    },trigger.plan===plan?0:300)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[plan,live,trigger,demo,revision,catalog,program])
  const update=(c:string,patch:Partial<Entry>)=>change({entries:plan.entries.map(e=>e.code===c?{...e,...patch}:e)})
  const page=prelim?data?.preliminary:data?.full
  const result=page?.results[idx]
  const selectedSection=result?.picks[active]
  useEffect(()=>{revealCard()},[active,selectedSection])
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
  const pick=(i:number)=>{show(i);if(matchMedia('(max-width: 800px)').matches)go('calendar')}
  const count=page?.results.length??0
  const runNow=()=>{if(data)previousPicks.current={};run({plan,extended:false});go('calendar')}
  const openMenu=(key:string)=>setMenu(menu===key?'':key)
  const tryDemo=()=>{saveDraft(demo,plan,live,all);swap()}
  const planName=plan.name||(demo?'Sample semester':'My semester')
  return <div className={'workspace '+layout.density+(focus?' focus':'')+(left?' noLeft':'')+(right?' noRight':'')} data-view={mobile}
    style={{'--left':layout.left+'px','--right':layout.right+'px'} as CSSProperties}>
    <header>
      <div className="brand"><span className="logo"><Icon name="calendar" size={30}/></span>Sched<span>NU</span></div>
      <button className="planTitle" aria-label={'My plans · '+planName} onClick={()=>openMenu('plans')} aria-expanded={menu==='plans'}><span>{planName}</span><Icon name="down" size={16}/></button>
      <DatasetStatus {...{label,updatedAt,sessionOnly,kind}}/>
      <div className="tools">
        <button className="importCsv" onClick={upload}>Import CSV</button>
        <Tool name="undo" label="Undo" disabled={!history.current.past.length} onClick={()=>travel(false)}/>
        <Tool name="redo" label="Redo" disabled={!history.current.future.length} onClick={()=>travel(true)}/>
        {(!demo||!local)&&<Tool name="reload" label={label==='Personal CSV'?'Return to default offerings':'Refresh offerings'} onClick={()=>{if(label==='Personal CSV'&&!confirm('Remove the imported CSV from this browser and return to the default dataset? Your plan will stay saved.'))return;saveDraft(demo,plan,live,all);void reload()}}/>}
        <Tool name={dark?'sun':'moon'} label={dark?'Light mode':'Dark mode'} onClick={theme}/>
        <Tool name="settings" label="Appearance and settings" onClick={()=>openMenu('settings')}/>
        <Tool name="help" label="Help and shortcuts" onClick={()=>showTour('help')}/>
      </div>
    </header>
    {tour&&<Guide start={tour} catalog={all} demo={demo} dark={dark} updatedAt={updatedAt} begin={()=>{showTour(null);setIntro(true);openPalette()}} exit={finishTour}/>}
    {menu&&<dialog className="workspaceMenu" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>setMenu('')} onClick={e=>{if(e.target===e.currentTarget)setMenu('')}}>
      <div className="stack">
      <div className="toolbar"><h2>{menu==='plans'?'My plans':'Settings'}</h2><Tool name="close" label="Close" onClick={()=>setMenu('')}/></div>
      {menu==='plans'?<>
        <form className="row" onSubmit={e=>{e.preventDefault();const name=String(new FormData(e.currentTarget).get('name')).trim();if(name)change({name});setMenu('')}}>
          <input aria-label="Plan name" defaultValue={planName} name="name" maxLength={38} required/><button>Rename</button>
        </form>
        <button onClick={()=>{reset(false);setMenu('')}}>New plan</button>
        <button onClick={()=>{reset(false,false,-1,true);setMenu('')}}>Duplicate plan</button>
        {pools.some(k=>plan.slots[k].length>0)&&<button onClick={()=>{reset(false,true);setMenu('')}}>New plan with these pools</button>}
        <DatasetStatus {...{label,updatedAt,sessionOnly,kind}}/>
        {updatedAt&&<p>{new Date(updatedAt).toLocaleString()} · {kind==='csv'?'File modification time':'Snapshot time'}</p>}
        <button onClick={()=>{setMenu('');upload()}}>Import offerings CSV</button>
        {local&&<button onClick={tryDemo}>{demo?'Use my offerings':'Try demo'}</button>}
        {copies.length>0&&<><h3>Previous plans</h3>{copies.map((c,i)=><button key={i} onClick={()=>{reset(false,false,i);setMenu('')}}>{c.name}</button>)}</>}
      </>:<>
        <label><input type="checkbox" checked={!disabled} onChange={()=>{flag('disabled',!disabled);disable(!disabled);setIntro(disabled)}}/> Show subject tips on new sessions</label>
        {!demo&&<ProgramSelect program={program} choose={switchProgram}/>}
        <label>Workspace density<select value={layout.density} onChange={e=>layoutSet({...layout,density:e.target.value})}>
          <option value="spacious">Spacious</option><option value="comfortable">Comfortable</option><option value="compact">Compact</option>
        </select></label>
        <button onClick={()=>{layoutSet(defaultLayout);hideLeft(false);hideRight(false);setFocus(false)}}>Reset layout</button>
        <button onClick={theme}>Use {dark?'light':'dark'} mode</button>
        <button onClick={()=>{reset(true);setMenu('')}}>Clear saved drafts</button>
      </>}
      </div>
    </dialog>}
    {refresh&&<div className="toast" role="status">{refresh}</div>}
    <section>
      <aside className="controlPanel">
        <nav className="tabbar">{['Subjects','Breaks','Preferences'].map(t=><button key={t} aria-pressed={leftTab===t} onClick={()=>setLeftTab(t)}>{t}{t==='Breaks'&&plan.rules.length>0?' '+plan.rules.length:''}</button>)}</nav>
        <div className="panelScroll stack" key={leftTab}>
          {leftTab==='Subjects'?<>
            {!demo&&<ProgramSelect program={program} choose={switchProgram}/>}
            <button className="addSubject" onClick={openPalette}><Icon name="plus"/> Add subject <kbd>Ctrl K</kbd></button>
            <Subjects program={program} requiredCatalog={requiredCatalog} palette={palette} intro={intro} close={()=>{setPalette(false);setIntro(false)}} plan={plan} catalog={all} result={result} change={change} select={select} assign={assign}/>
          </>:<Settings breaks={leftTab==='Breaks'} plan={plan} change={change} edit={edit}/>}
          {leftTab!=='Subjects'&&<details><summary>ⓘ {leftTab==='Breaks'?'Flexible breaks':'Limits & experimental mode'}</summary><p>{leftTab==='Breaks'?'Find an uninterrupted break within a time window.':'A shorter reset can produce schedules rejected at enrollment.'}</p><button onClick={()=>showTour(leftTab==='Breaks'?'breaks':'rules')}>Show me how</button></details>}
          {leftTab==='Preferences'&&!!teachers.length&&<details><summary>Instructor preferences</summary><div className="stack">
            {teachers.map(t=><label key={t}>{t}<select value={plan.excluded.includes(t)?'Exclude':plan.preferred.includes(t)?'Prefer':'Neutral'} onChange={e=>{
              const remove=(list:string[])=>list.filter(x=>x!==t)
              change({preferred:remove(plan.preferred).concat(e.target.value==='Prefer'?[t]:[]),excluded:remove(plan.excluded).concat(e.target.value==='Exclude'?[t]:[])})
            }}><option>Neutral</option><option>Prefer</option><option>Exclude</option></select></label>)}
          </div></details>}
        </div>
        <div className="generate stack">
          <label className="toolbar">Live generation<input type="checkbox" role="switch" checked={live} onChange={()=>setLive(!live)}/></label>
          <button className="primary" disabled={busy||!requiredCount(plan)} onClick={runNow}><Icon name="play"/>{busy?'Generating…':data&&live?'Regenerate':'Generate schedules'}</button>
        </div>
      </aside>
      {handle('left')}
      <div className="center stack">
        <div className="notices stack">
    {outside.length>0&&<p className="alert">No {program} or open sections for {outside.map(e=>e.code).join(', ')}. These subjects are still saved. Change your program or choose All programs in Subjects.</p>}
    {revisionNotice&&<p className="alert">{revisionNotice}</p>}
    {!program&&!demo&&sections.some(s=>!/^N/i.test(s.section.trim())&&plan.entries.some(e=>e.code===s.code&&e.kind==='required'))&&
      <p className="alert">All programs is on. This schedule includes program-specific sections. Choose your degree program in Subjects to restrict required classes.</p>}
    {message&&<p className="alert" role="alert">{message}</p>}
    {stale.map(e=><p key={e.code} className="alert">{e.code} · Pinned {e.pin} is unavailable. <button onClick={()=>update(e.code,{pin:''})}>Unpin</button></p>)}
    {plan.experimental&&<div className="alert">Experimental mode · {plan.gap} minute reset. <button onClick={()=>change({gap:60,experimental:false})}>Restore standard rules</button></div>}
        {error&&<div role="alert" className="alert">{error}</div>}
        {data&&!data.complete&&<div className="alert">Search paused. More schedules may exist. <button onClick={()=>run({plan,extended:true})}>Search for 12 seconds</button></div>}
        {!!result?.warnings.length&&<div role="alert" className="danger"><h2>NOT ENROLLABLE</h2>Violates the 60-minute class rule.{result.warnings.map(w=><div key={w}>{w}</div>)}<button onClick={()=>change({gap:60,experimental:false})}>Restore compatible settings</button></div>}
        {!!omitted.length&&<div className="alert"><strong>Preliminary schedule</strong> · {omitted.length} unresolved · {omitted.join(', ')}. Units shown cover selected subjects only.</div>}
        {result?.substitutions.map(f=><div key={f.kind} className="alert"><strong>{names[f.kind]} substitution</strong> · Using {f.replacements.join(', ')}. Priority options left out: {f.unused.join(', ')}. {data?.complete?'Current constraints or pins limit the priority choices.':'Search incomplete. A better match may exist.'}</div>)}
        {result&&pools.map(k=>plan.slots[k].length>0&&plan.extra[k]>0&&result.selected[k].length<target(plan,k)?<p key={k}>Optional {k} electives filled · {Math.max(0,result.selected[k].length-plan.slots[k].length)}/{plan.extra[k]}</p>:null)}
        {!!tba.length&&<div className="alert">Time unverified · {tba.map(s=>s.code+' '+s.section).join(', ')}. Conflicts may exist.</div>}
        {sections.some(s=>!s.slots)&&<div className="alert">Full sections · {sections.filter(s=>!s.slots).map(s=>s.code).join(', ')}</div>}
        </div>
        <div className="canvas">
          <Calendar missingTitles={Object.fromEntries((result?.omitted??[]).map(c=>[c,all[c]?.[0]?.title??'']))} dark={dark} title={planName} number={idx+1} active={active} focus={focus} expand={()=>{select('');setFocus(!focus)}} plan={plan} result={result} sections={sections} select={select} edit={edit}/>
          {!result&&<div className="empty" aria-live="polite">
            <h2>{busy?'Checking section combinations…':!requiredCount(plan)?'Add your first subject':data?data.complete?'No schedule fits these settings':'No match yet':error?'Check your settings':'Ready to generate'}</h2>
            {!requiredCount(plan)&&<><p>{demo?'Search by subject code or title.':'Find a code in myAdNU → My Credited Subjects for your upcoming semester.'}</p><button className="primary" onClick={openPalette}>+ Add first subject</button></>}
            {!live&&!!requiredCount(plan)&&!busy&&!data&&<button className="primary" onClick={runNow}>Generate schedules</button>}
            {data&&<><p>Constraints encountered during search</p>{data.reasons.map(r=><div key={r}>{r}</div>)}
              {data.suggestions.map(i=><div key={i}>A schedule fits without {plan.rules[i].name} ({time(plan.rules[i].start)} – {time(plan.rules[i].end)}). <button onClick={()=>edit(i,plan.rules[i])}>Review rule</button></div>)}
              {!plan.partial&&<button onClick={()=>change({partial:true})}>Try partial schedules</button>}</>}
          </div>}
          {focus&&!!count&&<Pager idx={idx} count={count} choose={pick}/>}
        </div>
        {sections.length>0&&<details className="summaryList"><summary>Selected sections · {sections.length}</summary>{sections.map(s=><button className="summary" key={s.code} onClick={()=>select(s.code)}>
          <span>{s.code} · {s.section}　{s.title}　{s.units} units</span>
          <Badge kind={plan.entries.find(e=>e.code===s.code)!.kind}/>
        </button>)}</details>}
        {!!asyncs.length&&<p>Asynchronous · {asyncs.map(s=>s.code).join(', ')}</p>}
        {sections.some(s=>s.bracketed)&&<p>Bracketed units are included at face value. Verify credit with the university.</p>}

      </div>
      {handle('right')}
      <aside className="results">
        {current?<div className="stack drawer">
        <div className="toolbar"><h2>{active} · {catalog[active]?.[0]?.title||'No offerings'}</h2><button onClick={()=>select('')}>Done</button></div>
        <div><Badge kind={current.kind}/> {assignment&&'Fulfills '+assignment}</div>
        {activePool?<><PreferencePicker item={current} update={patch=>update(active,patch)}/>
          {current.paused?<button onClick={()=>update(active,{paused:false})}>Resume paused option</button>:
            <label><input type="checkbox" checked={current.must} disabled={!!pinnedAtLimit&&!current.pin&&!current.must} onChange={()=>update(active,{must:!current.must})}/> Must take this subject</label>}
          {result?.picks[active]&&!current.pin&&(!swapping?<button onClick={()=>swapMode(true)}>Change elective</button>:
            <Swap plan={plan} catalog={catalog} revision={revision} code={active} result={result} replace={next=>{
              change({entries:plan.entries.map(e=>e.code===active?{...e,must:false,paused:true}:e.code===next?{...e,must:true,paused:false}:e)})
              select('')
            }}/>)}
          {pinnedAtLimit&&!current.pin&&!current.must&&<p className="alert">All requested slots are pinned. Release a pin or add an extra slot first.</p>}
        </>:<label><input type="checkbox" checked={current.must} onChange={()=>update(active,{must:!current.must})}/> Must include in partial plans</label>}
        <div className="row">{Array.from({length:10},(_,i)=><button key={i} className={'swatch c'+i} aria-label={'Subject color '+(i+1)} aria-pressed={i===current.color} onClick={()=>update(active,{color:i})}/>)}</div>
        {catalog[active]?.map(s=><div className="sectionCard" key={s.section}
          ref={selectedSection===s.section?selectedCard:null} aria-current={selectedSection===s.section}>
          {selectedSection===s.section&&<span className={'currentSection c'+current.color}><Icon name="check" size={14}/> Current section</span>}
          <strong>{s.section} · {s.slots} open</strong>
          {!s.meetings.length&&<p>Asynchronous</p>}
          {s.meetings.map((m,i)=><p key={i}>{m.day?days[codes.indexOf(m.day)]:''} {m.start===null?'Time TBA':time(m.start)+' – '+time(m.end!)} · {m.room||'Room TBA'} · {m.instructor||'Instructor TBA'}</p>)}
          <div className="row">
            <button disabled={!!pinnedAtLimit&&!current.pin&&!current.must} onClick={()=>update(active,{paused:false,pin:current.pin===s.section?'':s.section,omit:current.omit.filter(v=>v!==s.section)})}>{current.pin===s.section?'Unpin':'Pin'}</button>
            <button onClick={()=>update(active,{pin:current.pin===s.section?'':current.pin,omit:toggle(current.omit,s.section)})}>{current.omit.includes(s.section)?'Restore':'Exclude'}</button>
          </div>
        </div>)}
      </div>:<>
          <h2>Schedules</h2>
          <Results plan={plan} catalog={catalog} data={data} idx={idx} prelim={prelim} busy={busy} choose={pick}
            switchTab={v=>{tab(v);show(0)}} more={()=>{
              const next={...plan,limit:plan.limit+10}
              setPlan(next);run({plan:next,extended:trigger.extended})
            }}/>
        </>}
      </aside>
    </section>
    <nav className="mobileNav">{['subjects','calendar','results'].map(v=><button key={v} aria-pressed={mobile===v} onClick={()=>{setFocus(false);select('');go(v)}}>{v}</button>)}</nav>
    <footer><span className="online"/> On-device planning <span>{label} · {available.length} subjects</span><VisitCount/><span role="status">{saved}</span><button onClick={()=>showTour('help')}>Keyboard shortcuts</button></footer>
    {editing&&<dialog ref={node=>{if(node&&!node.open)node.showModal()}} onCancel={()=>editRule(null)}><h2>Time rule</h2><RuleEditor initial={editing.r} cancel={()=>editRule(null)} remove={editing.i<0?undefined:()=>{change({rules:plan.rules.filter((_,j)=>j!==editing.i)});editRule(null)}} save={r=>{
        const rules=plan.rules.slice();rules[editing.i<0?rules.length:editing.i]=r;change({rules});editRule(null)
      }}/></dialog>}
  </div>
}
if(import.meta.env.PROD&&'serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').catch(()=>console.warn('Offline caching is unavailable.'))
}
createRoot(document.getElementById('root')!).render(<App/>)
