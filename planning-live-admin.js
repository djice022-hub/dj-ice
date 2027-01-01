'use strict';
// A separate named Firebase app keeps the existing Manager login and client authentication untouched.
window.DJICE_PLANNING_LIVE=(()=>{
 const $=id=>document.getElementById(id),ADMIN='djice022@gmail.com',valid=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{16,80}$/.test(id);
 let app=null,auth=null,db=null,ctx=null,epoch=0,stopAuth=null,stopData=null,connecting=false,known=null;
 let state={mode:'backup',records:null,lastSync:0,message:'Mode de secours : activer le temps réel.'};const listeners=new Set();
 const allowed=u=>!!u&&u.email?.toLowerCase()===ADMIN&&u.emailVerified===true;
 function emit(patch){state={...state,...patch};const b=$('planning-live-enable'),t=$('planning-live-state');if(t)t.textContent=state.message;if(b){b.hidden=!ctx||state.mode==='live'||state.mode==='loading';b.disabled=connecting;b.textContent=connecting?'Connexion…':state.records?'Reconnecter le temps réel':'Activer le temps réel avec Google';}for(const fn of listeners)fn(state);}
 function subscribe(fn){listeners.add(fn);fn(state);return()=>listeners.delete(fn);}
 function init(){if(app)return;if(!window.DJICE_PLANNING_FIREBASE||typeof firebase==='undefined'||!firebase.firestore)throw Error('Firebase Planning indisponible');app=firebase.apps.find(a=>a.name==='djice-manager-live')||firebase.initializeApp(window.DJICE_PLANNING_FIREBASE,'djice-manager-live');auth=app.auth();db=app.firestore();}
 function clearData(){if(stopData)stopData();stopData=null;}
 function authorized(){if(!ctx||!ctx.isAuthorized()||!allowed(auth?.currentUser))throw Error('Connexion administrateur planning requise');}
 function watch(user,token){
  clearData();if(token!==epoch||!ctx)return;
  if(!allowed(user)){if(user)auth.signOut().catch(()=>{});known=null;emit({mode:'backup',records:null,lastSync:0,message:'Mode de secours actif · active le temps réel avec Google. Pour garder la connexion sur cet ordinateur, coche « Rester connecté ».'});return;}
  emit({mode:'loading',message:'Connexion directe à Firebase Planning…'});
  stopData=db.collection('planningSubmissions').onSnapshot({includeMetadataChanges:true},snap=>{
   if(token!==epoch||!ctx?.isAuthorized()||!allowed(auth.currentUser))return;
   if(snap.metadata.hasPendingWrites)return;
   if(snap.metadata.fromCache){emit(state.records?{mode:'offline',message:'Temps réel interrompu · dernière lecture confirmée conservée.'}:{mode:'backup',message:'Connexion directe en attente · mode de secours actif.'});return;}
   const records={};for(const d of snap.docs){const v=d.data();if(valid(d.id)&&typeof v.payload==='string'&&['received','confirmed','done'].includes(v.status))records[d.id]={payload:v.payload,status:v.status,updatedAt:v.updatedAt?.toMillis?.()||0,createdAt:v.createdAt?.toMillis?.()||0};}
   const ids=new Set(Object.keys(records));if(known){const n=[...ids].filter(id=>!known.has(id)).length;if(n)ctx.notify?.(n+' nouveau(x) planning(s) reçu(s).');}known=ids;
   emit({mode:'live',records,lastSync:Date.now(),message:'Temps réel actif · les nouveaux plannings arrivent directement.'});
  },()=>{if(token!==epoch)return;emit({mode:state.records?'offline':'backup',message:'Connexion directe indisponible · '+(state.records?'dernière lecture conservée.':'mode de secours actif.')});});
 }
 function connect(h){detach();ctx=h;const token=epoch;try{init();stopAuth=auth.onAuthStateChanged(u=>watch(u,token),()=>{if(token===epoch)emit({mode:'backup',message:'Connexion Planning indisponible · mode de secours actif.'});});}catch{emit({mode:'backup',message:'Service direct indisponible · mode de secours actif.'});}}
 async function activate(){if(!ctx?.isAuthorized()||connecting)return;const token=epoch;connecting=true;emit({message:'Connexion Google en cours…'});try{init();if(allowed(auth.currentUser)){watch(auth.currentUser,token);return;}await auth.setPersistence($('remember-admin-active')?.checked?firebase.auth.Auth.Persistence.LOCAL:firebase.auth.Auth.Persistence.SESSION);const provider=new firebase.auth.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account',login_hint:ADMIN});const result=await auth.signInWithPopup(provider);if(token!==epoch||!ctx?.isAuthorized()||!allowed(result.user)){await auth.signOut();throw Error('Compte incorrect');}}catch{if(token===epoch)emit({mode:state.records?'offline':'backup',message:'Activation impossible. Utilise le compte Google DJ ICE et autorise la fenêtre de connexion.'});}finally{connecting=false;if(token===epoch)emit({});}}
 function bind(){const b=$('planning-live-enable');if(b)b.onclick=activate;}
 function detach(){epoch++;clearData();if(stopAuth)stopAuth();stopAuth=null;ctx=null;known=null;connecting=false;emit({mode:'backup',records:null,lastSync:0,message:'Connexion administrateur requise.'});}
 async function signOut(){detach();try{init();await auth.signOut();}catch{}}
 async function changePersistence(remember){if(!auth||!allowed(auth.currentUser))return;await auth.setPersistence(remember?firebase.auth.Auth.Persistence.LOCAL:firebase.auth.Auth.Persistence.SESSION);}
 // Same deletion semantics as the existing Planning administration: delete the submission, matching copies, and set private tombstones.
 async function deletePlanning(id){
  authorized();if(state.mode!=='live'||!valid(id)||!Object.hasOwn(state.records||{},id))throw Error('Planning indisponible');
  const token=epoch,subs=db.collection('planningSubmissions'),backups=db.collection('planningDjRecords'),markers=db.collection('planningDeletions');
  const source=await backups.get({source:'server'});if(token!==epoch)throw Error('Session interrompue');authorized();
  const ids=new Set([id]),recordIds=new Set([id]),candidates=source.docs.map(d=>{const v=d.data();let p;try{p=JSON.parse(v.payload||'{}');}catch{}return{id:d.id,keys:[v.planId,v.remoteId,p?.plan?.id,p?.remoteId].filter(valid)};}).filter(d=>valid(d.id));
  let changed=true;while(changed){changed=false;for(const b of candidates){if(recordIds.has(b.id)||b.keys.some(k=>ids.has(k))){if(!recordIds.has(b.id)){recordIds.add(b.id);changed=true;}for(const k of b.keys)if(!ids.has(k)){ids.add(k);changed=true;}}}}
  if(ids.size*2+recordIds.size>450)throw Error('Trop de copies à supprimer');authorized();
  const batch=db.batch();for(const key of ids){batch.set(markers.doc(key),{deletedAt:firebase.firestore.FieldValue.serverTimestamp()});batch.delete(subs.doc(key));}for(const key of recordIds)batch.delete(backups.doc(key));
  await batch.commit();if(token!==epoch)throw Error('Session interrompue');return{ids:[...ids]};
 }
 return Object.freeze({bind,connect,detach,signOut,changePersistence,subscribe,get:()=>state,deletePlanning});
})();
