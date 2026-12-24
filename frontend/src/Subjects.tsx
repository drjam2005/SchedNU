import {Icon,Tool} from './Icons'
import {useEffect,useState} from 'react'
import {runJob} from './browser'
import {flag} from './lessons'
import {names,entry,electiveSlots,normalize,placeholder,pinError,pools,requiredCount,target,
  type Plan,type Pool,type Kind,type Entry,type Catalog,type Result} from './model'

type Props={program?:string,requiredCatalog?:Catalog,intro?:boolean,palette:boolean,close:()=>void,plan:Plan,catalog:Catalog,change:(patch:Partial<Plan>)=>void,select:(code:string)=>void,result?:Result,assign:(slot:string,code:string)=>void}

export function Badge({kind}:{kind:Kind}){
  return <span className={'typeBadge '+(kind==='required'?'':kind==='course'?'elective':'general')}>{names[kind]}</span>
}

export function PreferencePicker({item,update}:{item:Entry,update:(patch:Partial<Entry>)=>void}){
  return <select aria-label={'Preference for '+item.code} value={item.preference}
    onChange={e=>update({preference:e.target.value as Entry['preference']})}>
    <option>Neutral</option><option>Preferred</option><option>Priority</option>
  </select>
}

export function Manage({plan,catalog,kind,apply,close,suggest}:{suggest?:string[],plan:Plan,catalog:Catalog,kind:Pool,apply:(entries:Entry[])=>void,close:()=>void}){
  const [draft,set]=useState(plan.entries)
  const [query,search]=useState('')
  const [paste,setPaste]=useState(false)
  const [text,write]=useState(suggest?.join(', ')||'')
  const options=draft.filter(e=>e.kind===kind)
  const count=target(plan,kind)
  const marked=options.filter(e=>e.preference==='Priority').length
  const codes=[...new Set(text.toUpperCase().split(/[\s,;]+/).filter(Boolean))]
  function add(items:string[]){
    const next=draft.slice()
    for(const code of items){
      if(suggest&&!suggest.includes(code))continue
      if(placeholder(plan,code))continue
      const i=next.findIndex(e=>e.code===code)
      if(i<0)next.push(entry(code,next.length,kind))
      else if(next[i].kind!==kind&&confirm('Move '+code+' from '+names[next[i].kind]+' to '+names[kind]+'? Its previous role will be removed.')){
        next[i]={...next[i],kind,must:false,paused:false}
      }
    }
    set(next)
  }
  const matches=Object.keys(catalog).filter(c=>!options.some(e=>e.code===c)&&!placeholder(plan,c)&&
    (c.includes(normalize(query))||catalog[c][0].title.toLowerCase().includes(query.trim().toLowerCase())))
  const update=(code:string,patch:Partial<Entry>)=>set(draft.map(e=>e.code===code?{...e,...patch}:e))
  const blocked=pinError({...plan,entries:draft})
  const content=<>
    <div className="stack">
      <h2>{names[kind]}s</h2>
      <strong>{count} requested · {options.length} eligible · {options.filter(e=>catalog[e.code]).length} offered</strong>
      <p>Add every approved option you’d consider. SchedNU will try to fit {count} distinct {count===1?'class':'classes'} into your week. Confirm eligibility with your department.</p>
      <div className="row"><button aria-pressed={!paste} onClick={()=>setPaste(false)}>Search offerings</button>
        <button aria-pressed={paste} onClick={()=>setPaste(true)}>Paste codes</button></div>
      {paste?<div className="stack">
        <textarea aria-label="Paste subject codes" placeholder="Separate codes with commas, spaces or new lines" rows={3} value={text} onChange={e=>write(e.target.value)}/>
        <div className="optionList">{codes.map(c=><p key={c}>{c} · {placeholder(plan,c)?'Placeholder · skipped':options.some(o=>o.code===c)?'Already added':catalog[c]?'Offered':'Awaiting offering'}</p>)}</div>
        <button disabled={!codes.length} onClick={()=>{add(codes);write('')}}>Add listed codes</button>
      </div>:<>
        <input aria-label="Search offerings" placeholder="Search code or title" value={query} onChange={e=>search(e.target.value)}/>
        <div className="optionList">{matches.map(c=><button key={c} onClick={()=>add([c])}>+ <strong>{c}</strong> · {catalog[c][0].title}</button>)}
          {!matches.length&&<p>No other matching offerings.</p>}</div>
        {normalize(query)&&!catalog[normalize(query)]&&!placeholder(plan,normalize(query))&&
          <button onClick={()=>{add([normalize(query)]);search('')}}>Add unlisted code {normalize(query)}</button>}
      </>}
      <h3>Selected options</h3>
      <p>{marked>count?'Choose '+count+' from '+marked+' priority subjects. ':'Priority subjects come first. '}Other options can fill gaps. Preferred subjects influence ranking. Section pins are mandatory.</p>
      {options.map(e=><div className="candidate" key={e.code}>
        <div><strong>{e.code}</strong> {e.pin&&' · Pinned '+e.pin}{e.must&&' · Must take'}
          {e.paused&&<button onClick={()=>update(e.code,{paused:false})}>Resume</button>}<p>{catalog[e.code]?catalog[e.code][0].title+' · '+catalog[e.code].length+' sections':'Awaiting offering'}</p></div>
        <PreferencePicker item={e} update={patch=>update(e.code,patch)}/>
        <button aria-label={'Remove option '+e.code} onClick={()=>set(draft.filter(x=>x!==e))}>×</button>
      </div>)}
      {blocked&&<p className="alert">Unpin a section before moving more subjects here.</p>}
      <div className="row actions">{suggest?<button onClick={()=>{setPaste(true);write(suggest.join(', '))}}>Use suggested list</button>:<button onClick={close}>Cancel</button>}
        <button className="primary" disabled={!!blocked||!!(paste&&codes.length)} onClick={()=>apply(draft)}>Apply changes</button></div>
    </div>
  </>
  return suggest?<div className="manage">{content}</div>:<dialog className="manage" ref={node=>{if(node&&!node.open)node.showModal()}} onCancel={close}>{content}</dialog>
}

