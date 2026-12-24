import {useState} from 'react'
import type {Catalog,Entry} from './model'
import {Icon} from './Icons'

export const programs:Record<string,string>={
  AC:'BS Accountancy',
  AM:'BS BA Financial Management and Accounting',
  AQ:'BS BA Accounting Information Management',
  BF:'BS BA Banking and Finance',
  BG:'BS BA Marketing Management',
  BK:'BS Entrepreneurship with specialized track on Tourism',
  BL:'BS BA Legal Management',
  BM:'BS BA Management',
  BT:'BS Tourism Management',
  CB:'AB Broadcasting',
  CC:'AB Communication',
  CD:'BS Development Communication',
  CJ:'AB Journalism',
  DA:'BS Digital Illustration and Animation',
  ED:'Bachelor of Elementary Education',
  EL:'AB English Language Studies',
  EM:'BS Environmental Management',
  ES:'Bachelor of Secondary Education',
  GC:'BS Civil Engineering',
  GE:'BS Electronics Engineering',
  GO:'BS Computer Engineering',
  HP:'BS BA Business Management Honors Program',
  KT:'BS Architecture',
  MS:'BS Mathematics',
  PH:'AB Philosophy',
  PY:'BS Psychology',
  RR:'BS Nursing',
  SS:'AB Political Science',
  TS:'BS Biology',
  ZC:'BS Computer Science',
  ZS:'BS Information Systems',
  ZT:'BS Information Technology'
}

const key='schednu:degree-program'
export function savedProgram(){
  try{
    const value=localStorage.getItem(key)
    if(value!==null&&(value===''||Object.hasOwn(programs,value)))return value
  }catch{}
  return undefined
}
export function rememberProgram(value:string){
  try{localStorage.setItem(key,value)}catch{/* Keep the selection for this visit. */}
}

export function programCatalog(all:Catalog,program:string):Catalog{
  if(!program)return all
  const result:Catalog=Object.create(null)
  for(const [code,list] of Object.entries(all)){
    const sections=list.filter(s=>{
      const prefix=s.section.trim().toUpperCase()
      return prefix.startsWith(program)||prefix.startsWith('N')
    })
    if(sections.length)result[code]=sections
  }
  return result
}

export function planCatalog(all:Catalog,required:Catalog,entries:Entry[]):Catalog{
  if(all===required)return all
  const result={...required}
  for(const e of entries)if(e.kind!=='required'&&all[e.code])result[e.code]=all[e.code]
  return result
}

type Choice={program:string,choose:(value:string)=>void}
export function ProgramSelect({program,choose,initial=false}:Choice&{initial?:boolean}){
  return <label className="programSelect">Degree program
    <select value={program} onChange={e=>choose(e.target.value)} title={programs[program]||'All programs'}>
      <option value="" disabled={initial}>{initial?'Select your program':'All programs · Manual'}</option>
      {Object.entries(programs).map(([code,name])=><option key={code} value={code}>{code} · {name}</option>)}
    </select>
  </label>
}

export function ProgramStart({choose}:{choose:Choice['choose']}){
  const [program,set]=useState('')
  return <div className="programStart">
    <div className="stack">
      <strong className="brand"><Icon name="calendar"/> SchedNU</strong>
      <h1>What’s your degree program?</h1>
      <p>Required subjects will show sections for your program and open sections (N). You can choose electives from any program.</p>
      <ProgramSelect initial program={program} choose={set}/>
      <button className="primary" disabled={!program} onClick={()=>choose(program)}>Continue</button>
      <button onClick={()=>choose('')}>I’ll choose my own subjects · All programs</button>
      <small>You can change this anytime in Subjects.</small>
    </div>
  </div>
}
