// DJ ICE — private scheduled notifier. No customer fields or credentials are logged.
// This script must stay private, and must never be deployed as a public web app.
const RTDB = 'https://dj-ice-e1ca9-default-rtdb.firebaseio.com';
const PLANNING = 'https://firestore.googleapis.com/v1/projects/planning-dj-ice/databases/(default)/documents:runQuery';
const SEND = 'https://fcm.googleapis.com/v1/projects/dj-ice-e1ca9/messages:send';
const JOB = 'surveiller';
function call_(url, method, data, token) {
  const options = {method: method || 'get', headers: {Authorization:'Bearer '+token}, muteHttpExceptions:true};
  if (data !== undefined) {options.contentType='application/json'; options.payload=JSON.stringify(data);}
  const res=UrlFetchApp.fetch(url,options), code=res.getResponseCode();
  let body=null; try {body=JSON.parse(res.getContentText());} catch (_) {}
  return {code,body};
}
function checked_(url,method,data,token,label){
  const res=call_(url,method,data,token);
  if(res.code<200||res.code>=300)throw new Error(label+' : HTTP '+res.code+'. Vérifier les autorisations du script.');
  return res.body;
}
function quoteIds_(token){
  const body=checked_(RTDB+'/quoteRequests.json?shallow=true','get',undefined,token,'Lecture des identifiants de devis');
  return body?Object.keys(body).sort():[];
}
function plans_(token,cursor){
  const query={from:[{collectionId:'planningSubmissions'}],select:{fields:[{fieldPath:'createdAt'}]},
    where:{fieldFilter:{field:{fieldPath:'createdAt'},op:'GREATER_THAN',value:{timestampValue:cursor}}},orderBy:[{field:{fieldPath:'createdAt'},direction:'ASCENDING'}]};
  const rows=checked_(PLANNING,'post',{structuredQuery:query},token,'Lecture des dates de plannings')||[];
  if(!Array.isArray(rows)||!rows.length)throw new Error('Résultat de planning non vérifiable.');
  const times=rows.map(r=>r.readTime).filter(Boolean).sort();
  if(!times.length)throw new Error('Horodatage de lecture absent.');
  return {count:rows.filter(r=>r.document).length,cursor:times[times.length-1]};
}
function loadIds_(p){
  let keys=[];const n=Number(p.getProperty('quoteChunks')||0);
  for(let i=0;i<n;i++) keys=keys.concat(JSON.parse(p.getProperty('quotes'+i)||'[]'));
  return keys;
}
function saveIds_(p,ids){
  const map={}, count=Math.ceil(ids.length/150), previous=Number(p.getProperty('quoteChunks')||0);
  if(count>200)throw Error('Trop de dossiers pour la mémoire du script gratuit.');
  for(let i=0;i<count;i++)map['quotes'+i]=JSON.stringify(ids.slice(i*150,(i+1)*150));
  map.quoteChunks=String(count);p.setProperties(map);
  for(let i=count;i<previous;i++)p.deleteProperty('quotes'+i);
}
function devices_(token){return checked_(RTDB+'/launcherNotifications/devices.json','get',undefined,token,'Lecture des appareils autorisés')||{};}
function send_(registration,kind,token){
  const res=call_(SEND,'post',{message:{token:registration,data:{kind:kind},webpush:{headers:{TTL:'1800',Urgency:'high'}}}},token);
  if(res.code>=200&&res.code<300)return 'sent';
  const details=res.body&&res.body.error&&res.body.error.details||[];
  if(details.some(d=>d.errorCode==='UNREGISTERED'))return 'expired';
  throw Error('Envoi de notification : HTTP '+res.code+'. Vérifier les droits Cloud Messaging.');
}
function deliver_(devices,kind,token){
  for(const id of Object.keys(devices)){
    const d=devices[id];
    if(d&&typeof d.token==='string'&&d.token.length>20)send_(d.token,kind,token);
  }
}
function tests_(devices,token){
  for(const id of Object.keys(devices)){
    const d=devices[id];
    if(!d||typeof d.token!=='string'||!Number.isFinite(d.testRequestedAt)||d.testRequestedAt<=(d.testSentAt||0))continue;
    const result=send_(d.token,'test',token);
    if(result==='sent'){
      checked_(RTDB+'/launcherNotifications/devices/'+encodeURIComponent(id)+'.json','patch',{testSentAt:d.testRequestedAt},token,'Confirmation du test');
    }
  }
}
function heartbeat_(token){checked_(RTDB+'/launcherNotifications/service.json','put',{lastCheck:Date.now()},token,'État du service');}
// Run once after authorization. Existing folders are a baseline, not new alerts.
function installer(){
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const token=ScriptApp.getOAuthToken(),p=PropertiesService.getScriptProperties();
    if(!p.getProperty('planningCursor')){
      const starting=new Date().toISOString();
      const quoteIds=quoteIds_(token);
      const plan=plans_(token,starting);
      devices_(token);
      saveIds_(p,quoteIds);
      p.setProperty('planningCursor',starting);
    }
    heartbeat_(token);
    if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()===JOB))ScriptApp.newTrigger(JOB).timeBased().everyMinutes(5).create();
    console.log('Surveillance installée. Les dossiers existants ne déclenchent pas de notification.');
  }finally{lock.releaseLock();}
}
function surveiller(){
  const lock=LockService.getScriptLock();if(!lock.tryLock(1000))return;
  try{
    const token=ScriptApp.getOAuthToken(),p=PropertiesService.getScriptProperties(),cursor=p.getProperty('planningCursor');
    if(!cursor)throw Error('Exécuter installer avant la surveillance.');
    const currentQuotes=quoteIds_(token),seen=new Set(loadIds_(p));
    const currentPlans=plans_(token,cursor),devices=devices_(token);
    if(currentQuotes.some(id=>!seen.has(id)))deliver_(devices,'quote',token);
    saveIds_(p,currentQuotes);
    // Refresh data before pushing a planning alert. An unavailable projection must not block quote alerts.
    let planningError=null;
    try{
      let ops=null,workspaceError=null;
      try{ops=preparePlanningOperations_(token);}catch(e){workspaceError=e;}
      synchroniserPlannings_(token,p);
      if(currentPlans.count)deliver_(devices,'planning',token);
      p.setProperty('planningCursor',currentPlans.cursor);
      try{synchroniserWorkspace_(token,p);if(ops)finishPlanningOperations_(token,ops);}catch(e){workspaceError=e;}
      if(workspaceError)throw workspaceError;
    }catch(error){planningError=error;}
    tests_(devices,token);
    heartbeat_(token);
    if(planningError)throw planningError;
  }finally{lock.releaseLock();}
}
// This diagnostic performs only reads; it never exposes client details or tokens.
function verifier(){
  const token=ScriptApp.getOAuthToken();
  quoteIds_(token);plans_(token,new Date().toISOString());devices_(token);
  console.log('Accès aux deux bases et aux appareils vérifié.');
}

