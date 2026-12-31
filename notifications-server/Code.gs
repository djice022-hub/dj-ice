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
      synchroniserPlannings_(token,p);
      if(currentPlans.count)deliver_(devices,'planning',token);
      p.setProperty('planningCursor',currentPlans.cursor);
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
