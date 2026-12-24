import {useState,useEffect,useMemo,useRef,type ReactNode} from 'react'
import {type Catalog,type Plan,entry,time,days,codes} from './model'
import {flag,lessons,script,tracks,type Lesson,type Step} from './lessons'
import {prepare,practicePlan,matches,lunch,slots,type Sample} from './practice'
import Calendar from './Calendar'
import {Results} from './Results'
import {RuleEditor} from './Rules'
import {ElectiveCount,Manage,Palette,PreferencePicker} from './Subjects'
import {ExportDialog} from './ExportDialog'
import {age,parseCSV} from './catalog'
import './guide.css'

type Props={start:Lesson|'help',catalog:Catalog,demo:boolean,dark:boolean,begin:()=>void,updatedAt?:string,exit:(finish?:boolean,preset?:string)=>void}
type Frame={step:Step,plan:Plan,index:number,active:string,branch:boolean,skipped:Step[],copy:string}
function Art(){
  return <div className="guideArt" aria-hidden="true">{[0,1,2,3,4].map(i=><i key={i}/>)}</div>
}

export function Guide(props:Props){
  const {start,catalog,demo,dark,begin,updatedAt,exit}=props
  const [view,setView]=useState<'help'|'tour'|'done'>(start==='help'?start:'tour')
  const [lesson,setLesson]=useState<Lesson>(start==='help'?'start':start)
  const [tab,setTab]=useState('Tutorials')
  const [sample,ready]=useState<Sample>()
  const [waiting,wait]=useState(false)
  const [keep,setKeep]=useState(false)
  const [preset,setPreset]=useState('')
  const [complete,setComplete]=useState(false)
  useEffect(()=>{
    if(view!=='tour'||sample)return
    const slow=setTimeout(()=>wait(true),300)
    const task=setTimeout(()=>{try{ready(prepare(catalog,demo))}catch{ready(prepare({},true))}},10)
    return ()=>{clearTimeout(slow);clearTimeout(task)}
  },[view,sample,catalog,demo])
  function launch(key:Lesson){
    setLesson(key);setKeep(false);setView('tour')
  }
  function tile(key:Lesson){
    const [name,detail,duration]=lessons[key]
    return <button key={key} className="lessonTile" onClick={()=>launch(key)}>
      <span><strong>{name}</strong><small>{detail}</small></span><span>{flag(key)?'✓ Replay':duration} ›</span>
    </button>
  }
  const list=Object.keys(lessons) as Lesson[]
  const touring=view==='tour'
  return <dialog aria-label={touring?'Tutorial mode':'SchedNU learning center'} className={'guide '+view} ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={e=>{e.preventDefault();exit()}}>
    {view==='help'&&<div className="stack">
      <div className="toolbar"><h2>Help & learning</h2><button aria-label="Close help" onClick={()=>exit()}>×</button></div>
      <div className="tabbar">{['Tutorials','Shortcuts','About'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</div>
      {tab==='Tutorials'?<div className="lessonList"><button className="primary" onClick={begin}>Add a subject to my plan</button>
        <p>Optional practice lessons · Separate from your plan</p>{list.slice(0,5).map(tile)}
        <details><summary>Advanced tutorials</summary>{list.slice(5).map(tile)}</details></div>:
        tab==='Shortcuts'?<><p>Ctrl + K · Add subjects</p><p>Ctrl + Z · Undo</p><p>Ctrl + Y or Ctrl + Shift + Z · Redo</p><p>F · Toggle focus mode</p><p>Arrow keys · Browse focused results</p><p>Drag across empty calendar time to add a break. Hover over a schedule to preview it.</p></>:
        <p>SchedNU is an independent student project. Drafts stay in this browser. Confirm eligibility and meeting times before enrollment.</p>}
    </div>}
    {touring&&(sample?<Walk {...{sample,lesson,dark,updatedAt}} exit={()=>exit()} finish={(done,choice)=>{
      if(done)flag(lesson,true)
      setComplete(done);setPreset(choice);setView('done')
    }}/>:<div role="status">{waiting?'Finding compatible sections…':''}</div>)}
    {view==='done'&&<div className="guideIntro stack">
      <Art/><h2>{complete?'✓ You’re ready to plan!':'Ready to try it yourself?'}</h2>
      <p>{complete?lessons[lesson][0]+' complete.':'Replay skipped steps anytime from Help.'} Your practice changes stay separate.</p>
      {complete&&lesson==='start'&&<div className="exampleGrid"><span>✓ Subjects and elective requirements</span><span>✓ Breaks and schedule preferences</span><span>✓ Comparing and exporting schedules</span></div>}
      {preset&&<label><input type="checkbox" checked={keep} onChange={()=>setKeep(!keep)}/> Keep my {preset} preference</label>}
      <button className="primary" onClick={()=>exit(true,keep?preset:undefined)}>Start planning →</button>
      <button onClick={()=>setView('help')}>Explore more tutorials</button>
    </div>}
  </dialog>
}

function Walk({sample,lesson,dark,updatedAt,finish,exit}:{sample:Sample,lesson:Lesson,dark:boolean,updatedAt?:string,finish:(done:boolean,preset:string)=>void,exit:()=>void}){
  const {keys,catalog}=sample
  const first=keys[0],course=keys.slice(5,10),general=keys.slice(10)
  const track:readonly Step[]=tracks[lesson]
  const elective:readonly Step[]=tracks.electives
  const makeOptions=(p:Plan)=>({...p,entries:[...p.entries,...course.map((v,i)=>entry(v,i+5,'course'))]})
  const [frames,setFrames]=useState<Frame[]>(()=>{
    let plan=practicePlan(sample,['export','preferences'].includes(lesson))
    if(lesson==='preliminary')plan=makeOptions({...plan,slots})
    if(lesson==='conflicts')plan={...plan,rules:[lunch,{...lunch,name:'All day',start:0,end:1440}]}
    return [{step:track[0],plan,index:0,active:first,branch:false,skipped:[],copy:'Sample semester'}]
  })
  const f=frames[frames.length-1]
  const {step,plan,branch}=f
  const [text,type]=useState('')
  const [phase,setPhase]=useState(0)
  const [note,report]=useState('')
  const [override,patch]=useState<Partial<Frame>>({})
  const stage=useRef<HTMLDivElement>(null)
  const working=override.plan??plan
  const data=useMemo(()=>matches(sample,working),[sample,working])
  const rows=data.full.results.length?data.full.results:data.preliminary.results
  const noon=rows.findIndex(r=>r.picks[first]===catalog[first][0].section)
  const choice=override.index??f.index
  const index=!working.rules.length&&noon>=0&&step!=='assign'&&step!=='exclude'
    ?Math.max(0,rows.findIndex(r=>r.picks[first]===catalog[first][0].section&&JSON.stringify(r.selected)===JSON.stringify(rows[choice]?.selected))) :choice
  const result=rows[index]??rows[0]
  const sections=useMemo(()=>Object.entries(result?.picks??{}).map(([c,id])=>catalog[c].find(s=>s.section===id)!),[result,catalog])
  const group=branch?elective:track
  const count=lesson==='start'&&!branch?7:group.length
  const pos=lesson==='start'&&!branch?[1,2,3,4,4,5,5,5,6,6,7,7][track.indexOf(step)]:group.indexOf(step)+1
  function reset(){type('');setPhase(0);report('');patch({})}
  function advance(update:Partial<Frame>={},skip=false,join=false){
    const skipped=skip?[...f.skipped,step]:f.skipped
    const next={...f,...override,...update,skipped}
    let dest:Step|undefined=group[group.indexOf(step)+1]
    if(join){dest='slots';next.branch=true}
    if(branch&&!dest){
      if(!skipped.some(s=>elective.includes(s)))flag('electives',true)
      dest='calendar';next.branch=false
    }
    if(!dest){
      if(lesson==='start')for(const k of ['breaks','preferences','export'] as const){
        if(!skipped.some(s=>(tracks[k] as readonly Step[]).includes(s)))flag(k,true)
      }
      finish(!skipped.some(s=>track.includes(s)),track.includes('rank')&&!skipped.includes('rank')?next.plan.preset:'')
      return
    }
    setFrames([...frames.slice(0,-1),{...f,...override},{...next,step:dest}]);reset()
  }
  function skip(){
    let p=plan
    if(step==='slots')p={...p,slots}
    if(step==='paste')p=makeOptions(p)
    if(step==='general')p=fill(p)
    if(step==='rule'||step==='blocked')p={...p,rules:[lunch]}
    if(step==='pin')p=pin(p)
    advance({plan:p},true)
  }
  function fill(p:Plan){return {...p,entries:[...p.entries,...general.map((c,i)=>entry(c,i+10,'general'))]}}
  function pin(p:Plan){return {...p,entries:p.entries.map((e,i)=>i?e:{...e,pin:catalog[first][0].section})}}
  useEffect(()=>{
    const el=stage.current
    el?.scrollTo?.(0,0)
    const spot:Partial<Record<Step,string>>={
      search:'.searchbar input',png:'.exportButton',results:'.rank',calendar:'.block',lunch:'.rest',
      breaks:'[aria-pressed]',paste:'button[aria-pressed=false]',preview:'input',priority:'select'
    }
    const target=el?.querySelector<HTMLElement>(spot[step]??'button:not(:disabled),input,select')
    if(target)target.dataset.hint='true'
    if(target instanceof HTMLInputElement&&matchMedia('(pointer: coarse)').matches)el?.focus({preventScroll:true})
    else target?.focus({preventScroll:true})
    target?.scrollIntoView?.({block:'nearest',inline:'nearest'})
  },[step])
  useEffect(()=>{if(note)stage.current?.scrollTo?.(0,0)},[note])
  const next=(label='Continue →')=><button className="primary" onClick={()=>advance()}>{label}</button>
  const action=(label:string,fn:()=>void)=><button className="primary" onClick={fn}>{label}</button>
  const planPatch=(p:Partial<Plan>)=>patch({plan:{...working,...p}})
  const assignments=<div className="exampleGrid" key={index}>{[...slots.course,...slots.general].map(c=><div key={c}>{c} → <strong>{result?.assignments[c]||'Pending'}</strong></div>)}</div>
  const calendar=<Calendar dark={dark} title="Tutorial" number={index+1} plan={working} result={result} sections={sections} active="" focus={false} expand={()=>{}} edit={()=>{}} guided={()=>{if(step==='png')advance()}} select={active=>{if(step==='calendar')advance({active})}}/>
  const planName=working.name||'Sample semester'
  let body:ReactNode
  switch(step){
    case 'add':body=<><strong>Subjects</strong>{action('+ Add subject',()=>advance())}
      <details><summary>Where do I find these?</summary>myAdNU → My Credited Subjects → Upcoming semester</details></>;break
    case 'search':body=<Palette catalog={catalog} plan={{...plan,entries:[]}} suggest={first} close={skip}
      change={v=>{if(v.entries?.length===1&&v.entries[0].code===first)advance()
        else report('Use '+first+' under Required to try the prepared schedule.')}}/>;break
    case 'types':body=<><strong>✓ {first} added, plus four sample subjects</strong>
      <div className="exampleGrid"><div>Required · {first}</div><div>Course electives · 2 needed</div><div>General electives · 1 needed</div></div>
      <p>Set your totals, then add eligible subjects under Manage options.</p>
      {action('Show me how · 90 sec',()=>advance({},false,true))}
      <button onClick={()=>advance()}>I understand →</button></>;break
    case 'slots':body=<ElectiveCount key={phase} plan={plan} kind={phase?'general':'course'} practice={phase?1:2}
      save={()=>phase?advance({plan:{...plan,slots}}):setPhase(1)}/>;break
    case 'missing':case 'pool':body=<><div className="alert">Preliminary schedule · {step==='missing'?1:3} unresolved</div>{assignments}
      {action('Manage options',()=>advance())}</>;break
    case 'paste':body=<Manage plan={plan} kind="course" suggest={course} catalog={Object.fromEntries(course.map(c=>[c,catalog[c]]))}
      close={skip} apply={entries=>{if(entries.length===10)advance({plan:{...plan,entries}})
        else report('Use the suggested list to add all five examples.')}}/>;break
    case 'priority':body=<><strong>Course options · Example only</strong>
      {working.entries.slice(5).map(e=><label className="toolbar" key={e.code}>{e.code}<PreferencePicker item={e} update={v=>planPatch({entries:working.entries.map(x=>x===e?{...e,...v}:x)})}/></label>)}
      {action('Apply changes',()=>working.entries.some(e=>e.preference==='Priority')?advance():report('Choose Priority for one option above.'))}</>;break
    case 'general':body=<><strong>General elective · 1 needed</strong>
      <p>{general.join(' · ')}</p>{action('Add three example options',()=>advance({plan:fill(plan)}))}</>;break
    case 'assign':{
      const alt=rows.findIndex(r=>r.picks[first]===result.picks[first]&&r.selected.general[0]===result.selected.general[0]&&r.selected.course.filter(c=>!result.selected.course.includes(c)).length===1)
      body=<><strong>2 of 5 course · 1 of 3 general</strong>{assignments}
        {alt>=0&&<button onClick={()=>patch({index:alt})}>Change elective</button>}
        {next()}</>;break
    }
    case 'calendar':case 'png':case 'lunch':body=<>{calendar}{step==='lunch'&&next()}</>;break
    case 'inspect':body=<><strong>{f.active} · {catalog[f.active][0].title}</strong>
      {catalog[f.active].map(s=><div className="exampleGrid" key={s.section}><b>{s.section}{result.picks[f.active]===s.section?' · Current':''}</b>
        {s.meetings.map((m,i)=><small key={i}>{days[codes.indexOf(m.day!)]} {time(m.start!)} – {time(m.end!)} · {m.room||'Room TBA'}</small>)}</div>)}{next('Done')}</>;break
    case 'pin':body=<><strong>{first} · {catalog[first][0].section}</strong>{action('Pin',()=>advance({plan:pin(plan)}))}</>;break
    case 'exclude':body=<><strong>{first} · Current section {result.picks[first]}</strong>
      {phase===2?next('Finish'):phase? action('Exclude',()=>{planPatch({entries:plan.entries.map((e,i)=>i?e:{...e,pin:'',omit:[catalog[first][0].section]})});setPhase(2)}):
      action('Unpin',()=>{planPatch({entries:plan.entries.map(e=>({...e,pin:''}))});setPhase(1)})}</>;break
    case 'breaks':body=<><div className="tabbar"><button disabled>Subjects</button><button aria-pressed={!!phase} onClick={()=>setPhase(1)}>Breaks</button><button disabled>Preferences</button></div>
      {phase>0&&action('+ Add time rule',()=>advance())}</>;break
    case 'rule':body=<><button onClick={()=>{setPhase(phase+1);report('')}}>Use suggested values · Mon–Fri</button>
      <RuleEditor key={phase} initial={lunch} cancel={()=>setPhase(phase+1)} save={r=>{
        if(r.type!=='Fixed'||r.start!==720||r.end!==780||r.days.length!==5||![...'MTWRF'].every(d=>r.days.includes(d)))report('Use the suggested weekday lunch to keep the sample schedules compatible.')
        else advance({plan:{...plan,rules:[r]},index:0})
      }}/><div className="flexExample">11 am <i>1 hour</i> 2 pm</div></>;break
    case 'rank':body=<><strong>Preferences · Rank by</strong>
      {['Balanced','Early Bird','Night Owl','Compact','Fewer Campus Days'].map((name,i)=><button key={name} aria-pressed={working.preset===name} onClick={()=>advance({plan:{...plan,preset:name},index:0})}>{name} · {['Balance your week','Earlier starts','Later starts','Less idle time','Fewer trips'][i]}</button>)}
      <small>Live generation · On</small></>;break
    case 'results':body=<><Results catalog={catalog} plan={{...working,limit:100}} data={data} idx={0} prelim={false} choose={i=>{if(i>0)advance({index:i})}} switchTab={()=>{}} more={()=>{}} busy={false}/>
      <details><summary>What do the numbers mean?</summary>Units measure academic load. Days count campus visits by day. The time range spans your earliest start and latest dismissal. Idle time is the gaps between classes.</details></>;break
    case 'preview':body=<><ExportDialog tutorial dark={dark} title="Sample schedule" number={index+1} plan={working} result={result} sections={sections} close={()=>advance()}/>{next('Finish tutorial')}</>;break
    case 'blocked':body=<><div className="alert">No schedule fits · {data.reasons[0]}</div><strong>Lunch · 12 pm – 1 pm</strong>{action('Remove all-day break',()=>advance({plan:{...plan,rules:[lunch]}}))}</>;break
    case 'reset':body=<><strong>Class A → 30 min → Class B → {phase||30} min → Class C</strong>
      <label>Second gap in minutes<input type="range" min="30" max="90" value={phase||30} onChange={e=>setPhase(+e.target.value)}/></label>
      {phase>=60?next('✓ Reset reached · Continue'):<div className="alert">NOT ENROLLABLE · Need one gap of at least 60 minutes.</div>}</>;break
    case 'strict':body=<><p>Consecutive class limit · 2</p><p>Reset gap · {phase?60:90} minutes</p>{phase?next('Finish'):action('Restore 60-minute reset',()=>setPhase(1))}</>;break
    case 'duplicate':body=<>{phase?action('Duplicate plan',()=>advance({plan:{...plan,name:'Sample semester copy'}})):action('My plans · '+planName,()=>setPhase(1))}</>;break
    case 'rename':body=<><label>Plan name<input value={text} placeholder={planName} onChange={e=>type(e.target.value)}/></label>
      {action('Rename',()=>text.trim()&&text.trim()!==f.copy?advance({plan:{...plan,name:text.trim()}}):report('Try “Morning classes”.'))}</>;break
    case 'restore':body=<><strong>Current · {planName}</strong><p>Previous plans</p>{phase?next('Finish'):action(f.copy,()=>{planPatch({name:f.copy});setPhase(1)})}</>;break
    case 'age':body=<><strong>{updatedAt?'Dataset updated '+age(updatedAt):'Fictional sample · No update time'}</strong>{next('Import CSV')}</>;break
    case 'import':body=<>{phase?<><strong>✓ Sample validated locally</strong>{next('Finish')}</>:action('Check sample CSV',()=>{
      parseCSV('SUBJECT CODE,SUBJECT,UNITS,SECTION,DAY - TIME,ROOM,INSTRUCTOR,OPEN SLOTS\nTEST101,Sample,3,A,MON 9:00AM - 10:00AM,R1,---,10')
      setPhase(1)
    })}</>;break
  }

  const wide=['calendar','lunch','png','preview'].includes(step)
  return <div className={'tourShell '+(wide?'wide':'')}>
    <div className="guideBar"><strong>Tutorial mode</strong><span>{sample.fictional?'Fictional data':'Sample selections'} · Your plans are safe</span>
      <button onClick={exit}>Exit tour ×</button></div>
    <div className="practice stack" tabIndex={-1} data-step={step} key={step} ref={stage}>
      <div className="guideLocation" aria-label="Planner area">{['Subjects','Calendar','Results'].map((v,i)=><span key={v} aria-current={i===(step==='results'?2:wide?1:0)}>{v}</span>)}</div>
      {note&&<p className="alert" role="alert">{note}</p>}
      {body}
    </div>
    <div className="coach stack" key={"hint-"+step} aria-live="polite">
      <div className="toolbar"><strong>{branch?'Electives':'Step'} {pos} of {count}</strong>
        <progress value={pos} max={count}/></div>
      <div className="coachText" role="status"><h2>{script[step][0]}</h2><p>{script[step][1]}</p></div>
      <div className="toolbar">
        <button disabled={frames.length===1} onClick={()=>{setFrames(frames.slice(0,-1));reset()}}>← Back</button>
        <button onClick={skip}>Skip step →</button>
      </div>
    </div>
  </div>
}