// Private read-only projection of submitted client plans in the administrator's database.
// Source remains Firestore. Incremental changes and deletion markers avoid scanning all dossiers on every cycle.
function planningChanges_(token,collectionId,timeField,fields,cursor){
  const query={from:[{collectionId}],select:{fields:fields.map(fieldPath=>({fieldPath}))},
    where:{fieldFilter:{field:{fieldPath:timeField},op:'GREATER_THAN',value:{timestampValue:cursor}}},
    orderBy:[{field:{fieldPath:timeField},direction:'ASCENDING'}]};
  const rows=checked_(PLANNING,'post',{structuredQuery:query},token,'Synchronisation des plannings')||[];
  if(!Array.isArray(rows)||!rows.length||rows.some(r=>r.skippedResults))throw Error('Synchronisation des plannings non vérifiable.');
  const times=rows.map(r=>r.readTime).filter(Boolean).sort();
  if(!times.length)throw Error('Synchronisation : horodatage absent.');
  return {docs:rows.filter(r=>r.document).map(r=>r.document),cursor:times[times.length-1]};
}
function planningDocId_(doc){
  const id=String(doc.name||'').split('/').pop();
  if(!/^[A-Za-z0-9_-]{16,80}$/.test(id))throw Error('Identifiant de planning invalide.');
  return id;
}
function synchroniserPlannings_(token,p){
  const initial='1970-01-01T00:00:00Z';
  const prev=p.getProperty('planningInboxCursor')||initial,prevDeleted=p.getProperty('planningDeletionCursor')||initial;
  const changes=planningChanges_(token,'planningSubmissions','updatedAt',['payload','status','createdAt','updatedAt'],prev);
  const deletions=planningChanges_(token,'planningDeletions','deletedAt',['deletedAt'],prevDeleted);
  const patch={lastSync:Date.now()};
  for(const doc of changes.docs){
    const id=planningDocId_(doc),f=doc.fields||{},payload=(f.payload||{}).stringValue,status=(f.status||{}).stringValue;
    const createdAt=Date.parse((f.createdAt||{}).timestampValue||''),updatedAt=Date.parse((f.updatedAt||{}).timestampValue||'');
    if(typeof payload!=='string'||payload.length>85000||!['received','confirmed','done'].includes(status)||!Number.isFinite(createdAt)||!Number.isFinite(updatedAt))throw Error('Planning invalide : synchronisation arrêtée.');
    const plan=JSON.parse(payload);
    if(!plan||typeof plan.names!=='string')throw Error('Planning invalide : synchronisation arrêtée.');
    patch['records/'+id]={payload,status,createdAt,updatedAt};
  }
  for(const doc of deletions.docs)patch['records/'+planningDocId_(doc)]=null;
  checked_(RTDB+'/planningInbox.json','patch',patch,token,'Écriture de la boîte de réception privée');
  p.setProperties({planningInboxCursor:changes.cursor,planningDeletionCursor:deletions.cursor});
  return {updated:changes.docs.length,deleted:deletions.docs.length};
}
// Run only when setting up the private inbox or checking synchronization. No content is logged.
function synchroniserPlannings(){
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const x=synchroniserPlannings_(ScriptApp.getOAuthToken(),PropertiesService.getScriptProperties());
    console.log('Synchronisation privée : '+x.updated+' planning(s) actualisé(s), '+x.deleted+' suppression(s) répercutée(s).');
  }finally{lock.releaseLock();}
}

