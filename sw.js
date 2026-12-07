"use strict";
const prefix="next-shift-shell-";
const cacheName=prefix+"20261207m";
const names=["./","index.html","style.css","style.css?rev=field-desk","app.js?rev=field-desk-focus","camera.js","catalog.js","reports.js","locale.js?rev=field-desk","sectors.js","tendkeep-overview.svg","tendkeep-overview-es.svg","tendkeep-overview-pt.svg","manifest.webmanifest","icon-192.png","icon-512.png","privacy.html"];
const urls=new Set(names.map(x=>new URL(x,self.registration.scope).href));
self.addEventListener("install",e=>e.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([...urls].map(u=>new Request(u,{cache:"reload"}))))));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 for(const old of await caches.keys())if(old.startsWith(prefix)&&old!==cacheName)await caches.delete(old);
 await self.clients.claim();
})()));
self.addEventListener("fetch",e=>{
 const r=e.request;
 const asset=new URL(r.url);asset.hash="";
 if(r.method!=="GET"||!urls.has(asset.href))return;
 e.respondWith(fetch(r).catch(async()=>{
  return (await caches.match(asset.href,{cacheName}))||Response.error();
 }));
});
