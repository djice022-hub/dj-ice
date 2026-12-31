const vm=require('vm'),fs=require('fs'),assert=require('assert');
let quotes={old:true},plans=0,devices={},clock='2026-12-31T12:05:00Z',sends=[],props={},trigger=false,fail=false,mirror={},updated=[],deleted=[],workspace={},ops={},writes=[],backupUpdates=[],markers={};
const p={getProperty:k=>props[k]??null,setProperty:(k,v)=>props[k]=v,setProperties:o=>Object.assign(props,o),deleteProperty:k=>delete props[k]};
const lock={waitLock(){},tryLock(){return true},releaseLock(){}};
const context={console,Date,JSON,Number,Set,Object,Math,encodeURIComponent,UrlFetchApp:{fetch(url,opt){let body,code=200;
 if(url.includes('quoteRequests'))body=quotes;
 else if(url.includes('runQuery')){const q=JSON.parse(opt.payload).structuredQuery;const field=q.where?.fieldFilter.field.fieldPath,col=q.from[0].collectionId;const docs=col==='planningDjRecords'?backupUpdates:field==='createdAt'?Array.from({length:plans},()=>({fields:{createdAt:{timestampValue:clock}}})):field==='updatedAt'?updated:deleted;body=docs.map(document=>({document,readTime:clock})).concat([{readTime:clock}]);}
 else if(url.endsWith(':beginTransaction'))body={transaction:'fake'};
 else if(url.endsWith(':batchGet'))body=JSON.parse(opt.payload).documents.map(name=>name.includes('planningSubmissions/')?{found:{name}}:{missing:name});
 else if(url.endsWith(':commit')){writes.push(...JSON.parse(opt.payload).writes);body={};}
 else if(url.endsWith(':rollback'))body={};
 else if(url.endsWith('/planningOperations.json'))body=ops;
 else if(url.endsWith('/planningWorkspace/deletedIds.json'))body=markers;
 else if(url.endsWith('/planningWorkspace/backups.json'))body={};
 else if(url.endsWith('/planningWorkspace.json')){const patch=JSON.parse(opt.payload);for(const [k,v] of Object.entries(patch)){if(v===null)delete workspace[k];else workspace[k]=v;}body={};}
 else if(url.endsWith('/.json')){const patch=JSON.parse(opt.payload);for(const k of Object.keys(patch)){if(k.startsWith('planningOperations/')&&patch[k]===null)delete ops[k.split('/')[1]];}body={};}
 else if(url.endsWith('/planningInbox.json')){const patch=JSON.parse(opt.payload);for(const [k,v] of Object.entries(patch)){if(v===null)delete mirror[k];else mirror[k]=v;}body={};}
 else if(url.includes('messages:send')){sends.push(JSON.parse(opt.payload).message);body={name:'fake'};if(fail)code=503;}
 else if(url.endsWith('/devices.json'))body=devices;
 else if(url.includes('/devices/')){const id=url.split('/devices/')[1].split('.json')[0];Object.assign(devices[id],JSON.parse(opt.payload));body={};}
 else if(url.endsWith('/service.json'))body={};
 else throw Error('Unexpected URL');
 return {getContentText:()=>JSON.stringify(body),getResponseCode:()=>code};
}},ScriptApp:{getOAuthToken:()=> 'fake',getProjectTriggers:()=>trigger?[{getHandlerFunction:()=> 'surveiller'}]:[],newTrigger:()=>({timeBased:()=>({everyMinutes:n=>({create(){trigger=n===5}})})})},PropertiesService:{getScriptProperties:()=>p},LockService:{getScriptLock:()=>lock}};
vm.createContext(context);vm.runInContext(fs.readFileSync(__dirname+'/Code.gs','utf8'),context);
vm.runInContext('installer()',context);assert(trigger);assert.equal(sends.length,0);
devices.abc={token:'dummy'.repeat(10),testRequestedAt:10};quotes.new=true;plans=1;updated=[{name:'projects/test/databases/(default)/documents/planningSubmissions/test1234567890123456',fields:{payload:{stringValue:JSON.stringify({names:'Test',type:'mariage'})},status:{stringValue:'received'},createdAt:{timestampValue:clock},updatedAt:{timestampValue:clock}}}];
vm.runInContext('surveiller()',context);assert.deepEqual(sends.map(x=>x.data.kind),['quote','planning','test']);assert.equal(devices.abc.testSentAt,10);
assert.equal(JSON.parse(mirror['records/test1234567890123456'].payload).names,'Test');assert(mirror.lastSync);assert(props.planningInboxCursor);plans=0;updated=[];deleted=[{name:'projects/test/databases/(default)/documents/planningDeletions/test1234567890123456',fields:{deletedAt:{timestampValue:clock}}}];vm.runInContext('surveiller()',context);assert.equal(sends.length,3);assert(!('records/test1234567890123456' in mirror));deleted=[];
quotes.third=true;fail=true;assert.throws(()=>vm.runInContext('surveiller()',context));fail=false;vm.runInContext('surveiller()',context);assert.equal(sends.at(-1).data.kind,'quote');
assert(sends.every(x=>Object.keys(x.data).length===1));console.log('PASS baseline, new quotes/plannings, test, deduplication, retry, private mirror and deletion, no personal data in push.');

const id='test1234567890123456',op='op123456789012345678',v={id,plan:{id,names:'Fake'},remoteId:'',status:'draft'};
ops[op]={type:'push',payload:JSON.stringify(v),createdAt:Date.now()};
vm.runInContext('surveiller()',context);assert(!ops[op]);assert(writes.some(x=>x.update?.name.endsWith('/planningDjRecords/'+id)));
ops[op]={type:'status',payload:JSON.stringify({id,status:'confirmed'}),createdAt:Date.now()};
vm.runInContext('surveiller()',context);assert(!ops[op]);assert(writes.some(x=>x.update?.fields?.status?.stringValue==='confirmed'));
ops[op]={type:'delete',payload:JSON.stringify({ids:[id],recordIds:[id]}),createdAt:Date.now()};
vm.runInContext('surveiller()',context);assert(!ops[op]);assert(writes.some(x=>x.delete?.endsWith('/planningSubmissions/'+id)));assert(writes.some(x=>x.update?.name.endsWith('/planningDeletions/'+id)));
const before=writes.length;ops[op]={type:'push',payload:JSON.stringify({...v,id:'../../bad'}),createdAt:Date.now()};vm.runInContext('surveiller()',context);assert.equal(writes.length,before);assert(!ops[op]);console.log('PASS private command creation, status, deletion markers and rejection of invalid ID.');
