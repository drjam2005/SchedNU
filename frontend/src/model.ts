export type Meeting={day:string|null,start:number|null,end:number|null,room:string|null,instructor:string|null}
export type Section={code:string,title:string,section:string,units:number,slots:number,meetings:Meeting[],bracketed:boolean,sample?:boolean}
export type Catalog=Record<string,Section[]>
export type Source={catalog:Catalog,demo:boolean,local:boolean,revision:string}
export type Entry={code:string,elective:boolean,must:boolean,pin:string,omit:string[],color:number}
export type Rule={name:string,type:string,days:string,start:number,end:number,duration:number}
export type Plan={entries:Entry[],rules:Rule[],gap:number,maxRun:number,experimental:boolean,full:boolean,partial:boolean,choose:number,preset:string,limits:Record<string,number>,preferred:string[],excluded:string[],limit:number}
export type Result={picks:Record<string,string>,omitted:string[],metrics:Record<string,number>,warnings:string[],breaks:{day:string,start:number,end:number,name:string,index:number}[]}
export type ResponseData={results:Result[],count:number,complete:boolean,reasons:string[],suggestions:number[]}
export const codes='MTWRFSU'
export const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
export const time=(v:number)=>(Math.floor(v/60)%12||12)+':'+String(v%60).padStart(2,'0')+(v%1440<720?' am':' pm')
export const hours=(v:number)=>Math.floor(v/60)+'h'+(v%60?' '+v%60+'m':'')
export const entry=(code:string,i:number,elective=false):Entry=>({code,elective,must:false,pin:'',omit:[],color:i%6})
export const defaults:Plan={entries:[],rules:[],gap:60,maxRun:2,experimental:false,full:false,partial:false,choose:0,preset:'Balanced',limits:{},preferred:[],excluded:[],limit:10}
export const toggle=(items:string[],s:string)=>items.includes(s)?items.filter(v=>v!==s):[...items,s]
export const freshRule:Rule={type:'Fixed',name:'',days:'MTWRF',start:720,end:780,duration:60}
export async function request<T>(body:unknown,signal?:AbortSignal):Promise<T>{
  const resp=await fetch('/api/planner',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal})
  if(!resp.ok) throw Error('Restart the SchedNU development server to enable the local planner.')
  const data=await resp.json()
  if(data.error)throw Error(data.error)
  return data
}