export function ElectiveCount({plan,kind,save,explain=false,practice}:{
  plan:Plan,kind:Pool,save:(count:number)=>void,explain?:boolean,practice?:number
}){
  const current=plan.slots[kind].length
  const max=40-requiredCount(plan)+current
  const [value,set]=useState(String(current||Math.min(1,max)))
  const count=Number(value)
  const question='How many '+kind+' electives do you need?'
  const valid=value!==''&&Number.isInteger(count)&&count>=0&&count<=max
  const blocked=valid&&pinError({...plan,slots:electiveSlots(plan,kind,count)})===kind
  const error=!valid?'Enter a whole number from 0 to '+max+'.':blocked?'Unpin a section or clear a Must take choice before reducing this count.':
    practice&&count!==practice?'For this walkthrough, choose '+practice+'.':max===0?'Your plan already has 40 requirements.':''
  return <form className="electiveCount stack" onSubmit={e=>{e.preventDefault();if(!error)save(count)}}>
    <strong>{question}</strong>
    <div className="countControls">
      <button type="button" aria-label={'Decrease '+kind+' electives'} disabled={count<=0} onClick={()=>set(String(Math.max(0,count-1)))}>−</button>
      <input type="number" inputMode="numeric" aria-label={question} min={0} max={max} step={1} required value={value} onChange={e=>set(e.target.value)} onFocus={e=>e.target.select()}/>
      <button type="button" aria-label={'Increase '+kind+' electives'} disabled={count>=max} onClick={()=>set(String(Math.min(max,count+1)))}>+</button>
    </div>
    {current>0&&<small>Currently required · {current}. This replaces the total.</small>}
    {error?<p role="alert">{error}</p>:count===0?<p>Your eligible options will stay saved but inactive.</p>:
      <p>SchedNU will choose {count} {count===1?'subject':'different subjects'} from the options you add.</p>}
    <button className="primary" disabled={!!error}>{count===0?'Remove requirement':'Save count'}</button>
    {!practice&&<details className="inlineGuide" open={explain}>
      <summary>How {kind} electives work</summary>
      <p>Count the {kind} electives in My Credited Subjects. You don’t need their codes here.</p>
      <p>In Manage options, add {kind==='course'?'subjects approved for your degree program':'eligible subjects open across programs'}. You can list more than you need.</p>
      <p>Waiting for the official list? Leave options empty for a preliminary schedule.</p>
    </details>}
  </form>
}

