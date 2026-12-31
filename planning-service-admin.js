'use strict';
// Private, same-origin adapter. Authorizes every call against the main administration.
window.DJICE_PLANNING_SERVICE=(()=>{
 let h=null,generation=0,pending=0,workspace=null;
 const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{16,80}$/.test(x);
 const requireSession=()=>{if(!h)throw Error('Connexion administrateur requise.');h.requireAdmin();return h;};
 const verify=(ctx,n)=>{if(h!==ctx||generation!==n)throw Error('Session interrompue.');ctx.requireAdmin();};
 function show(){const el=document.getElementById('planning-service-state');if(!el)return;
   if(!h){el.textContent='Connexion administrateur requise.';return;}
   if(!workspace?.lastSync){el.textContent='Préparation de la synchronisation privée…';return;}
   const issues=workspace.lastIssue||'';
   el.textContent='Connecté avec votre compte Administration DJ ICE · '+(pending?pending+' opération(s) en attente (service toutes les 5 minutes)':'Aucune opération en attente')+' · Dernière synchronisation : '+new Date(workspace.lastSync).toLocaleString('fr-FR')+(Date.now()-workspace.lastSync>20*60000?' · Service en attente.':'')+(issues?' · '+issues:'');
 }
 function bind(ctx){h=ctx;const n=++generation;pending=0;workspace=null;show();
  ctx.listen(ctx.db.ref('planningWorkspace'),s=>{if(generation===n){const v=s.val();workspace=v?{lastSync:v.lastSync,lastIssue:v.lastIssue}:null;show();}},()=>{if(generation===n){workspace=null;show();}});
  ctx.listen(ctx.db.ref('planningOperations'),s=>{if(generation===n){pending=s.numChildren();show();}},()=>{if(generation===n){const el=document.getElementById('planning-service-state');if(el)el.textContent='File de synchronisation indisponible.';}});
 }
 function detach(){h=null;generation++;pending=0;workspace=null;show();}
 async function pull(){
  const ctx=requireSession(),n=generation;
  const [i,w,o]=await Promise.all(['planningInbox','planningWorkspace','planningOperations'].map(p=>ctx.db.ref(p).once('value').then(s=>s.val()||{})));verify(ctx,n);
  if(!w.lastSync||!i.lastSync)throw Error('Synchronisation en préparation.');
  const submissions=new Map(),backups=new Map(),deleted=new Set(Object.keys(w.deletedIds||{}));
  for(const [key,v] of Object.entries(i.records||{})){try{if(id(key)){const p=JSON.parse(v.payload);submissions.set(key,{id:key,payload:p,status:v.status,cloudTime:v.updatedAt||0});}}catch{}}
  for(const [key,v] of Object.entries(w.backups||{})){try{if(id(key)){const p=JSON.parse(v.payload);backups.set(key,{id:key,payload:p,cloudTime:v.updatedAt||0});}}catch{}}
  // The pending queue is durably stored in the main private database. Reflect it until the service confirms it.
  for(const [,cmd] of Object.entries(o).sort(([a],[b])=>a<b?-1:a>b?1:0)){try{
    const v=JSON.parse(cmd.payload);
    if(cmd.type==='push'&&id(v.id))backups.set(v.id,{id:v.id,payload:v,cloudTime:cmd.createdAt||0});
    if(cmd.type==='status'&&submissions.has(v.id)){const r=submissions.get(v.id);r.status=v.status;r.cloudTime=Math.max(r.cloudTime+1,cmd.createdAt||0);}
    if(cmd.type==='delete'){for(const key of v.ids||[])deleted.add(key);for(const key of v.recordIds||[])backups.delete(key);}
  }catch{}}
  for(const key of deleted)submissions.delete(key);
  for(const [key,r] of backups)if([key,r.payload?.plan?.id,r.payload?.remoteId].some(v=>deleted.has(v)))backups.delete(key);
  return {submissions:[...submissions.values()],backups:[...backups.values()],deletedIds:[...deleted],pending:Object.keys(o).length};
 }
 async function enqueue(type,values){
  const ctx=requireSession(),n=generation;
  if(!values.length)return;
  const patch={};for(const value of values){const payload=JSON.stringify(value);if(payload.length>100000)throw Error('Dossier trop volumineux.');const key=ctx.db.ref('planningOperations').push().key;patch[key]={type,payload,createdAt:firebase.database.ServerValue.TIMESTAMP};}
  verify(ctx,n);await ctx.db.ref('planningOperations').update(patch);verify(ctx,n);
 }
 async function push(records){
   const current=await pull(),deleted=new Set(current.deletedIds),valid=records.filter(r=>id(r.id)&&id(r.plan?.id)&&(!r.remoteId||id(r.remoteId))&&![r.id,r.plan.id,r.remoteId].some(v=>deleted.has(v)));
   await enqueue('push',valid);return valid.length;
 }
 async function updateStatus(key,status){
   if(!id(key)||!['received','confirmed','done'].includes(status))throw Error('Statut invalide.');
   const v=await pull();if(!v.submissions.some(r=>r.id===key))throw Error('Planning inexistant.');
   await enqueue('status',[{id:key,status}]);
 }
 async function deletePlanning(records){
   const current=await pull(),ids=new Set(records.flatMap(r=>[r.plan?.id,r.remoteId]).filter(id)),recordIds=new Set(records.map(r=>r.id).filter(id));
   if(!ids.size)throw Error('Dossier invalide.');
   let changed=true;
   while(changed){changed=false;for(const b of current.backups){const keys=[b.payload?.plan?.id,b.payload?.remoteId].filter(id);if(recordIds.has(b.id)||keys.some(k=>ids.has(k))){if(!recordIds.has(b.id)){recordIds.add(b.id);changed=true;}for(const k of keys)if(!ids.has(k)){ids.add(k);changed=true;}}}}
   if(ids.size*2+recordIds.size>450)throw Error('Trop de copies à supprimer.');
   await enqueue('delete',[{ids:[...ids],recordIds:[...recordIds]}]);return {ids:[...ids]};
 }
 return Object.freeze({bind,detach,ready:async()=>{requireSession();},connectAdmin:async()=>{await pull();},disconnectAdmin:async()=>{},pull,push,updateStatus,deletePlanning});
})();
