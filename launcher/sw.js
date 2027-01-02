'use strict';
const CACHE='djice-launcher-v40';
const ASSETS=['./','./index.html','./manager.html','./manager.js?v=4','./public-screen.html','./music.html?v=1','./music.js?v=1','./music.css?v=1','./music-qr.js?v=1','./style.css?v=9','./app.js?v=35','./notifications.js?v=5','./inbox.js?v=3','./mobile-planning-live.js?v=1','./planning-config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./notification-badge.png'];
const root=new URL(self.registration.scope);
const allowed=new Set(ASSETS.map(path=>new URL(path,root).pathname));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  const page=await fetch(new URL('./index.html?v=launcher41',root),{cache:'no-store'});
  if(!page.ok||!(await page.clone().text()).includes('app.js?v=35'))throw Error('Nouvelle version du Launcher pas encore disponible');
  await cache.addAll(ASSETS.filter(path=>path!=='./'&&path!=='./index.html').map(path=>new Request(new URL(path,root),{cache:'reload'})));
  await cache.put('./',page.clone());await cache.put('./index.html',page);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('djice-launcher-')&&k!==CACHE).map(k=>caches.delete(k))))])));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==root.origin||!allowed.has(url.pathname))return;
  const indexPage=url.pathname===root.pathname||url.pathname===new URL('./index.html',root).pathname;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(event.request,{cache:"no-store"});
      if(response.ok&&event.request.mode==='navigate'&&indexPage){
        const source=await response.clone().text(),release=Number(source.match(/app\.js\?v=(\d+)/)?.[1])||0;
        if(release<30){const saved=await cache.match('./');if(saved)return saved;}
      }
      if(response.ok){try{await cache.put(event.request,response.clone())}catch{}}
      if(response.ok)return response;
      const fallback=await cache.match(event.request,{ignoreSearch:true});
      return fallback||response;
    }catch{
      const fallback=await cache.match(event.request,{ignoreSearch:true});
      if(fallback)return fallback;
      if(event.request.mode==='navigate'&&indexPage){const page=await cache.match('./');if(page)return page}
      return Response.error();
    }
  })());
});


// On phones, a notification opens the dedicated notifications view, not another application.
self.addEventListener('notificationclick',event=>{
  if(!['quote','planning','test'].includes(event.notification.data?.kind))return;
  event.stopImmediatePropagation();
  event.notification.close();
  const mobile=/Android|iPhone|iPod/i.test(self.navigator.userAgent)||self.navigator.userAgentData?.mobile===true;
  const kind=event.notification.data.kind;
  const target=new URL('./',root);
  if(!mobile&&kind!=='test')target.hash=kind==='quote'?'manager-quotes':'manager-planning';
  if(mobile){target.searchParams.set('mode','notifications');if(kind!=='test')target.searchParams.set('inbox',kind);}
  event.waitUntil((async()=>{const list=await clients.matchAll({type:'window',includeUncontrolled:true});const match=list.find(c=>{const current=new URL(c.url);return current.origin===target.origin&&(current.pathname===target.pathname||target.pathname===root.pathname&&current.pathname===root.pathname+'index.html');});if(match){await match.focus();if(kind!=='test')match.postMessage({type:'DJICE_OPEN_INBOX',kind});return;}await clients.openWindow(target.href);})());
});
try{
  importScripts('https://www.gstatic.com/firebasejs/13.5.1/firebase-app-compat.js','https://www.gstatic.com/firebasejs/13.5.1/firebase-messaging-compat.js');
  const config={
  apiKey: "AIzaSyAoSpsjInElaYfM1KN22c_8KsZxIuRL-nA",
  authDomain: "dj-ice-e1ca9.firebaseapp.com",
  databaseURL: "https://dj-ice-e1ca9-default-rtdb.firebaseio.com",
  projectId: "dj-ice-e1ca9",
  storageBucket: "dj-ice-e1ca9.firebasestorage.app",
  messagingSenderId: "925031627613",
  appId: "1:925031627613:web:31fb4aba9dcd76e17006b4"
};
  firebase.initializeApp(config);
  firebase.messaging().onBackgroundMessage(payload=>{
    const labels={quote:['Nouvelle demande de devis','Un client vient de t’envoyer une demande de devis.'],planning:['Nouveau planning reçu','Un client vient de transmettre son planning de soirée.'],test:['DJ ICE — Notification de test','Les notifications DJ ICE fonctionnent sur cet appareil.']};
    const kind=payload.data?.kind;if(!Object.hasOwn(labels,kind))return;
    const [title,body]=labels[kind];
    return self.registration.showNotification(title,{body,icon:new URL('./icon-192.png',root).href,badge:new URL('./notification-badge.png',root).href,tag:'djice-'+kind,data:{kind}});
  });
}catch(e){console.warn('DJ ICE : service de notifications indisponible.');}










