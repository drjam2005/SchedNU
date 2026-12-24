import {defaults,entry,freshRule,type Catalog,type Plan,type Section} from './model'
import {solve} from './solver'

export const lunch={...freshRule,name:'Lunch'}
export const slots={course:['Course elective 1','Course elective 2'],general:['General elective 1']}
export type Sample={catalog:Catalog,keys:string[],fictional:boolean}
const midday=(s:Section)=>s.meetings.some(m=>m.start!<780&&m.end!>720)

function fictional():Sample{
  const keys=['CSDC201','CSDC202','MATH101','ENG101','SOC101','CSEC101','CSEC102','CSEC103','CSEC104','CSEC105','CSGE101','CSGE102','CSGE103']
  const catalog:Catalog={}
  keys.forEach((code,i)=>{
    catalog[code]=(i?[[480,630,840][Math.floor((i-1)/4)]]:[720,540,900]).map((start,j)=>({
      code,title:['Programming','Data structures','Mathematics','English','Society'][i]||'Sample elective '+(i-4),
      section:'ABC'[j],slots:20,units:3,bracketed:false,
      meetings:[{start,end:start+75,day:i?'TWRF'[(i-1)%4]:'M',room:'Room '+(101+i),instructor:null}]
    }))
  })
  return {keys,catalog,fictional:true}
}

// Bound the exercise to three variants of one subject and one section per other code.
// Checking all thirteen together guarantees every subset is compatible.
export function prepare(source:Catalog,demo=false):Sample{
  if(demo)return fictional()
  const end=performance.now()+240
  const usable=Object.values(source).map(list=>list.filter(s=>s.slots>0&&s.meetings.length&&
    ![...slots.course,...slots.general].includes(s.code)&&
    s.meetings.every(m=>m.day&&'MTWRF'.includes(m.day)&&m.start!==null&&m.end!==null)))
  const options=usable.flat().filter(s=>!midday(s)).sort((a,b)=>a.meetings.length-b.meetings.length)
  for(const group of usable){
    const first=group.find(midday)
    if(!first)continue
    const variants=[first]
    for(const s of group){
      if(!midday(s)&&!variants.some(v=>v.meetings.map(m=>m.day!+m.start).join()===s.meetings.map(m=>m.day!+m.start).join()))variants.push(s)
      if(variants.length===3)break
    }
    if(variants.length!==3)continue
    const catalog:Catalog={[first.code]:variants}
    const keys=[first.code]
    for(const s of options){
      if(performance.now()>end)return fictional()
      if(catalog[s.code])continue
      catalog[s.code]=[s]
      const entries=[...keys,s.code].map((c,i)=>entry(c,i))
      if(solve(catalog,{...defaults,entries},30).full.count===3)keys.push(s.code)
      else delete catalog[s.code]
      if(keys.length===13)return {catalog,keys,fictional:false}
    }
  }
  return fictional()
}

export function practicePlan(sample:Sample,withLunch=false):Plan{
  return {...defaults,limit:100,entries:sample.keys.slice(0,5).map((c,i)=>entry(c,i)),rules:withLunch?[lunch]:[]}
}

export function matches(sample:Sample,plan:Plan){
  const data=solve(sample.catalog,plan,150)
  for(const page of [data.full,data.preliminary]){
    const seen=new Set<string>()
    page.results=page.results.filter(r=>{
      const id=JSON.stringify(r.picks)
      if(seen.has(id))return false
      seen.add(id)
      return true
    })
  }
  return data
}
