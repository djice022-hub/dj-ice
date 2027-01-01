'use strict';
(()=>{
 if(!window.DJICE_NOTIFICATIONS_ONLY)return;
 const SDK='https://www.gstatic.com/firebasejs/13.5.1/',ADMIN='djice022@gmail.com',valid=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{16,80}$/.test(id);
 let api=null,loading=null,session=null,epoch=0,stopAuth=null,stopData=null,known=null,busy=false;
 let value={mode:'backup',records:null,lastSync:0,message:'Active la réception en direct avec Google.'};
 const subscribers=new Set(),allowed=u=>!!u&&u.email?.toLowerCase()===ADMIN&&u.emailVerified===true;
 function push(p){value={...value,...p,busy};for(const fn of subscribers)fn(value);}
 function subscribe(fn){subscribers.add(fn);fn(value);return()=>subscribers.delete(fn);}
 function current(){return !!session&&window.DJICE_INBOX_SESSION?.get()===session;}
 async function load(){
  if(api)return api;if(loading)return loading;
  loading=(async()=>{const [a,u,f]=await Promise.all(['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(x=>import(SDK+x)));const app=a.getApps().find(x=>x.name==='djice-mobile-planning-live')||a.initializeApp(window.DJICE_PLANNING_FIREBASE,'djice-mobile-planning-live');
   const auth=u.initializeAuth(app,{persistence:[u.browserLocalPersistence,u.inMemoryPersistence],popupRedirectResolver:u.browserPopupRedirectResolver}),db=f.getFirestore(app);api={...u,...f,auth,db};await auth.authStateReady();return api;
  })().catch(e=>{loading=null;throw e;});return loading;
 }
 function stop(){if(stopData)stopData();stopData=null;}
 function watch(a,u,token){
  stop();if(token!==epoch||!current())return;
  if(!allowed(u)){known=null;if(u)a.signOut(a.auth).catch(()=>{});push({mode:'backup',records:null,lastSync:0,message:'Active le temps réel avec ton compte Google DJ ICE.'});return;}
  push({mode:'loading',message:'Connexion directe à Firebase Planning…'});
  stopData=a.onSnapshot(a.collection(a.db,'planningSubmissions'),{includeMetadataChanges:true},snap=>{
   if(token!==epoch||!current()||!allowed(a.auth.currentUser))return;
   if(snap.metadata.hasPendingWrites)return;
   if(snap.metadata.fromCache){push(value.records?{mode:'offline',message:'Connexion interrompue · dernière lecture directe conservée.'}:{mode:'backup',message:'Connexion directe en attente · mode de secours.'});return;}
   const records={};for(const d of snap.docs){const v=d.data();if(valid(d.id)&&typeof v.payload==='string'&&['received','confirmed','done'].includes(v.status))records[d.id]={payload:v.payload,status:v.status,updatedAt:v.updatedAt?.toMillis?.()||0,createdAt:v.createdAt?.toMillis?.()||0};}
   const ids=new Set(Object.keys(records));let count=0;if(known)count=[...ids].filter(k=>!known.has(k)).length;known=ids;
   push({mode:'live',records,lastSync:Date.now(),message:count?count+' nouveau(x) planning(s) reçu(s) en direct.':'Temps réel actif sur ce téléphone.'});
   if(count)window.DJICE_INBOX_SESSION?.notifyPlanning?.().catch(()=>{});
  },()=>{if(token===epoch)push({mode:value.records?'offline':'backup',message:'Connexion directe indisponible · '+(value.records?'dernière lecture conservée.':'mode de secours.')});});
 }
 async function connect(s){
  detach();session=s;const token=epoch;push({mode:'loading',message:'Vérification de la connexion directe…'});
  try{const a=await load();if(token!==epoch||!current())return;stopAuth=a.onAuthStateChanged(a.auth,u=>watch(a,u,token),()=>{if(token===epoch)push({mode:'backup',message:'Connexion Google indisponible.'});});}catch{if(token===epoch)push({mode:'backup',message:'Temps réel indisponible · mode de secours.'});}
 }
 async function activate(){
  if(!current()||busy)return;const token=epoch;busy=true;push({message:'Connexion Google en cours…'});
  try{const a=await load();if(token!==epoch||!current())return;if(allowed(a.auth.currentUser)){watch(a,a.auth.currentUser,token);return;}
   await a.setPersistence(a.auth,a.browserLocalPersistence);const provider=new a.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account',login_hint:ADMIN});const res=await a.signInWithPopup(a.auth,provider,a.browserPopupRedirectResolver);
   if(token!==epoch||!current()||!allowed(res.user)){await a.signOut(a.auth);throw Error('Compte incorrect');}
  }catch{if(token===epoch)push({mode:value.records?'offline':'backup',message:'Activation impossible. Utilise le compte Google DJ ICE et autorise la fenêtre de connexion.'});}finally{if(token===epoch){busy=false;push({});}}
 }
 function detach(){epoch++;stop();if(stopAuth)stopAuth();stopAuth=null;session=null;known=null;busy=false;push({mode:'backup',records:null,lastSync:0,message:'Active la réception en direct avec Google.'});}
 async function disconnect(){detach();if(api)try{await api.signOut(api.auth);}catch{}else if(loading)try{const a=await loading;await a.signOut(a.auth);}catch{}}
 window.DJICE_MOBILE_LIVE=Object.freeze({connect,disconnect,subscribe,activate,get:()=>value});
})();

