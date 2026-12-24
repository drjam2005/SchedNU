import {codes,days,pools,target,requiredCount,pinError,type Meeting,type Plan,type Page,type Result,type Section,type Catalog,type Pool,type ResponseData} from './model'

type Span=[number,number]
type Event=[number,number,string]
type Reason=(s:string)=>void
const presets:Record<string,string[]>={
  Balanced:['days','idle','imbalance','early','late'],
  'Early Bird':['start','late','idle','days'],
  'Night Owl':['early','idle','days','late'],
  Compact:['idle','days','imbalance'],
  'Fewer Campus Days':['days','imbalance','idle']
}
const clock=(n:number)=>[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':')
const byTime=(a:Span|Event,b:Span|Event)=>a[0]-b[0]||a[1]-b[1]

function free(a:number,b:number,occupied:Span[]){
  const out:Span[]=[]
  for(const [x,y] of occupied.sort(byTime)){
    if(x>a)out.push([a,Math.min(x,b)])
    a=Math.max(a,y)
    if(a>=b)return out
  }
  if(a<b)out.push([a,b])
  return out
}

function consecutive(day:string,events:Event[],gap:number,limit=2){
  let run:Event[]=[]
  for(const e of events){
    if(run.length&&e[0]-run[run.length-1][1]>=gap)run=[]
    run.push(e)
    if(run.length>limit){
      const chain=run.map(([a,b,c])=>c+' '+clock(a)+'–'+clock(b)).join(', ')
      const gaps=run.slice(1).map(([start],i)=>start-run[i][1]).join('/')
      return day+' · '+chain+'. Gaps '+gaps+' min. Need '+gap+' min after '+limit+' classes.'
    }
  }
}

function inspector(p:Plan,reason:Reason){
  const rules=[...codes].map(d=>p.rules.filter(r=>r.days.includes(d)))
  const over=(key:string,v:number)=>p.limits[key]!==undefined&&v>p.limits[key]
  return (selected:Section[],final=false)=>{
    const reject=(s:string)=>{reason(s);return null}
    const week:Event[][]=days.map(()=>[])
    let units=0
    for(const s of selected){
      units+=s.units
      for(const m of s.meetings)if(m.day&&m.start!==null&&m.end!==null)
        week[codes.indexOf(m.day)].push([m.start,m.end,s.code])
    }
    if(over('units',units))return reject('Unit limit exceeded')
    if(over('days',week.filter(d=>d.length).length))return reject('Campus day limit exceeded')
    const warnings:string[]=[],breaks:Result['breaks']=[],loads:number[]=[]
    let idle=0,start=0,late=0,minutes=0
    for(let i=0;i<7;i++){
      const meetings=week[i],rs=rules[i],name=days[i]
      if(!meetings.length&&!rs.length)continue
      const events=meetings.slice(),fixed:Span[]=[],windows:Span[]=[]
      for(const r of rs){
        if(r.type==='Available')windows.push([r.start,r.end])
        else if(r.type!=='Flexible'){
          fixed.push([r.start,r.end])
          if(r.type==='Class')events.push([r.start,r.end,r.name])
        }
      }
      events.sort(byTime)
      for(let j=1;j<events.length;j++)if(events[j][0]<events[j-1][1])
        return reject(name+' · '+events[j-1][2]+' overlaps '+events[j][2])
      for(const [a,b,c] of meetings){
        if(windows.length&&!windows.some(([x,y])=>x<=a&&y>=b))return reject(c+' outside '+name+' availability')
        for(const r of rs)if(!['Available','Flexible'].includes(r.type)&&a<r.end&&b>r.start)
          return reject(c+' conflicts with '+r.name+' on '+name)
      }
      const failure=consecutive(name,events,p.gap,p.maxRun)
      if(failure)return reject(failure)
      const warning=final&&consecutive(name,events,60)
      if(warning)warnings.push(warning)
      const occupied=meetings.map<Span>(([a,b])=>[a,b]).concat(fixed)
      const reserved=occupied.slice()
      for(const r of rs)if(r.type==='Flexible'){
        const gaps=free(r.start,r.end,occupied).filter(([a,b])=>b-a>=r.duration)
        if(!gaps.length)return reject('No '+r.duration+'-minute '+r.name+' on '+name)
        const a=(gaps.find(([v])=>events.length&&events[0][0]<=v&&v<events[events.length-1][1])||gaps[0])[0]
        reserved.push([a,a+r.duration])
        breaks.push({day:codes[i],start:a,end:a+r.duration,name:r.name,index:p.rules.indexOf(r)})
      }
      if(!meetings.length)continue
      meetings.sort(byTime)
      const a=meetings[0][0],b=meetings[meetings.length-1][1]
      const load=meetings.reduce((n,[x,y])=>n+y-x,0)
      // Idle time can shrink when more classes are added.
      const lost=final?free(a,b,reserved).reduce((n,[x,y])=>n+y-x,0):0
      for(const [k,v] of Object.entries({classes:meetings.length,minutes:load,span:b-a,idle:lost}))
        if(over(k,v))return reject(name+' exceeds daily '+k+' limit')
      loads.push(load);idle+=lost;start+=a;late+=b;minutes+=load
    }
    const imbalance=loads.length?Math.max(...loads)-Math.min(...loads):0
    return {warnings,breaks,metrics:{days:loads.length,units,idle,minutes,imbalance,early:1440*loads.length-start,start,late} as Record<string,number>}
  }
}

