'use strict';
const CACHE='djice-launcher-v1';
const ASSETS=['./','./index.html','./style.css?v=1','./app.js?v=1','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
const root=new URL(self.registration.scope);
const allowed=new Set(ASSETS.map(path=>new URL(path,root).pathname));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('djice-launcher-')&&k!==CACHE).map(k=>caches.delete(k))))])));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==root.origin||!allowed.has(url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(event.request);
      if(response.ok){try{await cache.put(event.request,response.clone())}catch{}}
      if(response.ok)return response;
      const fallback=await cache.match(event.request,{ignoreSearch:true});
      return fallback||response;
    }catch{
      const fallback=await cache.match(event.request,{ignoreSearch:true});
      if(fallback)return fallback;
      if(event.request.mode==='navigate'){const page=await cache.match('./');if(page)return page}
      return Response.error();
    }
  })());
});
