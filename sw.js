const CACHE="okinawa-bus-v1.3.0";
const FILES=["./","./index.html","./config.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./planner.js","./walkmap.js","./places.js","./gtfs-okinawa.json.gz","./gtfs-toyo.json.gz"];
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("okinawa-bus-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=="GET"||u.origin!==self.location.origin)return;
 if(req.mode==="navigate"){event.respondWith(fetch(req).catch(()=>caches.match("./index.html")));return}
 if(FILES.some(f=>new URL(f,self.registration.scope).href===u.href)){event.respondWith(fetch(req).catch(()=>caches.match(req)));return}
});
