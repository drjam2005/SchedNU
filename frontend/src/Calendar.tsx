import {useRef,useState} from 'react'
import {Icon,Tool} from './Icons'
import {ExportDialog} from './ExportDialog'
import {names,fulfills,codes,days,time,hours,freshRule,type Plan,type Rule,type Section,type Result} from './model'

type Block={badge?:string,day:string,start:number,end:number,title:string,info:string,detail:string,color:string,code?:string,index?:number}
type Props={missingTitles?:Record<string,string>,guided?:()=>void,dark:boolean,title:string,number:number,plan:Plan,result?:Result,active:string,focus:boolean,expand:()=>void,sections:Section[],select:(code:string)=>void,edit:(i:number,r:Rule)=>void}
export default function Calendar({missingTitles,guided,dark,title,number,plan,result,active,focus,expand,sections,select,edit}:Props){
  const [exporting,setExporting]=useState(false)
  const [zoom,scale]=useState(1)
  const [weekend,setWeekend]=useState(false)
  const drag=useRef<number|null>(null)
  const blocks:Block[]=[]
  for(const s of sections){
    const subject=plan.entries.find(e=>e.code===s.code)!
    for(const m of s.meetings){
      if(m.day && m.start!==null && m.end!==null)blocks.push({day:m.day,start:m.start,end:m.end,
        code:s.code,title:s.code+' · '+s.section,info:m.room||'Room TBA',detail:m.instructor||'Instructor TBA',
        color:'c'+subject.color,badge:subject.kind==='required'?undefined:names[subject.kind]+' · '+(fulfills(result,s.code)||'Extra')})
    }
  }
  plan.rules.forEach((r,index)=>{
    if(!['Flexible','Available'].includes(r.type))for(const day of r.days)
      blocks.push({...r,index,day,title:r.name,info:r.type,detail:'',color:'rest'})
  })
  result?.breaks.forEach(b=>blocks.push({...b,title:b.name,info:'Flexible',detail:'',color:'rest'}))
  const first=Math.max(0,Math.floor(Math.min(480,...blocks.map(b=>b.start))/60))
  const last=Math.min(24,Math.ceil(Math.max(1020,...blocks.map(b=>b.end))/60))
  const required=blocks.some(b=>'SU'.includes(b.day))
  const visible=days.slice(0,weekend||required?7:5)
  const m=result?.metrics
  const minutes=(last-first)*60
  const offset=(el:HTMLDivElement,y:number)=>Math.floor((y-el.getBoundingClientRect().top)/el.clientHeight*minutes/15)*15+first*60
  return <article className="calendar">
    <div className="toolbar"><h2>Weekly schedule</h2>
      <div className="row calTools">
        <label><Icon name="zoom" size={16}/><select aria-label="Calendar zoom" value={zoom} onChange={e=>scale(+e.target.value)}>
        <option value={1}>Fit</option><option value={1.25}>125%</option><option value={1.5}>150%</option><option value={2}>200%</option></select></label>
        <button className="weekends" aria-label="Weekends" aria-pressed={weekend||required} disabled={required} onClick={()=>setWeekend(!weekend)}><Icon name="calendar" size={16}/><span>Weekends</span></button>
        <Tool name={focus?'close':'expand'} label={focus?'Exit focus mode':'Focus mode'} onClick={expand}/>
        <button className="exportButton" aria-label="Export PNG" title="Export PNG" disabled={!result} onClick={guided??(()=>setExporting(true))}><Icon name="download" size={16}/> <span>PNG</span></button>
      </div>
    </div>
    <div className="stats">{m?[m.units+' units',sections.length+' subjects',m.days+' campus days',hours(m.idle)+' idle'].map(s=><span key={s}>{s}</span>):'Your week at a glance'}</div>
    <div className="weekScroll">
      <div className="week grid" style={{gridTemplateColumns:'48px repeat('+visible.length+',minmax(94px,1fr))',height:zoom*100+'%',minHeight:((last-first)*47+40)*zoom}}>
        <div/>{visible.map(d=><b key={d}>{d}</b>)}
        <div>{Array.from({length:last-first},(_,i)=><div className="hour" style={{height:100/(last-first)+'%'}} key={i}>{time(60*(first+i)).replace(':00','')}</div>)}</div>
        {visible.map((d,j)=><div key={d} className="day" style={{backgroundSize:'100% '+100/(last-first)+'%'}} onPointerDown={e=>{
          if(e.target!==e.currentTarget||e.button!==0)return
          drag.current=offset(e.currentTarget,e.clientY)
          e.currentTarget.setPointerCapture(e.pointerId)
        }} onPointerCancel={()=>drag.current=null} onPointerUp={e=>{
          if(drag.current===null)return
          const a=drag.current,b=offset(e.currentTarget,e.clientY)
          drag.current=null
          edit(-1,{...freshRule,days:codes[j],start:Math.max(0,Math.min(a,b)),end:Math.min(1439,Math.max(a,b)+(a===b?60:15))})
        }}>
          {blocks.filter(b=>b.day===codes[j]).map((b,i)=>{
            const click=()=>b.code?select(b.code):edit(b.index!,plan.rules[b.index!])
            const period=time(b.start)+' – '+time(b.end)
            return <button key={(b.code??'rule')+i} className={'block '+b.color+(active&&b.code!==active?' mutedBlock':'')} aria-pressed={!!active&&active===b.code} title={[b.title,period,b.info,b.detail,b.badge].filter(Boolean).join(' · ')}
              onClick={click} onContextMenu={e=>{e.preventDefault();click()}}
              style={{top:'calc('+(b.start-first*60)*100/minutes+'% + 2px)',height:'calc('+(b.end-b.start)*100/minutes+'% - 4px)'}}>
              <strong>{!b.code&&<Icon name="coffee" size={15}/>}{b.title}</strong>
              <div>{period}</div>
              {b.badge&&<div className="badgeLine">{b.badge}</div>}
              {b.code&&<div><Icon name="room" size={13}/>{b.info}</div>}
              {b.code&&<div><Icon name="person" size={13}/>{b.detail}</div>}
            </button>
          })}
        </div>)}
      </div>
    </div>

    {exporting&&result&&<ExportDialog {...{dark,title,number,plan,result,sections,missingTitles}} close={()=>setExporting(false)}/>}
  </article>
}
