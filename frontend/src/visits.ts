// One request per document load. Never pass the current URL, plan or catalog.
export async function recordVisit(code:string|undefined,send=fetch):Promise<string|undefined>{
  if(!code||!/^[a-z0-9][a-z0-9-]*$/i.test(code))return
  const host='https://'+code+'.goatcounter.com'
  const privacy={credentials:'omit',referrerPolicy:'no-referrer'} as const
  try{
    await send(host+'/count?p=%2F',{...privacy,mode:'no-cors',cache:'no-store'})
    const response=await send(host+'/counter/%2F.json',privacy)
    if(!response.ok)return
    const {count}=await response.json()
    if(typeof count==='string'&&/^\d[\d.,\s]*$/.test(count))return count
  }catch{ /* Offline, blocked or private counters leave the footer unchanged. */ }
}
