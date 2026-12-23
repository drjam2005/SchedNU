import {useState} from 'react'
import {codes,days,freshRule,time,type Plan,type Rule} from './model'

const hhmm=(v:number)=>[Math.floor(v/60),v%60].map(n=>String(n).padStart(2,'0')).join(':')
const mins=(s:string)=>s?Number(s.slice(0,2))*60+Number(s.slice(3)):NaN
export function RuleEditor({initial,save,cancel,remove}:{initial:Rule,save:(r:Rule)=>void,cancel:()=>void,remove?:()=>void}){
  const [r,set]=useState(initial)
  const patch=(value:Partial<Rule>)=>set({...r,...value})
  return <form className="editor stack" onSubmit={e=>{e.preventDefault(); save({...r,name:r.name.trim()||r.type})}}>
    <select aria-label="Rule type" value={r.type} onChange={e=>patch({type:e.target.value})}>
      {['Fixed','Flexible','Available','Commitment','Class'].map((v,i)=><option key={v} value={v}>{['Fixed break','Flexible break','Available hours','Personal commitment','Custom class'][i]}</option>)}
    </select>
    <input aria-label="Rule name" placeholder="Name (optional)" value={r.name} onChange={e=>patch({name:e.target.value})}/>
    <div className="chips">{days.map((d,i)=><button type="button" key={d} aria-pressed={r.days.includes(codes[i])} onClick={()=>patch({days:r.days.includes(codes[i])?r.days.replace(codes[i],''):r.days+codes[i]})}>{d}</button>)}</div>
    <div className="pair">{(['start','end'] as const).map(k=><label key={k}>{k==='start'?'From':'Until'}<input type="time" required value={Number.isFinite(r[k])?hhmm(r[k]):''} onChange={e=>patch({[k]:mins(e.target.value)})}/></label>)}</div>
    {r.type==='Flexible'&&<label>Length (minutes)<input type="number" min={1} max={r.end-r.start} required value={r.duration||''} onChange={e=>patch({duration:+e.target.value})}/></label>}
    {r.type==='Available'&&<p>Only these hours are allowed on selected days. Add another window to extend them.</p>}
    <div className="row"><button className="primary" disabled={!r.days||!(r.end>r.start)}>Apply</button><button type="button" onClick={cancel}>Cancel</button>{remove&&<button type="button" onClick={remove}>Delete</button>}</div>
  </form>
}
export function Settings({plan:p,change,edit,breaks}:{breaks:boolean,plan:Plan,change:(v:Partial<Plan>)=>void,edit:(index:number,r:Rule)=>void}){
  if(breaks)return <>
    <h3>Breaks & availability</h3>
    {p.rules.map((r,i)=><button className="rule" key={i} onClick={()=>edit(i,r)}>{r.name} · {days.filter((_,j)=>r.days.includes(codes[j])).join(' ')}<br/>{time(r.start)} – {time(r.end)}</button>)}
    <button onClick={()=>edit(-1,freshRule)}>+ Add time rule</button>
  </>
  return <>
    <label>Rank by<select value={p.preset} onChange={e=>change({preset:e.target.value})}>{['Balanced','Early Bird','Night Owl','Compact','Fewer Campus Days'].map(s=><option key={s}>{s}</option>)}</select></label>
    <label>Elective preferences<select value={p.strength} onChange={e=>change({strength:e.target.value})}>
      {['Schedule first','Balanced','Electives first'].map(v=><option key={v}>{v}</option>)}
    </select></label>
    <label><input type="checkbox" checked={p.maximize} onChange={()=>change({maximize:!p.maximize})}/> Maximize subject count</label>
    <label><input type="checkbox" checked={p.partial} onChange={()=>change({partial:!p.partial})}/> Allow missing required classes</label>
    {p.partial&&<p>Pins and must-includes stay mandatory.</p>}
    <label><input type="checkbox" checked={p.full} onChange={()=>change({full:!p.full})}/> Include full sections</label>
    <details><summary>Limits & experimental mode</summary><div className="stack">
      <label>Consecutive classes<select value={p.maxRun} onChange={e=>change({maxRun:+e.target.value})}><option>1</option><option>2</option></select></label>
      <label><input type="checkbox" checked={p.experimental} onChange={()=>{
        if(p.experimental)change({experimental:false,gap:60})
        else if(confirm('Shorter gaps can produce schedules rejected by myAdNU. Enable experimental mode?'))change({experimental:true})
      }}/> Experimental mode</label>
      <label>Reset gap (minutes)<input type="number" min={p.experimental?1:60} max={1440} value={p.gap||''} onChange={e=>change({gap:+e.target.value})}/></label>
      <p>Leave optional limits blank to disable.</p>
      {Object.entries({units:'Total units',days:'Campus days',classes:'Classes per day',minutes:'Class minutes per day',span:'Campus minutes per day',idle:'Idle minutes per day'}).map(([k,v])=><label key={k}>{v}<input type="number" min={0} step={k==='units'?0.5:1} value={p.limits[k]??''} onChange={e=>{
        const limits={...p.limits}
        if(e.target.value)limits[k]=+e.target.value
        else delete limits[k]
        change({limits})
      }}/></label>)}
    </div></details>
  </>
}
