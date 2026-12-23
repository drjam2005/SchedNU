import type {Catalog,Source} from './model'
import type {Job} from './planner.worker'
import sample from './demo.json'

function worker<T>(message:unknown,signal?:AbortSignal){
  return new Promise<T>((resolve,reject)=>{
    const task=new Worker(new URL('./planner.worker.ts',import.meta.url),{type:'module'})
    const stop=()=>{task.terminate();signal?.removeEventListener('abort',abort)}
    const abort=()=>{stop();reject(new DOMException('Canceled','AbortError'))}
    if(signal?.aborted){abort();return}
    signal?.addEventListener('abort',abort,{once:true})
    task.onmessage=({data})=>{stop();if(data.error)reject(Error(data.error));else resolve(data.value)}
    task.onerror=()=>{stop();reject(Error('The local planner could not start. Reload this page.'))}
    task.postMessage(message)
  })
}

export function runJob<T>(catalog:Catalog,job:Job,signal?:AbortSignal){
  const subset=Object.fromEntries(job.plan.entries.map(e=>[e.code,catalog[e.code]??[]]))
  return worker<T>({job,catalog:subset},signal)
}

function demoSource(local:boolean):Source{
  const catalog:Catalog={}
  for(const s of sample){
    const code=s.code.replace(/\s/g,'')
    const meetings=s.meetings.flatMap(m=>[...m.days].map(day=>({day,start:m.start,end:m.end,room:m.room,instructor:s.instructor})))
    ;(catalog[code]??=[]).push({code,section:s.id.split('-').pop()!,title:s.title,slots:s.slots,units:s.units,
      sample:s.selected,bracketed:false,meetings:s.status==='TBA'?[{day:null,start:null,end:null,room:null,instructor:null}]:meetings})
  }
  return {catalog,local,demo:true,revision:'demo',label:'Fictional demo',kind:'demo'}
}

function custom(value?:Source|null){
  return new Promise<Source|undefined>((resolve,reject)=>{
    const request=indexedDB.open('schednu:'+new URL('.',document.baseURI).pathname,1)
    request.onupgradeneeded=()=>request.result.createObjectStore('sources')
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{
      const db=request.result
      const tx=db.transaction('sources',value===undefined?'readonly':'readwrite')
      const store=tx.objectStore('sources')
      const read=value===undefined?store.get('csv'):undefined
      if(value===null)store.delete('csv')
      else if(value)store.put(value,'csv')
      tx.oncomplete=()=>{db.close();resolve(read?.result)}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  })
}

async function imported(text:string,modified:number,label:string):Promise<Source>{
  const catalog=await worker<Catalog>({text})
  return {demo:false,local:true,catalog,kind:'csv',revision:crypto.randomUUID(),label,
    updatedAt:modified?new Date(modified).toISOString():undefined}
}
export async function importFile(file:File){
  if(file.size>12000000)throw Error('Choose an offerings CSV smaller than 12 MB.')
  const data=await imported(await file.text(),file.lastModified,'Personal CSV')
  try{await custom(data)}catch{data.sessionOnly=true}
  return data
}

export async function loadSource(mode:'default'|'demo'|'shared'='default'):Promise<Source>{
  if(mode==='demo')return demoSource(true)
  if(mode==='default'){
    const saved=await custom().catch(()=>undefined)
    if(saved)return saved
  }
  if(import.meta.env.DEV){
    const response=await fetch('./__local-offerings',{headers:{'X-SchedNU':'local'}})
    if(response.ok){
      const data=await imported(await response.text(),Date.parse(response.headers.get('last-modified')||''),'Local CSV')
      if(mode==='shared')await custom(null).catch(()=>{})
      return data
    }
  }
  const response=await fetch(new URL('semester.json',document.baseURI),{cache:'no-store'})
  if(!response.ok)throw Error('Unable to load semester data. Try importing a CSV.')
  const snapshot=await response.json()
  if(mode==='shared')await custom(null).catch(()=>{})
  if(!snapshot)return demoSource(false)
  return {...snapshot,revision:crypto.randomUUID(),demo:false,local:true,kind:'shared'}
}
