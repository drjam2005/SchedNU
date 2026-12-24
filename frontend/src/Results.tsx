import {useEffect,useRef,useState} from 'react'
import {codes,days,hours,time,names,pools,type Catalog,type Plan,type Result,type ResponseData} from './model'
import {Tool,Icon} from './Icons'

export function MiniWeek({r,catalog,plan}:{r:Result,catalog:Catalog,plan:Plan}){
  const meetings=Object.entries(r.picks).flatMap(([code,id])=>{
    const color=plan.entries.find(e=>e.code===code)?.color
    return catalog[code]?.find(s=>s.section===id)?.meetings.map(m=>({...m,color}))??[]
  })
  const blocks=meetings.flatMap(m=>m.day&&m.start!==null&&m.end!==null?
    [{day:m.day,start:m.start,end:m.end,color:m.color}]:[])
  const earliest=Math.min(...blocks.map(b=>b.start))
  const latest=Math.max(...blocks.map(b=>b.end))
  const n=blocks.some(b=>'SU'.includes(b.day))?7:5
  const start=Math.floor(Math.min(480,...blocks.map(b=>b.start))/60)*60
  const length=Math.ceil((Math.max(1020,...blocks.map(b=>b.end))-start)/60)*60
  return <><span className="mini" aria-hidden="true">
    {days.slice(0,n).map((day,i)=><span key={day}>{day.slice(0,n===7?2:3)}
      <span className="miniDay">{blocks.filter(b=>b.day===codes[i]).map((b,j)=>
        <span key={j} className={'c'+b.color} style={{top:(b.start-start)*100/length+'%',height:(b.end-b.start)*100/length+'%'}}/>)}</span>
    </span>)}
  </span>
    <div className="previewTimes">
      <span>Earliest start<b>{blocks.length?time(earliest):'—'}</b></span>
      <span>Latest end<b>{blocks.length?time(latest):'—'}</b></span>
    </div>
    {meetings.length>blocks.length&&<p className="miniStats">Provisional · Some times TBA</p>}
  </>
}

export function Pager({idx,count,choose}:{idx:number,count:number,choose:(i:number)=>void}){
  return <div className="pager">
    <Tool name="left" label="Previous schedule" disabled={!idx} onClick={()=>choose(idx-1)}/>
    <label><input type="number" key={idx} aria-label="Schedule number" min={1} max={count} defaultValue={idx+1}
      onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
      onBlur={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>0&&n<=count)choose(n-1);else e.target.value=String(idx+1)}}/> of {count}</label>
    <Tool name="right" label="Next schedule" disabled={idx>=count-1} onClick={()=>choose(idx+1)}/>
  </div>
}

type Props={catalog:Catalog,plan:Plan,data?:ResponseData,idx:number,prelim:boolean,choose:(i:number)=>void,
  switchTab:(v:boolean)=>void,more:()=>void,busy:boolean}
export function Results({catalog,plan,data,idx,prelim,choose,switchTab,more,busy}:Props){
  const [hover,setHover]=useState<number>()
  const [focus,setFocus]=useState<number>()
  const list=useRef<HTMLDivElement>(null)
  const page=prelim?data?.preliminary:data?.full
  const rows=page?.results??[]
  const preview=rows[hover??focus??idx]?hover??focus??idx:idx
  const r=rows[preview]??rows[idx]
  useEffect(()=>{setHover(undefined);setFocus(undefined)},[prelim,idx,data])
  useEffect(()=>{
    const el=list.current?.querySelector<HTMLElement>('[aria-pressed=true]')
    if(el)el.scrollIntoView?.({block:'nearest'})
    else if(list.current)list.current.scrollTop=0
  },[idx])
  const button=(v:boolean)=><button aria-pressed={prelim===v} disabled={!(v?data?.preliminary:data?.full)?.count}
    onClick={()=>switchTab(v)}>{v?'Preliminary':'Complete'}</button>
  return <div className="resultBody" onKeyDown={e=>{
    if(e.target instanceof HTMLInputElement||!rows.length)return
    const dir=['ArrowDown','ArrowRight'].includes(e.key)?1:['ArrowUp','ArrowLeft'].includes(e.key)?-1:0
    if(dir){e.preventDefault();const next=Math.min(rows.length-1,Math.max(0,idx+dir));choose(next)
      list.current?.querySelector<HTMLButtonElement>('[data-index="'+next+'"]')?.focus()}
  }}>
    <div className="tabbar">{button(false)}{button(true)}</div>
    {r&&page?<>
      <Pager idx={idx} count={rows.length} choose={choose}/>
      <div className="feature">
        <div className="row"><strong>#{preview+1}</strong>
          <span className={preview===0?'best':'viewing'}>{preview===0?(prelim?'Best preliminary':'★ Best match'):preview===idx?'Selected':'Preview'}</span>
        </div>
        <MiniWeek r={r} plan={plan} catalog={catalog}/>
        <div className="miniStats">{r.metrics.days} days · {r.metrics.units} units · {hours(r.metrics.idle)} idle</div>
        {!!r.warnings.length&&<strong className="invalid">NOT ENROLLABLE</strong>}
      </div>
      {pools.some(k=>plan.slots[k].length>0)&&<details className="assignments"><summary>Elective assignments</summary>
        {pools.map(k=>plan.slots[k].length>0&&<div key={k}><strong>{names[k]}s</strong>
          {plan.slots[k].map(c=><div key={c}>{c} → {r.assignments[c]||'Pending'}</div>)}
          {r.selected[k].filter(c=>!Object.values(r.assignments).includes(c)).map(c=><div key={c}>Extra · {c}</div>)}
        </div>)}</details>}
      {rows.length>1&&<><h3>Other schedules</h3>
        <div className="ranklist" ref={list}>
          {rows.map((item,i)=> i===0&&idx===0?null:<button key={i} data-index={i} className="rank" aria-pressed={idx===i}
            onMouseEnter={()=>setHover(i)} onMouseLeave={()=>setHover(undefined)}
            onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))setFocus(i)}} onBlur={()=>setFocus(undefined)}
            onClick={()=>choose(i)}>
            <strong>#{i+1}</strong><span>{i===0?'★ Best match':item.metrics.days+' days · '+hours(item.metrics.idle)+' idle'}</span>
            {item.warnings.length?<b title="Not enrollable">⚠</b>:<Icon name="right" size={15}/>}
          </button>)}
          {page.count>plan.limit&&plan.limit<100&&<button className="more" onClick={more}>Show more</button>}
        </div>
        <p className="hoverHint">Hover to preview · Click to select</p></>}
      <p className="resultCount">{page.distinct.toLocaleString()} combinations{page.count!==page.distinct?' · '+page.count.toLocaleString()+' assignments':''}{!data?.complete?' so far':''}</p>
    </>:<p className="waiting">{busy?'Finding schedules…':data?'No matching schedules. Check your constraints.':'Your ranked schedules will appear here.'}</p>}
  </div>
}
