'use strict';
window.DJICE_PLANNING_INBOX=(()=>{
 const $=id=>document.getElementById(id);
 const root='planning-inbox-',statuses={received:'Reçu',confirmed:'Confirmé',done:'Terminé'},labels={mariage:'Mariage',anniversaire:'Anniversaire',prive:'Soirée privée',autre:'Autre'},plurals={mariage:'Mariages',anniversaire:'Anniversaires',prive:'Soirées privées',autre:'Autres'};
 const el=(tag,val,cls)=>{const a=document.createElement(tag);a.textContent=String(val??'');if(cls)a.className=cls;return a;};
 const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)?x.split('-').reverse().join('/'):'—';
 const category=x=>['mariage','anniversaire','prive'].includes(x)?x:'autre';
 const get=id=>$(root+id);
 let rows=[],selected='',ready=false,epoch=0,queueReady=false,pending=new Set(),busy=new Set(),messages=new Map(),fallback=null,liveState=null,liveStop=null,fallbackError=false;
 const direct=()=>liveState?.mode==='live';
 const usable=()=>direct()||(!liveState?.records&&queueReady);
 const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{16,80}$/.test(id);
 async function remove(r){
  if(!ready||!usable()||!validId(r.id)||pending.has(r.id)||busy.has(r.id)||!rows.some(x=>x.id===r.id))return;
  if(!window.confirm('Supprimer définitivement le planning « '+(r.p.names||'Planning')+' » et ses copies DJ ? Le devis associé et les autres dossiers seront conservés. Le client devra créer une nouvelle préparation pour le renvoyer.'))return;
  const token=epoch,useDirect=direct();busy.add(r.id);messages.delete(r.id);render();
  try{const result=await (useDirect?window.DJICE_PLANNING_LIVE.deletePlanning(r.id):window.DJICE_PLANNING_SERVICE.deletePlanning([{id:r.id,plan:{id:r.id},remoteId:r.id}]));if(token!==epoch)return;if(!result?.ids?.includes(r.id))throw Error('Suppression non enregistrée');messages.set(r.id,useDirect?'Suppression confirmée par Firebase.':'Demande enregistrée · mode de secours.');}
  catch{if(token===epoch)messages.set(r.id,'Suppression non confirmée. Réessaie après la synchronisation.');}
  finally{if(token===epoch){busy.delete(r.id);render();}}
 }
 function watchQueue(h,token){h.listen(h.db.ref('planningOperations'),snap=>{if(token!==epoch)return;const next=new Set();for(const op of Object.values(snap.val()||{})){if(op?.type!=='delete')continue;try{for(const id of JSON.parse(op.payload).ids||[])if(validId(id))next.add(id);}catch{}}pending=next;queueReady=true;render();},()=>{if(token!==epoch)return;queueReady=false;render();});}
 function render(){
  const list=get('list'),detail=get('detail');list.replaceChildren();detail.replaceChildren();get('count').textContent=ready?'('+rows.length+')':'';
  for(const o of get('category').options)o.textContent=(plurals[o.value]||'Tous les événements')+(ready?' ('+rows.filter(r=>!o.value||category(r.p.type)===o.value).length+')':'');
  if(!ready){detail.append(el('p','Les plannings apparaîtront après synchronisation.'));return;}
  const q=norm(get('search').value.trim()),cat=get('category').value,status=get('status').value;
  const visible=rows.filter(r=>(!cat||category(r.p.type)===cat)&&(!status||r.status===status)&&(!q||norm([r.p.names,r.p.location,r.p.email,r.p.date,date(r.p.date)].join(' ')).includes(q)));
  for(const r of visible){const b=el('button','','quote-row'+(selected===r.id?' active':''));b.type='button';b.onclick=()=>{selected=r.id;render();};const t=el('div','');t.append(el('strong',r.p.names||'Planning'),el('small',date(r.p.date)+' · '+labels[category(r.p.type)]),el('small',r.p.location||'Lieu non renseigné'));b.append(t,el('span',statuses[r.status]||'Reçu','quote-pill'));list.append(b);}
  if(!visible.length)list.append(el('p',rows.length?'Aucun dossier correspondant.':'Aucun planning reçu.','quote-empty'));
  const r=visible.find(x=>x.id===selected);if(!r){detail.append(el('h3','Détail du planning'),el('p','Sélectionnez un dossier pour voir son programme.'));return;}
  const p=r.p;detail.append(el('h3',p.names||'Planning'),el('p',statuses[r.status]||'Reçu'));
  const deleting=pending.has(r.id),sending=busy.has(r.id),action=el('button',sending?'Enregistrement…':deleting?'Suppression en cours…':'Supprimer le planning','danger');action.type='button';action.disabled=deleting||sending||!usable()||!validId(r.id)||(!direct()&&!window.DJICE_PLANNING_SERVICE);action.onclick=()=>remove(r);detail.append(action);
  const message=deleting?'Suppression en attente de synchronisation.':!usable()?'Suppression indisponible : vérifie la connexion.':messages.get(r.id);if(message){const note=el('p',message,'info');note.setAttribute('role','status');detail.append(note);}
  const dl=el('dl','','quote-fields');for(const [k,v] of [['Nom(s)',p.names],['E-mail',p.email],['Catégorie',labels[category(p.type)]],['Date',date(p.date)],['Lieu / salle',p.location],['Invités',p.guests],['Musiques souhaitées',p.music],['Musiques à éviter',p.avoid],['Consignes générales',p.notes]])dl.append(el('dt',k),el('dd',v||'Non renseigné'));detail.append(dl,el('h3','Programme de la soirée'));
  for(const s of Array.isArray(p.steps)?p.steps.slice(0,60):[]){if(!s||typeof s!=='object')continue;const a=el('div','','planning-inbox-step');a.append(el('strong',(s.time||'—')+(s.day?' (J+'+s.day+')':'')+' · '+(s.title||'Moment')),el('p',String(s.duration??'—')+' min'+(s.song?' · '+s.song:'')+(s.note?' · '+s.note:'')));detail.append(a);}
 }
 function bind(){get('search').oninput=render;get('category').onchange=render;get('status').onchange=render;}
 function detach(){epoch++;if(liveStop)liveStop();liveStop=null;fallback=null;liveState=null;fallbackError=false;rows=[];selected='';ready=false;queueReady=false;pending=new Set();busy=new Set();messages=new Map();get('search').value='';get('category').value='';get('status').value='';get('info').textContent='Connexion requise.';render();}
 function refresh(){
  const source=liveState?.records!==null&&liveState?.records!==undefined?{records:liveState.records,lastSync:liveState.lastSync}:fallback;
  ready=!!source?.lastSync;rows=Object.entries(source?.records||{}).flatMap(([id,v])=>{try{const p=JSON.parse(v.payload);return typeof p?.names==='string'?[{id,p,status:v.status,updatedAt:v.updatedAt||0}]:[];}catch{return [];}}).sort((a,b)=>b.updatedAt-a.updatedAt);
  get('info').textContent=liveState?.records?(direct()?'Réception en direct de Firebase.':'Dernière lecture directe : '+new Date(source.lastSync).toLocaleString('fr-FR')+' · Connexion interrompue.'):(ready?'Mode de secours · Dernière synchronisation : '+new Date(source.lastSync).toLocaleString('fr-FR')+(Date.now()-source.lastSync>20*60000?' · Service en attente.':''):fallbackError?'Réception de secours indisponible.':'En attente de la première synchronisation.');render();
 }
 function connect(h){const token=++epoch;queueReady=false;pending=new Set();busy=new Set();messages=new Map();fallback=null;fallbackError=false;watchQueue(h,token);get('info').textContent='Chargement sécurisé des plannings…';liveStop=window.DJICE_PLANNING_LIVE?.subscribe(s=>{if(token!==epoch)return;liveState=s;refresh();});h.listen(h.db.ref('planningInbox'),snap=>{if(token!==epoch)return;fallback=snap.val()||{};fallbackError=false;refresh();},()=>{if(token!==epoch)return;fallback=null;fallbackError=true;refresh();});}
 function openRecord(id){if(typeof id!=='string')return;selected=id;get('search').value='';get('category').value='';get('status').value='';render();get('detail').scrollIntoView({block:'nearest'});}
 return {bind,detach,connect,openRecord};
})();

