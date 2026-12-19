// No account data, share links, journal pages or authenticated responses in Cache Storage.
const cacheName="harifx-brand-v1"
const icons=["/harifx-192.png","/harifx-512.png","/harifx-maskable.png","/harifx-180.png"]
self.addEventListener("install",e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(icons))))
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()))
self.addEventListener("fetch",e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=="GET"||url.origin!==location.origin)return
 if(icons.includes(url.pathname)&&!url.search)e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))
 else if(e.request.mode==="navigate")e.respondWith(fetch(e.request).catch(()=>new Response('<meta name="viewport" content="width=device-width,initial-scale=1"><main style="font:18px system-ui;margin:12vh auto;max-width:420px;padding:24px"><h1>Harifx</h1><p>Reconnect to open your private journal.</p><a href="/">Try again</a></main>',{headers:{"Content-Type":"text/html","Cache-Control":"no-store"}})))
})
