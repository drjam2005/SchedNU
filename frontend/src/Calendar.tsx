import {useRef,useState} from 'react'
import {names,fulfills,codes,days,time,hours,freshRule,type Plan,type Rule,type Section,type Result} from './model'

type Block={badge?:string,day:string,start:number,end:number,title:string,info:string,detail:string,color:string,code?:string,index?:number}
type Props={plan:Plan,result:Result,sections:Section[],select:(code:string)=>void,edit:(i:number,r:Rule)=>void}
export default function Calendar({plan,result,sections,select,edit}:Props){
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
  result.breaks.forEach(b=>blocks.push({...b,title:b.name,info:'Flexible',detail:'',color:'rest'}))
  const first=Math.max(0,Math.floor((Math.min(510,...blocks.map(b=>b.start))-30)/60))
  const last=Math.min(24,Math.ceil((Math.max(990,...blocks.map(b=>b.end))+30)/60))
  const required=blocks.some(b=>'SU'.includes(b.day))
  const visible=days.slice(0,weekend||required?7:5)
  const m=result.metrics
  return <article className="calendar">
    <div className="toolbar"><h2>Weekly schedule</h2>
      <label><input type="checkbox" checked={weekend||required} disabled={required} onChange={()=>setWeekend(!weekend)}/> Weekends</label>
    </div>
    <div className="stats">{[m.units+' units',m.days+' campus days',hours(m.minutes)+' in class',hours(m.idle)+' idle'].map(s=><span key={s}>{s}</span>)}</div>
    <div className="overflow-auto">
      <div className="week grid" style={{gridTemplateColumns:'58px repeat('+visible.length+',minmax(112px,1fr))'}}>
        <div/>{visible.map(d=><b key={d}>{d}</b>)}
        <div>{Array.from({length:last-first},(_,i)=><div className="hour" key={i}>{time(60*(first+i)).replace(':00','')}</div>)}</div>
        {visible.map((d,j)=><div key={d} className="day" onPointerDown={e=>{
          if(e.target!==e.currentTarget||e.button!==0)return
          drag.current=Math.floor(e.nativeEvent.offsetY/15)*15+first*60
          e.currentTarget.setPointerCapture(e.pointerId)
        }} onPointerCancel={()=>drag.current=null} onPointerUp={e=>{
          if(drag.current===null)return
          const a=drag.current,b=Math.floor((e.clientY-e.currentTarget.getBoundingClientRect().top)/15)*15+first*60
          drag.current=null
          edit(-1,{...freshRule,days:codes[j],start:Math.max(0,Math.min(a,b)),end:Math.min(1439,Math.max(a,b)+(a===b?60:15))})
        }}>
          {blocks.filter(b=>b.day===codes[j]).map((b,i)=>{
            const click=()=>b.code?select(b.code):edit(b.index!,plan.rules[b.index!])
            const period=time(b.start)+' – '+time(b.end)
            return <button key={i} className={'block '+b.color} title={[b.title,period,b.info,b.detail,b.badge].filter(Boolean).join(' · ')}
              onClick={click} onContextMenu={e=>{e.preventDefault();click()}}
              style={{top:b.start-first*60+2,height:Math.max(12,b.end-b.start-4)}}>
              <strong>{b.title}</strong><div>{period}</div>{b.badge&&<div className="badgeLine">{b.badge}</div>}{(!b.badge||b.end-b.start>=75)&&<div>{b.info}</div>}{b.end-b.start>=90&&<div>{b.detail}</div>}
            </button>
          })}
        </div>)}
      </div>
    </div>
    <p className="hint">Select a class for section options. Drag across empty time to add a break.</p>
  </article>
}
