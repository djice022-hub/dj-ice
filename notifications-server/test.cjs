const vm=require('vm'),fs=require('fs'),assert=require('assert');
let quotes={old:true},plans=0,devices={},clock='2026-12-31T12:05:00Z',sends=[],props={},trigger=false,fail=false;
const p={getProperty:k=>props[k]??null,setProperty:(k,v)=>props[k]=v,setProperties:o=>Object.assign(props,o),deleteProperty:k=>delete props[k]};
const lock={waitLock(){},tryLock(){return true},releaseLock(){}};
const context={console,Date,JSON,Number,Set,Object,Math,encodeURIComponent,UrlFetchApp:{fetch(url,opt){let body,code=200;
 if(url.includes('quoteRequests'))body=quotes;
 else if(url.includes('runQuery'))body=Array.from({length:plans},()=>({document:{fields:{createdAt:{timestampValue:clock}}},readTime:clock})).concat([{readTime:clock}]);
 else if(url.includes('messages:send')){sends.push(JSON.parse(opt.payload).message);body={name:'fake'};if(fail)code=503;}
 else if(url.endsWith('/devices.json'))body=devices;
 else if(url.includes('/devices/')){const id=url.split('/devices/')[1].split('.json')[0];Object.assign(devices[id],JSON.parse(opt.payload));body={};}
 else if(url.endsWith('/service.json'))body={};
 else throw Error('Unexpected URL');
 return {getContentText:()=>JSON.stringify(body),getResponseCode:()=>code};
}},ScriptApp:{getOAuthToken:()=> 'fake',getProjectTriggers:()=>trigger?[{getHandlerFunction:()=> 'surveiller'}]:[],newTrigger:()=>({timeBased:()=>({everyMinutes:n=>({create(){trigger=n===5}})})})},PropertiesService:{getScriptProperties:()=>p},LockService:{getScriptLock:()=>lock}};
vm.createContext(context);vm.runInContext(fs.readFileSync(__dirname+'/Code.gs','utf8'),context);
vm.runInContext('installer()',context);assert(trigger);assert.equal(sends.length,0);
devices.abc={token:'dummy'.repeat(10),testRequestedAt:10};quotes.new=true;plans=1;
vm.runInContext('surveiller()',context);assert.deepEqual(sends.map(x=>x.data.kind),['quote','planning','test']);assert.equal(devices.abc.testSentAt,10);
plans=0;vm.runInContext('surveiller()',context);assert.equal(sends.length,3);
quotes.third=true;fail=true;assert.throws(()=>vm.runInContext('surveiller()',context));fail=false;vm.runInContext('surveiller()',context);assert.equal(sends.at(-1).data.kind,'quote');
assert(sends.every(x=>Object.keys(x.data).length===1));console.log('PASS baseline, new quotes/plannings, test, deduplication, retry, no personal data.');