function diagnosticAppareils(){
 const t=ScriptApp.getOAuthToken();
 const d=Object.values(devices_(t)).filter(x=>x&&typeof x.token==='string');
 const pending=d.filter(x=>x.testRequestedAt>(x.testSentAt||0)).length;
 const sent=d.filter(x=>x.testSentAt&&x.testSentAt>=x.testRequestedAt).length;
 const health=checked_(RTDB+'/launcherNotifications/service.json','get',undefined,t,'État du service');
 console.log('Appareils inscrits : '+d.length+' ; tests en attente : '+pending+' ; tests acceptés par Firebase : '+sent+' ; dernière surveillance : '+(health&&health.lastCheck?new Date(health.lastCheck).toISOString():'aucune'));
}

/* Private admin command bridge. Nothing is exposed as a web app.
   Only the authorized main account can enqueue a fixed operation. */
const PLANNING_DOCUMENTS=PLANNING.replace(/:runQuery$/,'');
const PLANNING_NAME='projects/planning-dj-ice/databases/(default)/documents/';
const planningId_=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{16,80}$/.test(s);
function invalidPlanningOperation_(){const e=Error('Opération de planning invalide ou dossier supprimé.');e.permanent=true;throw e;}
function workspaceQuery_(token,transaction){
  const q={from:[{collectionId:'planningDjRecords'}],select:{fields:['payload','planId','remoteId'].map(fieldPath=>({fieldPath}))}};
  const rows=checked_(PLANNING,'post',{structuredQuery:q,transaction},token,'Lecture des copies DJ')||[];
  if(!Array.isArray(rows)||!rows.length||rows.some(r=>r.skippedResults))throw Error('Lecture des copies non vérifiable.');
  return rows.filter(r=>r.document).map(r=>r.document);
}
function firestoreReadTransaction_(token,fn){
  const t=checked_(PLANNING_DOCUMENTS+':beginTransaction','post',{options:{readWrite:{}}},token,'Transaction privée').transaction;
  if(!t)throw Error('Transaction privée non confirmée.');
  try{const writes=fn(t);checked_(PLANNING_DOCUMENTS+':commit','post',{writes,transaction:t},token,'Enregistrement privé du planning');}
  catch(e){try{call_(PLANNING_DOCUMENTS+':rollback','post',{transaction:t},token);}catch(_){}throw e;}
}
function planningTransform_(fieldPath){return [{fieldPath,setToServerValue:'REQUEST_TIME'}];}
function planningName_(collection,id){if(!planningId_(id))invalidPlanningOperation_();return PLANNING_NAME+collection+'/'+id;}
function applyPlanningOperation_(token,cmd){
  if(!cmd||typeof cmd.payload!=='string'||cmd.payload.length>100000||!['push','status','delete'].includes(cmd.type))invalidPlanningOperation_();
  let v;try{v=JSON.parse(cmd.payload);}catch(_){invalidPlanningOperation_();}
  if(!v||typeof v!=='object')invalidPlanningOperation_();
  if(cmd.type==='push'){
    if(!planningId_(v.id)||!v.plan||!planningId_(v.plan.id)||(v.remoteId&&!planningId_(v.remoteId))||typeof v.plan.names!=='string'||!['draft','received','confirmed','done'].includes(v.status)||cmd.payload.length>95000)invalidPlanningOperation_();
    const keys=[...new Set([v.id,v.plan.id,v.remoteId].filter(Boolean))];
    firestoreReadTransaction_(token,t=>{
      const markers=keys.map(id=>planningName_('planningDeletions',id));
      const data=checked_(PLANNING_DOCUMENTS+':batchGet','post',{documents:markers,transaction:t},token,'Vérification des suppressions');
      if(!Array.isArray(data)||data.length!==markers.length||data.some(x=>x.found||!x.missing))invalidPlanningOperation_();
      return [{update:{name:planningName_('planningDjRecords',v.id),fields:{payload:{stringValue:cmd.payload},planId:{stringValue:v.plan.id},remoteId:{stringValue:v.remoteId||''}}},updateTransforms:planningTransform_('updatedAt')}];
    });
    return;
  }
  if(cmd.type==='status'){
    if(!planningId_(v.id)||!['received','confirmed','done'].includes(v.status))invalidPlanningOperation_();
    firestoreReadTransaction_(token,t=>{
      const name=planningName_('planningSubmissions',v.id);
      const data=checked_(PLANNING_DOCUMENTS+':batchGet','post',{documents:[name],transaction:t},token,'Vérification du planning');
      if(!Array.isArray(data)||data.length!==1||!data[0].found)invalidPlanningOperation_();
      return [{update:{name,fields:{status:{stringValue:v.status}}},updateMask:{fieldPaths:['status']},updateTransforms:planningTransform_('updatedAt'),currentDocument:{exists:true}}];
    });
    return;
  }
  if(!Array.isArray(v.ids)||!v.ids.length||!Array.isArray(v.recordIds)||v.ids.length>200||v.recordIds.length>200||[...v.ids,...v.recordIds].some(id=>!planningId_(id)))invalidPlanningOperation_();
  const ids=new Set(v.ids),recordIds=new Set(v.recordIds);
  firestoreReadTransaction_(token,t=>{
    const candidates=workspaceQuery_(token,t).map(d=>{const f=d.fields||{};let r={};try{r=JSON.parse((f.payload||{}).stringValue||'{}');}catch(_){}return {id:planningDocId_(d),keys:[(f.planId||{}).stringValue,(f.remoteId||{}).stringValue,r.plan&&r.plan.id,r.remoteId].filter(planningId_)};});
    let changed=true;
    while(changed){changed=false;for(const b of candidates){if(recordIds.has(b.id)||b.keys.some(id=>ids.has(id))){if(!recordIds.has(b.id)){recordIds.add(b.id);changed=true;}for(const id of b.keys)if(!ids.has(id)){ids.add(id);changed=true;}}}}
    if(ids.size*2+recordIds.size>450)invalidPlanningOperation_();
    const writes=[];
    for(const id of ids){writes.push({update:{name:planningName_('planningDeletions',id),fields:{}},updateTransforms:planningTransform_('deletedAt')},{delete:planningName_('planningSubmissions',id)});}
    for(const id of recordIds)writes.push({delete:planningName_('planningDjRecords',id)});
    return writes;
  });
}
function preparePlanningOperations_(token){
  const ops=checked_(RTDB+'/planningOperations.json','get',undefined,token,'File des opérations privées')||{};
  const completed=[],rejected=[];
  let temporary=false;
  for(const key of Object.keys(ops).sort().slice(0,40)){
    if(!/^[A-Za-z0-9_-]{20}$/.test(key))continue;
    try{applyPlanningOperation_(token,ops[key]);completed.push(key);}
    catch(e){if(e.permanent){rejected.push(key);completed.push(key);}else{temporary=true;break;}}
  }
  return {completed,rejected,temporary};
}
function synchroniserWorkspace_(token,p){
  const initial='1970-01-01T00:00:00Z';
  const cursor=p.getProperty('planningWorkspaceCursor')||initial,dc=p.getProperty('planningWorkspaceDeletionCursor')||initial;
  const backups=planningChanges_(token,'planningDjRecords','updatedAt',['payload','planId','remoteId','updatedAt'],cursor);
  const deletions=planningChanges_(token,'planningDeletions','deletedAt',['deletedAt'],dc);
  const patch={lastSync:Date.now()};
  const previousMarkers=checked_(RTDB+'/planningWorkspace/deletedIds.json','get',undefined,token,'Lecture des marques privées')||{};
  const markers=new Set(Object.keys(previousMarkers));
  for(const d of deletions.docs){const id=planningDocId_(d);markers.add(id);patch['deletedIds/'+id]=true;}
  for(const doc of backups.docs){
    const id=planningDocId_(doc),f=doc.fields||{},payload=(f.payload||{}).stringValue,planId=(f.planId||{}).stringValue,remoteId=(f.remoteId||{}).stringValue||'';
    const updatedAt=Date.parse((f.updatedAt||{}).timestampValue||'');
    if(typeof payload!=='string'||payload.length>95000||!planningId_(planId)||!Number.isFinite(updatedAt))throw Error('Copie DJ invalide.');
    patch['backups/'+id]=[id,planId,remoteId].some(v=>markers.has(v))?null:{payload,planId,remoteId,updatedAt};
  }
  if(deletions.docs.length){
    const current=checked_(RTDB+'/planningWorkspace/backups.json','get',undefined,token,'Lecture des copies privées')||{};
    for(const [id,v] of Object.entries(current))if([id,v.planId,v.remoteId].some(x=>markers.has(x)))patch['backups/'+id]=null;
  }
  checked_(RTDB+'/planningWorkspace.json','patch',patch,token,'Synchronisation de l’espace DJ privé');
  p.setProperties({planningWorkspaceCursor:backups.cursor,planningWorkspaceDeletionCursor:deletions.cursor});
}
function finishPlanningOperations_(token,result){
  // Do not remove pending commands until the two read-only views have been updated.
  const patch={};for(const id of result.completed)patch['planningOperations/'+id]=null;
  if(result.rejected.length)patch['planningWorkspace/lastIssue']='Une opération a été refusée (dossier supprimé ou invalide). Actualisez les dossiers et réessayez si nécessaire.';
  else if(result.temporary)patch['planningWorkspace/lastIssue']='Une opération est en attente de reprise automatique.';
  else if(result.completed.length)patch['planningWorkspace/lastIssue']=null;
  if(Object.keys(patch).length)checked_(RTDB+'/.json','patch',patch,token,'Confirmation des opérations privées');
}
function initialiserEspaceDJ(){
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{const token=ScriptApp.getOAuthToken(),p=PropertiesService.getScriptProperties();synchroniserPlannings_(token,p);synchroniserWorkspace_(token,p);console.log('Espace DJ privé synchronisé.');}
  finally{lock.releaseLock();}
}