export function Palette({catalog,program,fullCatalog=catalog,plan,change,close,suggest,intro,manage}:Pick<Props,'catalog'|'plan'|'change'|'close'|'intro'>&{program?:string,fullCatalog?:Catalog,suggest?:string,manage?:(k:Pool)=>void}){
  const [input,type]=useState('')
  const [kind,choose]=useState<Kind>('required')
  const [pos,point]=useState(0)
  const [note,notify]=useState('')
  const [explain,setExplain]=useState(false)
  const [addedKind,markAdded]=useState<Kind>()
  function switchKind(k:Kind){
    if(k===kind)return
    choose(k);point(0);notify('');markAdded(undefined)
    if(!suggest&&k!=='required'){
      setExplain(!flag('hint-'+k))
      flag('hint-'+k,true)
    }
  }
  const bulk=/[,;\n]/.test(input)
  const code=normalize(input)
  const unavailable=!!program&&!bulk&&!!code&&!catalog[code]&&!!fullCatalog[code]
  const matches=kind==='required'&&!unavailable&&!bulk?Object.keys(catalog).filter(c=>c.includes(code)||catalog[c][0].title.toUpperCase().includes(input.trim().toUpperCase())).sort((a,b)=>Number(b===code)-Number(a===code)).slice(0,40):[]
  function add(items:string[]){
    const slots={...plan.slots}
    let entries=plan.entries.slice()
    const added:string[]=[],blocked:string[]=[]
    for(const c of new Set(items.map(normalize).filter(Boolean))){
      if(program&&!catalog[c]){blocked.push(c);continue}
      const existing=entries.find(e=>e.code===c)
      const slot=placeholder({...plan,slots},c)
      if(existing?.kind==='required')continue
      if((existing||slot)&&!confirm('Move '+c+' to '+names[kind]+'? Its previous role will be removed.'))continue
      if(slot)slots[slot]=slots[slot].filter(x=>x!==c)
      entries=entries.filter(e=>e.code!==c)
      entries.push({...entry(c,entries.length),color:existing?.color??entries.length%10})
      added.push(c)
    }
    const skipped=blocked.length?'No '+program+' or open section for '+blocked.join(', ')+'.':''
    if(!added.length){notify(skipped||'No new codes to add.');return}
    if(requiredCount({...plan,entries,slots})>40){notify('Choose up to 40 requirements.');return}
    change({slots,entries});markAdded(kind);notify(['Added '+added.join(', '),skipped].filter(Boolean).join('. '));type('');point(0)
  }
  const content=<>
    <div className="toolbar"><h2>Add subjects</h2><Tool name="close" label="Close subject search" onClick={close}/></div>
    <div className="tabbar">{(Object.keys(names) as Kind[]).map(k=><button key={k} aria-pressed={kind===k} onClick={()=>switchKind(k)}>{names[k]}</button>)}</div>
    {intro&&kind==='required'&&<p className="inlineGuide" role="status">{addedKind?'Added to your plan. Choose Done when you’ve added all your classes.':'Search for a class you need, then select it to add it to your semester.'}</p>}
    {kind!=='required'?<>
      {addedKind===kind?<div className="inlineGuide" role="status">
        <strong>{plan.slots[kind].length} {kind} elective{plan.slots[kind].length===1?'':'s'} required</strong>
        <p>Choose eligible subjects now or come back after your department announces them.</p>
        <button className="primary" onClick={()=>manage?.(kind)}>Manage options →</button>
        <button onClick={()=>markAdded(undefined)}>Edit count</button>
      </div>:<ElectiveCount key={kind} plan={plan} kind={kind} explain={explain} save={count=>{
        if(suggest){notify('Choose Required for this step.');return}
        change({slots:electiveSlots(plan,kind,count)})
        if(!count){close();return}
        markAdded(kind)
      }}/>}
      <div className="toolbar"><p role="status">{note}</p><button onClick={close}>Done</button></div>
    </>:<>
    {suggest&&<button onClick={()=>{choose("required");type(suggest);point(0)}}>Use suggested subject · {suggest}</button>}
    {program&&<p className="programHint">Required · {program} and open (N) sections</p>}
    <div className="searchbar"><Icon name="search"/><input autoFocus aria-label="Subject search" placeholder="Search code or title, or paste several codes" value={input}
      onChange={e=>{type(e.target.value);point(0);notify('')}} onPaste={e=>{
        const text=e.clipboardData.getData('text')
        if(/[\r\n]/.test(text)){e.preventDefault();type(text.replace(/[\r\n]+/g,','));point(0)}
      }} onKeyDown={e=>{
        if(e.key==='Enter'){e.preventDefault();add(bulk?input.split(/[,;]+/):[matches[pos]||code])}
        if(matches.length&&['ArrowUp','ArrowDown'].includes(e.key)){
          e.preventDefault();const i=(pos+(e.key==='ArrowUp'?-1:1)+matches.length)%matches.length
          point(i);document.getElementById('match-'+i)?.scrollIntoView?.({block:'nearest'})
        }
      }}/></div>
    <div className="choices">{matches.map((c,i)=><button key={c} id={'match-'+i} className={i===pos?'highlight':''} onClick={()=>add([c])}>
      <strong>{c}</strong><span>{catalog[c][0].title}</span><span>{plan.entries.some(e=>e.code===c&&e.kind==='required')?'Added':catalog[c][0].units+' units'}</span>
    </button>)}</div>
    {program&&!matches.length&&code&&!bulk&&<p className="alert">No matching {program} or open section. Choose All programs in Subjects to search everything.</p>}
    {!matches.length&&code&&(!program||bulk)&&<button className="primary" onClick={()=>add(input.split(/[,;]+/))}>{bulk?'Add codes':'Add '+code}</button>}
    <div className="toolbar"><p role="status">{note||'↑ ↓ Navigate · Enter to add · Separate codes with commas'}</p><button onClick={close}>Done</button></div>
    </>}
  </>
  return suggest?<div className="palette">{content}</div>:<dialog className="palette" ref={el=>{if(el&&!el.open){el.showModal();el.querySelector('input')?.focus()}}} onCancel={close}>{content}</dialog>
}

