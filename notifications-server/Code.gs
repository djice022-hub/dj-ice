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
    if(currentPlans.count)deliver_(devices,'planning',token);
    tests_(devices,token);
    saveIds_(p,currentQuotes);p.setProperty('planningCursor',currentPlans.cursor);
    heartbeat_(token);
  }finally{lock.releaseLock();}
}
// This diagnostic performs only reads; it never exposes client details or tokens.
function verifier(){
  const token=ScriptApp.getOAuthToken();
  quoteIds_(token);plans_(token,new Date().toISOString());devices_(token);
  console.log('Accès aux deux bases et aux appareils vérifié.');
}
