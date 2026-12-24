export type Meeting={day:string|null,start:number|null,end:number|null,room:string|null,instructor:string|null}
export type Section={code:string,title:string,section:string,units:number,slots:number,meetings:Meeting[],bracketed:boolean,sample?:boolean}
export type Catalog=Record<string,Section[]>
export type Source={catalog:Catalog,demo:boolean,local:boolean,revision:string,kind:'demo'|'csv'|'shared',label:string,updatedAt?:string,sessionOnly?:boolean}
export const pools=['course','general'] as const
export type Pool=typeof pools[number]
export type Kind='required'|Pool
export const names={required:'Required',course:'Course elective',general:'General elective'}
export type Preference='Neutral'|'Preferred'|'Priority'
export type Entry={code:string,kind:Kind,paused?:boolean,preference:Preference,must:boolean,pin:string,omit:string[],color:number}
export type Rule={name:string,type:string,days:string,start:number,end:number,duration:number}
export type Plan={name?:string,entries:Entry[],rules:Rule[],gap:number,maxRun:number,experimental:boolean,full:boolean,partial:boolean,slots:Record<Pool,string[]>,extra:Record<Pool,number>,strength:string,maximize:boolean,preset:string,limits:Record<string,number>,preferred:string[],excluded:string[],limit:number}
export type Result={preliminary:boolean,selected:Record<Pool,string[]>,assignments:Record<string,string>,substitutions:{kind:Pool,unused:string[],replacements:string[]}[],picks:Record<string,string>,omitted:string[],metrics:Record<string,number>,warnings:string[],breaks:{day:string,start:number,end:number,name:string,index:number}[]}
export type Page={results:Result[],count:number,distinct:number}
export type ResponseData={full:Page,preliminary:Page,complete:boolean,reasons:string[],suggestions:number[]}
export const codes='MTWRFSU'
export const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
export const time=(v:number)=>(Math.floor(v/60)%12||12)+':'+String(v%60).padStart(2,'0')+(v%1440<720?' am':' pm')
export const hours=(v:number)=>Math.floor(v/60)+'h'+(v%60?' '+v%60+'m':'')
export const entry=(code:string,i:number,kind:Kind='required'):Entry=>({code,kind,preference:'Neutral',must:false,pin:'',omit:[],color:i%10})
export const defaults:Plan={entries:[],rules:[],gap:60,maxRun:2,experimental:false,full:false,partial:false,slots:{course:[],general:[]},extra:{course:0,general:0},strength:'Balanced',maximize:false,preset:'Balanced',limits:{},preferred:[],excluded:[],limit:10}
export const toggle=(items:string[],s:string)=>items.includes(s)?items.filter(v=>v!==s):[...items,s]
export const freshRule:Rule={type:'Fixed',name:'',days:'MTWRF',start:720,end:780,duration:60}
export const requiredCount=(p:Plan)=>p.entries.filter(e=>e.kind==='required').length+p.slots.course.length+p.slots.general.length
export const target=(p:Plan,k:Pool)=>p.slots[k].length+p.extra[k]
export const normalize=(s:string)=>s.trim().toUpperCase().replace(/\s+/g,'')
export const placeholder=(p:Plan,c:string)=>pools.find(k=>p.slots[k].includes(c))
export const fulfills=(r:Result|undefined,c:string)=>Object.entries(r?.assignments||{}).find(([,v])=>v===c)?.[0]
export const pinError=(p:Plan)=>pools.find(k=>p.slots[k].length&&p.entries.filter(e=>e.kind===k&&(e.pin||e.must)).length>target(p,k))

// Keep existing identifiers so older drafts and their assignments still work.
export function electiveSlots(plan:Plan,kind:Pool,count:number){
  const current=plan.slots[kind]
  const max=40-requiredCount(plan)+current.length
  if(!Number.isInteger(count)||count<0||count>max)throw Error('Invalid elective count')
  const next=current.slice(0,count)
  for(let i=1;next.length<count;i++){
    const label=names[kind]+' '+i
    if(!next.includes(label))next.push(label)
  }
  return {...plan.slots,[kind]:next}
}
