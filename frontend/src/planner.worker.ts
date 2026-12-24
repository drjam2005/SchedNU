import {solve,replacements,type RankingHints} from './solver'
import {parseCSV} from './catalog'
import type {Catalog,Plan} from './model'

export type Job={plan:Plan,extended?:boolean,replace?:string,picks?:Record<string,string>,hints?:RankingHints}
self.onmessage=({data}:{data:{text:string}|{job:Job,catalog:Catalog}})=>{
  try{
    if('text' in data){self.postMessage({value:parseCSV(data.text)});return}
    const {catalog,job}=data
    const value=job.replace?replacements(catalog,job.plan,job.replace,job.picks??{}):
      solve(catalog,job.plan,job.extended?12000:3000,false,job.hints)
    self.postMessage({value})
  }catch(e){self.postMessage({error:(e as Error).message})}
}
