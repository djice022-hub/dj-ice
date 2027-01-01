'use strict';
window.DJICE_PLANNING_INBOX=(()=>{
 const $=id=>document.getElementById(id);
 const root='planning-inbox-',statuses={received:'Reçu',confirmed:'Confirmé',done:'Terminé'},labels={mariage:'Mariage',anniversaire:'Anniversaire',prive:'Soirée privée',autre:'Autre'},plurals={mariage:'Mariages',anniversaire:'Anniversaires',prive:'Soirées privées',autre:'Autres'};
 const el=(tag,val,cls)=>{const a=document.createElement(tag);a.textContent=String(val??'');if(cls)a.className=cls;return a;};
 const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)?x.split('-').reverse().join('/'):'—';
 const category=x=>['mariage','anniversaire','prive'].includes(x)?x:'autre';
 const get=id=>$(root+id);
 let rows=[],selected='',ready=false,epoch=0;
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
  const dl=el('dl','','quote-fields');for(const [k,v] of [['Nom(s)',p.names],['E-mail',p.email],['Catégorie',labels[category(p.type)]],['Date',date(p.date)],['Lieu / salle',p.location],['Invités',p.guests],['Musiques souhaitées',p.music],['Musiques à éviter',p.avoid],['Consignes générales',p.notes]])dl.append(el('dt',k),el('dd',v||'Non renseigné'));detail.append(dl,el('h3','Programme de la soirée'));
  for(const s of Array.isArray(p.steps)?p.steps.slice(0,60):[]){if(!s||typeof s!=='object')continue;const a=el('div','','planning-inbox-step');a.append(el('strong',(s.time||'—')+(s.day?' (J+'+s.day+')':'')+' · '+(s.title||'Moment')),el('p',String(s.duration??'—')+' min'+(s.song?' · '+s.song:'')+(s.note?' · '+s.note:'')));detail.append(a);}
 }
 function bind(){get('search').oninput=render;get('category').onchange=render;get('status').onchange=render;}
 function detach(){epoch++;rows=[];selected='';ready=false;get('search').value='';get('category').value='';get('status').value='';get('info').textContent='Connexion requise.';render();}
 function connect(h){const token=++epoch;get('info').textContent='Chargement sécurisé des plannings…';h.listen(h.db.ref('planningInbox'),snap=>{if(token!==epoch)return;const data=snap.val()||{};ready=!!data.lastSync;rows=Object.entries(data.records||{}).flatMap(([id,v])=>{try{const p=JSON.parse(v.payload);return typeof p?.names==='string'?[{id,p,status:v.status,updatedAt:v.updatedAt||0}]:[];}catch{return [];}}).sort((a,b)=>b.updatedAt-a.updatedAt);get('info').textContent=ready?'Dernière synchronisation : '+new Date(data.lastSync).toLocaleString('fr-FR')+(Date.now()-data.lastSync>20*60000?' · Synchronisation en attente.':''):'En attente de la première synchronisation.';render();},()=>{if(token!==epoch)return;ready=false;rows=[];selected='';get('info').textContent='Réception des plannings indisponible.';render();});}
 function openRecord(id){if(typeof id!=='string')return;selected=id;get('search').value='';get('category').value='';get('status').value='';render();get('detail').scrollIntoView({block:'nearest'});}
 return {bind,detach,connect,openRecord};
})();

