const version='uyghur-tuner-offline-v20'
const root=self.registration.scope
const paths=['./','languages.js','extras.js','neck.svg','trim.svg','manifest.webmanifest','uyghur-32.png','uyghur-180.png','apple-touch-icon.png','uyghur-192.png','uyghur-512.png']
const files=paths.map(p=>new URL(p,root).href)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const assets=await Promise.all(files.map(async url=>{
  const res=await fetch(url,{cache:'reload',credentials:'same-origin',redirect:'error'})
  if(!res.ok||res.redirected)throw Error('Asset unavailable')
  const type=res.headers.get('content-type')||''
  if(url===root){
   if(!type.includes('text/html')||!(await res.clone().text()).includes('id="offlineState"'))throw Error('Unexpected page')
  }else if(type.includes('text/html'))throw Error('Unexpected login')
  return res
 }))
 const cache=await caches.open(version)
 await Promise.all(assets.map((res,i)=>cache.put(files[i],res)))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('uyghur-tuner-offline-')&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET')return
 const key=req.url===root+'index.html'?root:req.url
 if(!files.includes(key))return
 event.respondWith(fetch(req).catch(async()=>{
  const res=await (await caches.open(version)).match(key)
  if(!res)throw Error('Offline copy unavailable')
  return res
 }))
})
