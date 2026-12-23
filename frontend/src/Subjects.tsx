import {Icon,Tool} from './Icons'
import {useEffect,useState} from 'react'
import {runJob} from './browser'
import {names,entry,normalize,placeholder,pinError,pools,requiredCount,target,
  type Plan,type Pool,type Kind,type Entry,type Catalog,type Result} from './model'

type Props={palette:boolean,close:()=>void,plan:Plan,catalog:Catalog,change:(patch:Partial<Plan>)=>void,select:(code:string)=>void,result?:Result,assign:(slot:string,code:string)=>void}

export function Badge({kind}:{kind:Kind}){
  return <span className={'typeBadge '+(kind==='required'?'':kind==='course'?'elective':'general')}>{names[kind]}</span>
}

export function PreferencePicker({item,update}:{item:Entry,update:(patch:Partial<Entry>)=>void}){
  return <select aria-label={'Preference for '+item.code} value={item.preference}
    onChange={e=>update({preference:e.target.value as Entry['preference']})}>
    <option>Neutral</option><option>Preferred</option><option>Priority</option>
  </select>
}

function Manage({plan,catalog,kind,apply,close}:{plan:Plan,catalog:Catalog,kind:Pool,apply:(entries:Entry[])=>void,close:()=>void}){
  const [draft,set]=useState(plan.entries)
  const [query,search]=useState('')
  const [paste,setPaste]=useState(false)
  const [text,write]=useState('')
  const options=draft.filter(e=>e.kind===kind)
  const count=target(plan,kind)
  const marked=options.filter(e=>e.preference==='Priority').length
  const codes=[...new Set(text.toUpperCase().split(/[\s,;]+/).filter(Boolean))]
  function add(items:string[]){
    const next=draft.slice()
    for(const code of items){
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
  return <dialog className="manage" ref={node=>{if(node&&!node.open)node.showModal()}} onCancel={close}>
    <div className="stack">
      <h2>{names[kind]}s</h2>
      <strong>{count} requested · {options.length} eligible · {options.filter(e=>catalog[e.code]).length} offered</strong>
      <p>Use your department’s announcement. SchedNU cannot verify eligibility for your program.</p>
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
      <div className="row actions"><button onClick={close}>Cancel</button>
        <button className="primary" disabled={!!blocked||!!(paste&&codes.length)} onClick={()=>apply(draft)}>Apply changes</button></div>
    </div>
  </dialog>
}

function Palette({catalog,plan,change,close}:Props){
  const [input,type]=useState('')
  const [kind,choose]=useState<Kind>('required')
  const [pos,point]=useState(0)
  const [note,notify]=useState('')
  const bulk=/[,;\n]/.test(input)
  const code=normalize(input)
  const matches=kind==='required'&&!bulk?Object.keys(catalog).filter(c=>c.includes(code)||catalog[c][0].title.toUpperCase().includes(input.trim().toUpperCase())).sort((a,b)=>Number(b===code)-Number(a===code)).slice(0,40):[]
  function add(items:string[]){
    const slots={...plan.slots}
    let entries=plan.entries.slice()
    const added:string[]=[]
    for(const c of new Set(items.map(normalize).filter(Boolean))){
      const existing=entries.find(e=>e.code===c)
      const slot=placeholder({...plan,slots},c)
      if(slot===kind||(kind==='required'&&existing?.kind==='required'))continue
      if((existing||slot)&&!confirm('Move '+c+' to '+names[kind]+'? Its previous role will be removed.'))continue
      if(slot)slots[slot]=slots[slot].filter(x=>x!==c)
      entries=entries.filter(e=>e.code!==c)
      if(kind==='required')entries.push({...entry(c,entries.length),color:existing?.color??entries.length%10})
      else slots[kind]=[...slots[kind],c]
      added.push(c)
    }
    if(!added.length){notify('No new codes to add.');return}
    if(requiredCount({...plan,entries,slots})>40){notify('Choose up to 40 requirements.');return}
    change({slots,entries});notify('Added '+added.join(', '));type('');point(0)
  }
  return <dialog className="palette" ref={el=>{if(el&&!el.open){el.showModal();el.querySelector('input')?.focus()}}} onCancel={close}>
    <div className="toolbar"><h2>Add subjects</h2><Tool name="close" label="Close subject search" onClick={close}/></div>
    <div className="tabbar">{(Object.keys(names) as Kind[]).map(k=><button key={k} aria-pressed={kind===k} onClick={()=>{choose(k);point(0);notify('')}}>{names[k]}</button>)}</div>
    <div className="searchbar"><Icon name="search"/><input autoFocus aria-label="Subject search" placeholder={kind==='required'?'Search code or title, or paste several codes':'Enter curriculum codes'} value={input}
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
    {kind!=='required'&&<p>Each placeholder requests one {names[kind].toLowerCase()}. Add approved options in the Subjects panel.</p>}
    <div className="choices">{matches.map((c,i)=><button key={c} id={'match-'+i} className={i===pos?'highlight':''} onClick={()=>add([c])}>
      <strong>{c}</strong><span>{catalog[c][0].title}</span><span>{plan.entries.some(e=>e.code===c&&e.kind==='required')?'Added':catalog[c][0].units+' units'}</span>
    </button>)}</div>
    {!matches.length&&code&&<button className="primary" onClick={()=>add(input.split(/[,;]+/))}>{bulk?'Add codes':'Add '+code}</button>}
    <div className="toolbar"><p role="status">{note||'↑ ↓ Navigate · Enter to add · Separate codes with commas'}</p><button onClick={close}>Done</button></div>
  </dialog>
}

export function Subjects(props:Props){
  const {plan,catalog,change,select,result,assign}=props
  const [manage,open]=useState<Pool>()
  const required=plan.entries.filter(e=>e.kind==='required')
  return <>
    {props.palette&&<Palette {...props}/>}
    <details open><summary>Required <span>{required.length}</span></summary>
    {!required.length&&<p>Add your regular classes or elective requirements to start planning.</p>}
      {required.map(e=><div className="row subjectline" key={e.code}>
        <button className="subject" onClick={()=>select(e.code)}><i className={'c'+e.color}/><div><strong>{e.code}</strong>
        <p>{catalog[e.code]?.[0]?.title||'No offerings found'}</p>
        <span>{catalog[e.code]&&catalog[e.code][0].units+' units · '+catalog[e.code].length+' sections'} {e.pin?'· Pinned '+e.pin:result?.picks[e.code]?'· '+result.picks[e.code]:''}{e.must?' · Must include':''}</span></div></button>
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
