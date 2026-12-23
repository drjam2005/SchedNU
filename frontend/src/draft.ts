import {type Plan,type Catalog} from './model'

export const draftKey=(demo:boolean)=>'schednu:planner:v2:'+(demo?'demo':'local')
type Before=Record<string,boolean>
type Draft={plan:Plan,live:boolean,before:Before}
export type Archived={name:string,plan:Plan,live:boolean}
export const archiveKey=(demo:boolean)=>draftKey(demo)+':previous'
export function archives(demo:boolean):Archived[]{
  try{return JSON.parse(localStorage.getItem(archiveKey(demo))||'[]')}
  catch{return []}
}
export function loadDraft(demo:boolean):Draft|undefined{
  try{
    const saved=JSON.parse(localStorage.getItem(draftKey(demo))||'null')
    if(saved?.plan?.slots&&Array.isArray(saved.plan.entries))return saved
  }catch{ /* Browser storage may be disabled. The save indicator reports this. */ }
}
export function saveDraft(demo:boolean,plan:Plan,live:boolean,catalog:Catalog){
  try{
    const before=Object.fromEntries(plan.entries.map(e=>[e.code,!!catalog[e.code]]))
    localStorage.setItem(draftKey(demo),JSON.stringify({plan,live,before}))
    return true
  }catch{return false}
}
export function changedOfferings(before:Before|Catalog|undefined,plan:Plan,catalog:Catalog){
  if(!before)return ''
  const changes=plan.entries.filter(e=>!!before[e.code]!==!!catalog[e.code])
  return changes.map(e=>e.code+(catalog[e.code]?' now offered':' no longer offered')).join(' · ')
}