function compare(a:number[],b:number[]){
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i]
  return 0
}

// Materialize only displayed permutations, including alternative positions for unfilled slots.
function* assignments(labels:string[],items:string[]):Generator<Record<string,string>>{
  const reverse=items.length<labels.length
  const keys=reverse?items:labels,values=reverse?labels:items
  function* visit(i:number,remaining:string[],map:Record<string,string>):Generator<Record<string,string>>{
    if(i===keys.length){yield map;return}
    for(const x of remaining){
      const [key,value]=reverse?[x,keys[i]]:[keys[i],x]
      yield* visit(i+1,remaining.filter(v=>v!==x),{...map,[key]:value})
    }
  }
  yield* visit(0,values,{})
}

class Ranking{
  best?:number[]
  distinct=0
  count=0
  rows:{score:number[],result:Result}[]=[]
  constructor(private p:Plan){}
  add(coverage:number[],score:number[],result:Result){
    const cmp=this.best?compare(coverage,this.best):-1
    if(cmp>0)return
    if(cmp<0){this.best=coverage;this.distinct=this.count=0;this.rows=[]}
    this.distinct++
    let factor=1
    for(const k of pools){
      const a=this.p.slots[k].length,b=result.selected[k].length
      for(let i=0;i<Math.min(a,b);i++)factor*=Math.max(a,b)-i
    }
    this.count+=factor
    const index=this.rows.findIndex(item=>compare(score,item.score)<0)
    if(index<0)this.rows.push({score,result})
    else this.rows.splice(index,0,{score,result})
    if(this.rows.length>this.p.limit)this.rows.pop()
  }
  *variants(r:Result){
    for(const a of assignments(this.p.slots.course,r.selected.course))
      for(const b of assignments(this.p.slots.general,r.selected.general))
        yield {...r,assignments:{...a,...b}}
  }
  page():Page{
    const iterators=this.rows.map(row=>this.variants(row.result))
    const results:Result[]=iterators.map(it=>it.next().value!)
    for(const it of iterators)while(results.length<this.p.limit){
      const next=it.next()
      if(next.done)break
      results.push(next.value)
    }
    return {results,count:this.count,distinct:this.distinct}
  }
}

