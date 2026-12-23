const scope=self.registration.scope
const prefix='schednu:'+scope+':'
const version=prefix+'/*VERSION*/'
const urls=(/*FILES*/).map(path=>new URL(path,scope).href)
const index=new URL('index.html',scope).href
const semester=new URL('semester.json',scope).href
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(version).then(cache=>cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})))))
})
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return
  const url=new URL(e.request.url)
  url.search=''
  const key=url.href===scope?index:url.href
  if(!urls.includes(key))return
  e.respondWith((async()=>{
    const cache=await caches.open(version)
    if(key===semester){
      try{
        const current=await fetch(e.request,{cache:'no-store'})
        if(current.ok){
          await current.clone().json()
          await cache.put(key,current.clone())
          return current
        }
      }catch{}
    }
    return await cache.match(key)||fetch(e.request)
  })())
})