export function Subjects(props:Props){
  const {plan,catalog,change,select,result,assign,requiredCatalog=catalog}=props
  const [manage,open]=useState<Pool>()
  const required=plan.entries.filter(e=>e.kind==='required')
  return <>
    {props.palette&&<Palette {...props} catalog={requiredCatalog} fullCatalog={catalog} manage={k=>{props.close();open(k)}}/>}
    <details open><summary>Required <span>{required.length}</span></summary>
    {!required.length&&<p>Add your regular classes or elective requirements to start planning.</p>}
      {required.map(e=><div className="row subjectline" key={e.code}>
        <button className="subject" onClick={()=>select(e.code)}><i className={'c'+e.color}/><div><strong>{e.code}</strong>
        <p>{catalog[e.code]?.[0]?.title||'No offerings found'}</p>
        <span>{requiredCatalog[e.code]?requiredCatalog[e.code][0].units+' units · '+requiredCatalog[e.code].length+' sections':catalog[e.code]?'Outside program':''} {e.pin?'· Pinned '+e.pin:result?.picks[e.code]?'· '+result.picks[e.code]:''}{e.must?' · Must include':''}</span></div></button>
        <Tool name="close" label={'Remove '+e.code} onClick={()=>change({entries:plan.entries.filter(x=>x!==e)})}/>
      </div>)}
    </details>
    {pools.map(k=>{
      const slots=plan.slots[k],n=slots.length
      const options=plan.entries.filter(e=>e.kind===k)
      if(!n)return options.length?<details key={k}><summary>Inactive {k} options · {options.length}</summary>
        <button onClick={()=>{if(confirm('Clear inactive '+k+' options?'))change({entries:plan.entries.filter(e=>e.kind!==k)})}}>Clear options</button></details>:null
      const offered=options.filter(e=>catalog[e.code]?.length).length
      const taken=result?.selected[k].length??0
      const status=taken>=n?'Fulfilled':!options.length?'Pending':result||offered<n?'Incomplete':'Configured'
      const pins=options.filter(e=>e.pin||e.must).length
      return <details key={k} className="pool" open>
        <summary>{names[k]}s · {Math.min(n,taken)}/{n}</summary>
        <div className="stack">
          <div className="progress" title={status}><div style={{width:Math.min(100,100*taken/n)+'%'}}/></div>
          {slots.map(c=><div className="toolbar" key={c}>
            <strong>{c}</strong> → {result?.assignments[c]?<button onClick={()=>select(result.assignments[c])}>{result.assignments[c]}</button>:'Pending'}
            <button aria-label={'Remove '+c} onClick={()=>change({slots:{...plan.slots,[k]:slots.filter(x=>x!==c)}})}>×</button>
          </div>)}
          <p>{options.length} eligible · {offered} offered · {status}</p>
          {offered<n&&<p className="alert">Need {n-offered} more offered {k} elective{n-offered===1?'':'s'}.</p>}
          {result&&taken<n&&offered>=n&&<p className="alert">{n-taken} unresolved in this schedule. Review conflicts, slots and restrictions.</p>}
          <button aria-label={'Manage '+k+' options'} onClick={()=>open(k)}><Icon name="settings" size={16}/> Manage options <Icon name="right" size={14}/></button>
          <details><summary>Sections & extras</summary>
            {result&&taken>0&&(taken>1||n>1)&&slots.map(c=><label key={c}>{c}
              <select aria-label={'Assignment for '+c} value={result.assignments[c]||''} onChange={e=>assign(c,e.target.value)}>
                <option value="" disabled>Pending</option>
                {result.selected[k].map(v=><option key={v}>{v}</option>)}
              </select>
            </label>)}
            <label>Additional electives<input type="number" min={Math.max(0,pins-n)} max={40} value={plan.extra[k]||''} placeholder="0"
              onChange={e=>change({extra:{...plan.extra,[k]:Math.max(0,Math.min(40,Math.floor(+e.target.value)))}})}/></label>
            {options.map(e=><button className="summary" key={e.code} onClick={()=>select(e.code)}>{e.code} · {e.paused?'Paused':e.pin?'Pinned '+e.pin:e.must?'Must take':e.preference}</button>)}
          </details>
        </div>
      </details>
    })}
    {manage&&<Manage plan={plan} catalog={catalog} kind={manage} close={()=>open(undefined)} apply={entries=>{change({entries});open(undefined)}}/>}
  </>
}
export function Swap({plan,catalog,revision,result,code,replace}:{plan:Plan,catalog:Catalog,revision:string,result:Result,code:string,replace:(s:string)=>void}){
  const [options,set]=useState<Record<string,string>>()
  const [error,fail]=useState('')
  useEffect(()=>{
    const abort=new AbortController()
    runJob<{options:Record<string,string>}>(catalog,{plan,replace:code,picks:result.picks},abort.signal)
      .then(r=>{if(!abort.signal.aborted)set(r.options)})
      .catch(e=>{if(!abort.signal.aborted)fail(String(e))})
    return ()=>abort.abort()
  },[plan,result,catalog,revision,code])
  return <div className="stack">
    <h3>Replace {code}</h3>
    <p>Choosing a replacement marks it Must take and pauses {code}. Resume it in Manage options.</p>
    {error||(!options?'Checking alternatives…':!Object.keys(options).length?'Add more candidates in Manage options.':
      Object.entries(options).map(([c,status])=><button key={c} disabled={!['Fits now','Requires rearrangement'].includes(status)} onClick={()=>replace(c)}>{c} · {status}</button>))}
  </div>
}