export type RankingHints={previous?:Record<string,string>,manual?:boolean}
export function solve(catalog:Catalog,p:Plan,ms=3000,firstOnly=false,hints:RankingHints={}):ResponseData{
  const end=performance.now()+ms
  if(requiredCount(p)<1||requiredCount(p)>40||p.entries.length>800)throw Error('Choose 1–40 requirements and up to 800 options.')
  const ids=[...p.entries.map(e=>e.code),...pools.flatMap(k=>p.slots[k])]
  if(new Set(ids).size!==ids.length)throw Error('Each code must belong to only one category.')
  if(pinError(p))throw Error('Too many pinned electives. Check your targets.')
  if(p.gap<1||p.gap>1440||(p.gap<60&&!p.experimental)||![1,2].includes(p.maxRun))throw Error('Check the reset gap and consecutive class limits.')
  if(Object.values(p.limits).some(v=>v<0))throw Error('Use nonnegative workload limits.')
  for(const r of p.rules)if(!r.days||!(0<=r.start&&r.start<r.end&&r.end<=1440)||
    (r.type==='Flexible'&&!(r.duration>0&&r.duration<=r.end-r.start)))throw Error('Check your break times and durations.')
  const reasons=new Map<string,number>()
  const note=(s:string)=>reasons.set(s,(reasons.get(s)??0)+1)
  const check=inspector(p,note)
  const entries=p.entries.filter(e=>e.kind==='required'||p.slots[e.kind].length)
  const required=entries.filter(e=>e.kind==='required').map(e=>e.code)
  const prior=hints.previous??{}
  const kept=new Set<Section>()
  const open=new Set<Section>()
  const periods=new Map<Section,Set<string>>()
  const period=(m:Meeting)=>m.start+'-'+m.end
  for(const code of required){
    for(const section of catalog[code]??[]){
      if(hints.manual&&/^N/i.test(section.section.trim()))open.add(section)
      if(prior[code]===section.section){
        kept.add(section)
        periods.set(section,new Set(section.meetings.filter(m=>m.start!==null&&m.end!==null).map(period)))
      }
    }
  }
  // Visit retained choices first even if the search reaches its time limit.
  const priority=(s:Section)=>Number(kept.has(s))*2+Number(open.has(s))
  const kinds=['required',...pools]
  const groups=entries.map(e=>{
    const all=catalog[e.code]||[]
    const allowed=all.filter(s=>!e.paused&&(!e.pin||s.section===e.pin)&&!e.omit.includes(s.section)&&
      (s.slots||p.full)&&!s.meetings.some(m=>m.instructor&&p.excluded.includes(m.instructor)))
    if(!allowed.length)note(e.code+(all.length?' · check slots, pin and exclusions':' · no offerings found'))
    const mandatory=!!(e.pin||e.must||(e.kind==='required'&&!p.partial))
    const options=allowed.filter(s=>check([s]))
    if(kept.size||open.size)options.sort((a,b)=>priority(b)-priority(a))
    return {e,mandatory,options}
  }).sort((a,b)=>Number(b.mandatory)-Number(a.mandatory)||kinds.indexOf(a.e.kind)-kinds.indexOf(b.e.kind)||
    Number(b.e.preference==='Priority')-Number(a.e.preference==='Priority')||a.options.length-b.options.length)
  const full=new Ranking(p),preliminary=new Ranking(p)
  const selected:Record<Pool,string[]>={course:[],general:[]}
  const chosen:Section[]=[]
  const meta=new Map(entries.map(e=>[e.code,e]))
  const order=presets[p.preset]||presets.Balanced
  let complete=true
  function record(){
    if(!chosen.length&&!pools.some(k=>p.slots[k].length))return
    const picks=Object.fromEntries(chosen.map(s=>[s.code,s.section]))
    const omitted=required.filter(c=>!picks[c])
    const coverage=[omitted.length,...pools.map(k=>Math.max(0,p.slots[k].length-selected[k].length))]
    const incomplete=coverage.some(Boolean)
    if(p.maximize)coverage.unshift(coverage.reduce((a,b)=>a+b,0))
    const matches=(type:string)=>chosen.filter(s=>meta.get(s.code)?.preference===type).length
    coverage.push(-matches('Priority'),-pools.reduce((n,k)=>n+Math.max(0,selected[k].length-p.slots[k].length),0))
    const ranking=incomplete?preliminary:full
    if(ranking.best&&compare(coverage,ranking.best)>0)return
    const info=check(chosen,true)
    if(!info)return
    const teachers=chosen.filter(s=>s.meetings.some(m=>m.instructor&&p.preferred.includes(m.instructor))).length
    const score=order.map(k=>info.metrics[k])
    score.splice(p.strength==='Schedule first'?score.length:p.strength==='Electives first'?0:1,0,-matches('Preferred'))
    const substitutions=pools.flatMap(kind=>{
      const unused=entries.filter(e=>e.kind===kind&&e.preference==='Priority'&&!picks[e.code]).map(e=>e.code)
      const replacements=selected[kind].filter(c=>meta.get(c)?.preference!=='Priority').slice(0,unused.length)
      return replacements.length?[{kind,unused,replacements}]:[]
    })
    // These are soft preferences. Never drop coverage or override a pin to keep a section.
    const stability:number[]=[]
    if(kept.size)stability.push(-chosen.filter(s=>kept.has(s)).length)
    if(open.size)stability.push(-chosen.filter(s=>open.has(s)).length)
    if(periods.size&&p.preset==='Balanced'){
      score.unshift(-chosen.filter(s=>!prior[s.code]&&meta.get(s.code)?.kind==='required'&&
        s.meetings.some(m=>chosen.some(other=>periods.get(other)?.has(period(m))))).length)
    }
    ranking.add(coverage,[...stability,-teachers,...score],{...info,preliminary:incomplete,picks,omitted,substitutions,
      assignments:{},selected:{course:[...selected.course],general:[...selected.general]}})
  }
  function visit(i:number){
    if(performance.now()>=end){complete=false;return}
    if(i===groups.length){record();return}
    const {e,options,mandatory}=groups[i]
    const list=e.kind==='required'?null:selected[e.kind]
    if(e.kind==='required'||selected[e.kind].length<target(p,e.kind)){
      for(const s of options){
        chosen.push(s);list?.push(e.code)
        if(check(chosen))visit(i+1)
        chosen.pop();list?.pop()
        if(!complete||(firstOnly&&(full.count||preliminary.count)))return
      }
    }
    if(!mandatory)visit(i+1)
  }
  if(!groups.some(g=>g.mandatory&&!g.options.length))visit(0)
  const suggestions:number[]=[]
  if(!firstOnly&&!full.count&&!preliminary.count&&complete){
    for(let i=0;i<p.rules.length&&suggestions.length<3&&performance.now()<end;i++){
      const trial=solve(catalog,{...p,rules:p.rules.filter((_,j)=>i!==j)},Math.min(150,end-performance.now()),true)
      if(trial.full.count||trial.preliminary.count)suggestions.push(i)
    }
  }
  return {full:full.page(),preliminary:preliminary.page(),complete,suggestions,
    reasons:[...reasons].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([s])=>s)}
}

export function replacements(catalog:Catalog,plan:Plan,old:string,picks:Record<string,string>){
  const original=plan.entries.find(e=>e.code===old)
  if(!original||original.kind==='required'||original.pin||!picks[old])throw Error('Choose an unpinned elective.')
  const others=plan.entries.filter(e=>e.code!==old&&picks[e.code])
  const options:Record<string,string>={}
  const end=performance.now()+3000
  for(const e of plan.entries){
    if(e.kind!==original.kind||picks[e.code])continue
    options[e.code]=catalog[e.code]?'Unchecked':'Awaiting offering'
    if(!catalog[e.code])continue
    for(const frozen of [true,false]){
      if(performance.now()>=end)break
      const entries=[...others,e].map(item=>({...item,kind:'required' as const,paused:false,
        pin:frozen&&item!==e?picks[item.code]:item.pin}))
      const r=solve(catalog,{...plan,entries,slots:{course:[],general:[]},extra:{course:0,general:0},partial:false},Math.min(200,end-performance.now()),true)
      if(r.full.count){options[e.code]=frozen?'Fits now':'Requires rearrangement';break}
      if(!frozen&&r.complete)options[e.code]='No compatible section'
    }
  }
  return {options}
}
