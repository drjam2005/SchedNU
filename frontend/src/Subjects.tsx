import {useEffect,useState} from 'react'
import {request,names,entry,normalize,placeholder,pinError,pools,requiredCount,target,
  type Plan,type Pool,type Kind,type Entry,type Catalog,type Result} from './model'

type Props={plan:Plan,catalog:Catalog,change:(patch:Partial<Plan>)=>void,select:(code:string)=>void,result?:Result,assign:(slot:string,code:string)=>void}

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

export function Subjects({plan,catalog,change,select,result,assign}:Props){
  const [input,type]=useState('')
  const [kind,choose]=useState<Kind>('required')
  const [manage,open]=useState<Pool>()
  const code=normalize(input)
  const existing=plan.entries.find(e=>e.code===code)
  const slot=placeholder(plan,code)
  const required=plan.entries.filter(e=>e.kind==='required')
  function add(){
    if(!code||slot===kind||(kind==='required'&&existing?.kind==='required'))return
    if((existing||slot)&&!confirm('Reclassify '+code+' as '+names[kind]+'? The previous role will be removed.'))return
    const slots={...plan.slots}
    if(slot)slots[slot]=slots[slot].filter(c=>c!==code)
    const entries=plan.entries.filter(e=>e.code!==code)
    if(kind==='required')entries.push({...entry(code,entries.length),color:existing?.color??entries.length%6})
    else slots[kind]=[...slots[kind],code]
    change({slots,entries});type('')
  }
  return <>
    <h2>Subjects · {requiredCount(plan)}</h2>
    <form className="stack" onSubmit={e=>{e.preventDefault();add()}}>
      <input placeholder={kind==='required'?'Enter subject code':kind==='course'?'e.g. CSEC002':'e.g. CSGE001'} list={kind==='required'?'codes':undefined}
        aria-label="Subject code" value={input} onChange={e=>type(e.target.value)}/>
      <datalist id="codes">{Object.keys(catalog).filter(c=>c.includes(code)).slice(0,60).map(c=><option key={c} value={c}>{catalog[c][0].title}</option>)}</datalist>
      <select aria-label="Subject type" value={kind} onChange={e=>choose(e.target.value as Kind)}>
        {Object.entries(names).map(([v,n])=><option key={v} value={v}>{n}</option>)}
      </select>
      {kind!=='required'&&<p>Add one curriculum code per requirement. Choose actual subjects under Manage options.</p>}
      <button className="primary" disabled={!code||slot===kind||(kind==='required'&&existing?.kind==='required')}>+ Add</button>
    </form>
    <details open><summary>Required · {result?required.filter(e=>result.picks[e.code]).length+'/':''}{required.length}</summary>
      {required.map(e=><div className="row subjectline" key={e.code}>
        <button className="subject" onClick={()=>select(e.code)}><i className={'c'+e.color}/><div><strong>{e.code}</strong> <Badge kind={e.kind}/>
        <p>{!catalog[e.code]?'No offerings found':e.pin?'Pinned · '+e.pin:(result?.picks[e.code]||catalog[e.code].length+' sections')}{e.must?' · Must include':''}</p></div></button>
        <button aria-label={'Remove '+e.code} onClick={()=>change({entries:plan.entries.filter(x=>x!==e)})}>×</button>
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
          <span className={'poolStatus '+status}>{status}</span>
          {slots.map(c=><div className="toolbar" key={c}>
            <strong>{c}</strong> → {result?.assignments[c]?<button onClick={()=>select(result.assignments[c])}>{result.assignments[c]}</button>:'Pending'}
            <button aria-label={'Remove '+c} onClick={()=>change({slots:{...plan.slots,[k]:slots.filter(x=>x!==c)}})}>×</button>
          </div>)}
          <p>{options.length} eligible · {offered} offered</p>
          {offered<n&&<p className="alert">Need {n-offered} more offered {k} elective{n-offered===1?'':'s'}.</p>}
          {result&&taken<n&&offered>=n&&<p className="alert">{n-taken} unresolved in this schedule. Review conflicts, slots and restrictions.</p>}
          <button aria-label={'Manage '+k+' options'} onClick={()=>open(k)}>Manage options</button>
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
export function Swap({plan,demo,revision,result,code,replace}:{plan:Plan,demo:boolean,revision:string,result:Result,code:string,replace:(s:string)=>void}){
  const [options,set]=useState<Record<string,string>>()
  const [error,fail]=useState('')
  useEffect(()=>{
    const abort=new AbortController()
    request<{options:Record<string,string>}>({plan,demo,revision,replace:code,picks:result.picks},abort.signal)
      .then(r=>{if(!abort.signal.aborted)set(r.options)})
      .catch(e=>{if(!abort.signal.aborted)fail(String(e))})
    return ()=>abort.abort()
  },[plan,result,demo,revision,code])
  return <div className="stack">
    <h3>Replace {code}</h3>
    <p>Choosing a replacement marks it Must take and pauses {code}. Resume it in Manage options.</p>
    {error||(!options?'Checking alternatives…':!Object.keys(options).length?'Add more candidates in Manage options.':
      Object.entries(options).map(([c,status])=><button key={c} disabled={!['Fits now','Requires rearrangement'].includes(status)} onClick={()=>replace(c)}>{c} · {status}</button>))}
  </div>
}
