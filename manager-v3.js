'use strict';
// Connected Manager: views only; original authenticated handlers remain the sole writers.
window.DJICE_MANAGER_V3=(()=>{
 const keys=['quoteRequests','quoteMeta','quoteDossiers','planningInbox','quoteBookings'];
 const labels={nouveau:'Nouvelle',en_cours:'En cours',envoye:'Devis envoyé',accepte:'Acceptée',refuse:'Refusée',received:'Reçu',confirmed:'Confirmé',done:'Terminé'};
 const types={mariage:'Mariage',anniversaire:'Anniversaire',prive:'Soirée privée',autre:'Autre'};
 const $=id=>document.getElementById(id);
 const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=String(text??'');if(cls)e.className=cls;return e};
 const button=(text,fn,cls='secondary')=>{const e=node('button',text,cls);e.type='button';e.onclick=fn;return e};
 const fmt=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)?d.split('-').reverse().join('/'):'Date non renseignée';
 const eur=c=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(c/100);
 const amount=v=>Number.isSafeInteger(v)&&v>=0?v:0;
 const norm=s=>String(s??'').trim().toLowerCase();
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
 let h=null,epoch=0,data={},ready={},failed={},filter='',selected='',documentId='',liveStop=null,liveState=null,projection=null,projectionFailed=false;
 const quoteRows=()=>Object.entries(obj(data.quoteRequests)).filter(([,q])=>q&&typeof q.name==='string').map(([id,q])=>({id,q})).sort((a,b)=>(b.q.createdAt||0)-(a.q.createdAt||0));
 function planRows(){return Object.entries(obj(data.planningInbox?.records)).flatMap(([id,r])=>{try{const p=JSON.parse(r.payload);return typeof p?.names==='string'?[{id,p,status:r.status,updatedAt:r.updatedAt||0}]:[]}catch{return []}}).sort((a,b)=>b.updatedAt-a.updatedAt)}
 // Exact email + event date is only a suggested association, never written or merged.
 function related(q,plans=planRows(),quotes=quoteRows()){
  const email=norm(q.email),date=q.date;if(!email||!date)return [];
  if(quotes.filter(x=>norm(x.q.email)===email&&x.q.date===date).length!==1)return [];
  return plans.filter(x=>norm(x.p.email)===email&&x.p.date===date);
 }
 const money=id=>{const m=obj(data.quoteMeta?.[id]);return {total:amount(m.total),received:amount(m.received),deposit:amount(m.deposit)}};
 function openQuote(id,focus){if(focus==='documents'){documentId=id;h?.selectPanel('manager-docs-panel');docs();return}h?.selectPanel('quotes-panel');window.DJICE_QUOTES?.openRequest(id,focus)}
 function openPlan(id){h?.selectPanel('planning-panel');window.DJICE_PLANNING_INBOX?.openRecord(id)}
 const go=id=>h?.selectPanel(id);
 function panel(title,body,action){const s=node('section','','m3-card'),head=node('div','','m3-panelhead');head.append(node('h2',title));if(action)head.append(action);s.append(head,body);return s}
 function note(text){return node('p',text,'m3-muted')}
 function noData(key,empty){return note(failed[key]?'Accès indisponible. Vérifie la connexion.':!ready[key]?'Chargement des données…':empty)}
 function quoteRow(x,fn=()=>openQuote(x.id)){const b=button('',fn,'m3-row'),copy=node('span','','m3-copy');copy.append(node('strong',x.q.name),node('small',(x.q.eventType||'Événement')+' · '+fmt(x.q.date)));b.append(copy,node('span',labels[x.q.status]||'Nouvelle','m3-tag'),node('span','›','m3-arrow'));return b}
 function planRow(x){const b=button('',()=>openPlan(x.id),'m3-row'),copy=node('span','','m3-copy');copy.append(node('strong',x.p.names),node('small',(types[x.p.type]||x.p.type||'Événement')+' · '+fmt(x.p.date)));b.append(copy,node('span',labels[x.status]||'Reçu','m3-tag'),node('span','›','m3-arrow'));return b}
 function list(rows,render,key,empty){const v=node('div','','m3-list');if(!rows.length)v.append(noData(key,empty));else for(const r of rows)v.append(render(r));return v}
 function metric(label,value,fn){const b=button('',fn,'m3-metric');b.append(node('span',label),node('strong',value));return b}
 const totals=qs=>qs.reduce((s,x)=>{const m=money(x.id);return {total:s.total+m.total,received:s.received+m.received,remaining:s.remaining+Math.max(0,m.total-m.received)}},{total:0,received:0,remaining:0});
 function home(){
  const target=$('manager-home-content');if(!target)return;target.replaceChildren();if(!h)return;
  const quotes=quoteRows(),plans=planRows(),accepted=quotes.filter(x=>x.q.status==='accepte'),n=quotes.filter(x=>x.q.status==='nouveau').length,t=totals(accepted),stats=node('div','','m3-stats');
  stats.append(metric('Demandes nouvelles',ready.quoteRequests?n:'—',()=>go('quotes-panel')),metric('Plannings reçus',ready.planningInbox?plans.length:'—',()=>go('planning-panel')),metric('Reste à encaisser',ready.quoteRequests&&ready.quoteMeta?eur(t.remaining):'—',()=>go('manager-finances-panel')));
  const split=node('div','','m3-split'),right=node('div','','m3-stack');
  split.append(panel('Demandes de devis reçues',list(quotes.slice(0,6),quoteRow,'quoteRequests','Aucune demande reçue.'),button('Tout voir',()=>go('quotes-panel'),'m3-link')));
  right.append(panel('Plannings reçus',list(plans.slice(0,5),planRow,'planningInbox','Aucun planning reçu.'),button('Tout voir',()=>go('planning-panel'),'m3-link')));
  const today=new Date(),date=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
  const next=accepted.filter(x=>x.q.date>=date).sort((a,b)=>a.q.date.localeCompare(b.q.date)).slice(0,5);
  right.append(panel('Prochaines réservations',list(next,quoteRow,'quoteRequests','Aucune réservation à venir.'),button('Calendrier',()=>go('calendar-panel'),'m3-link')));split.append(right);target.append(stats,split);
 }
 function dossier(x,plans,quotes){
  const q=x.q,m=money(x.id),inside=node('div','','m3-stack'),info=node('div','','m3-info');
  for(const [k,v] of [['Client',q.name],['Événement',q.eventType],['Date',fmt(q.date)],['Lieu',q.place],['E-mail',q.email],['Téléphone',q.phone]]){const f=node('div');f.append(node('small',k),node('strong',v||'Non renseigné'));info.append(f)}
  const actions=node('div','','m3-actions');actions.append(button('Ouvrir le devis',()=>openQuote(x.id)),button('Documents',()=>openQuote(x.id,'documents')),button('Gérer le règlement',()=>openQuote(x.id,'payments')));
  inside.append(info,actions,node('p',ready.quoteMeta?'Total : '+eur(m.total)+' · Encaissé : '+eur(m.received)+' · Reste : '+eur(Math.max(0,m.total-m.received)):'Paiements en chargement ou indisponibles.','m3-muted'));
  const matches=related(q,plans,quotes),block=node('div','','m3-related');
  block.append(node('h3','Plannings du même événement'));
  if(!ready.planningInbox)block.append(noData('planningInbox',''));
  else if(!matches.length)block.append(note('Aucune correspondance certaine par e-mail et date. Les plannings restent accessibles séparément.'));
  else {block.append(note('Correspondance proposée (e-mail et date identiques) — à vérifier.'));matches.forEach(p=>block.append(planRow(p)))}
  inside.append(block,button('Tous les plannings reçus',()=>go('planning-panel'),'m3-link'));return inside;
 }
 function clients(){
  const target=$('manager-clients-content');if(!target)return;target.replaceChildren();if(!h)return;
  const qs=quoteRows(),ps=planRows(),visible=qs.filter(x=>!filter||norm([x.q.name,x.q.email,x.q.eventType,x.q.date].join(' ')).includes(norm(filter)));
  // Never drop or merge ambiguous planning records.
  const unlinked=ps.filter(p=>!qs.some(x=>related(x.q,ps,qs).some(r=>r.id===p.id))).filter(x=>!filter||norm([x.p.names,x.p.email,x.p.date].join(' ')).includes(norm(filter)));
  const split=node('div','','m3-split'),left=node('div','','m3-stack');
  left.append(panel('Dossiers de devis',list(visible,x=>quoteRow(x,()=>{selected=x.id;clients()}),'quoteRequests','Aucun dossier correspondant.')));
  left.append(panel('Plannings sans correspondance certaine',list(unlinked,planRow,'planningInbox','Aucun planning à associer.')));
  const chosen=visible.find(x=>x.id===selected)||visible[0];if(chosen)selected=chosen.id;
  split.append(left,panel(chosen?chosen.q.name:'Détail du dossier',chosen?dossier(chosen,ps,qs):note('Sélectionne un dossier.')));target.append(split)
 }
 function docs(){
  const target=$('manager-docs-content');if(!target)return;target.replaceChildren();if(!h)return;
  const qs=quoteRows(),rows=node('div','','m3-list');
  if(!ready.quoteRequests||!ready.quoteDossiers)rows.append(noData(!ready.quoteRequests?'quoteRequests':'quoteDossiers',''));
  else if(!qs.length)rows.append(note('Aucun dossier client.'));
  else for(const x of qs){const files=Object.keys(obj(data.quoteDossiers?.[x.id]?.documents)).length;
   const b=button('',()=>{documentId=x.id;docs()},'m3-row'),copy=node('span','','m3-copy');
   copy.append(node('strong',x.q.name),node('small',fmt(x.q.date)+' · '+files+' PDF'));b.append(copy,node('span','Gérer les PDF','m3-tag'));rows.append(b);
  }
  const picked=qs.find(x=>x.id===documentId),split=node('div','','m3-split');
  split.append(panel('Documents par client',rows));
  if(picked&&ready.quoteDossiers)split.append(panel(picked.q.name,window.DJICE_DOSSIERS.render(picked.id)));
  else split.append(panel('Documents PDF',note('Sélectionne un dossier pour ajouter ou télécharger ses documents.')));
  target.append(split);
 }
 function finances(){
  const target=$('manager-finances-content');if(!target)return;target.replaceChildren();if(!h)return;
  const accepted=quoteRows().filter(x=>x.q.status==='accepte'),t=totals(accepted),stats=node('div','','m3-stats');
  for(const [l,v] of [['Montants acceptés',t.total],['Encaissé',t.received],['Solde restant',t.remaining]]){const m=node('div','','m3-metric');m.append(node('span',l),node('strong',ready.quoteMeta&&ready.quoteRequests?eur(v):'—'));stats.append(m)}
  const rows=list(accepted,x=>{const b=button('',()=>openQuote(x.id,'payments'),'m3-row'),c=node('span','','m3-copy'),m=money(x.id);c.append(node('strong',x.q.name),node('small',fmt(x.q.date)+' · '+(ready.quoteMeta?'Reçu : '+eur(m.received):'Paiement indisponible')));b.append(c,node('strong',ready.quoteMeta?eur(Math.max(0,m.total-m.received)):'—','m3-arrow'));return b},'quoteRequests','Aucune prestation acceptée.');
  target.append(stats,panel('Règlements par prestation',rows));if(ready.quoteMeta&&accepted.some(x=>!data.quoteMeta?.[x.id]))target.append(note('Certains devis acceptés n’ont pas encore de montant renseigné.'))
 }
 function render(){home();clients();docs();finances()}
 function detach(){epoch++;if(liveStop)liveStop();liveStop=null;liveState=null;projection=null;projectionFailed=false;h=null;data={};ready={};failed={};selected='';documentId='';filter='';for(const id of ['manager-home-content','manager-clients-content','manager-docs-content','manager-finances-content'])$(id)?.replaceChildren();if($('manager-client-search'))$('manager-client-search').value=''}
 function refreshPlans(){const direct=liveState?.records;if(direct){data.planningInbox={records:direct,lastSync:liveState.lastSync};ready.planningInbox=true;failed.planningInbox=false;}else{data.planningInbox=obj(projection);ready.planningInbox=!!data.planningInbox.lastSync;failed.planningInbox=projectionFailed;}render();}
 function connect(ctx){detach();h=ctx;const token=epoch;render();liveStop=window.DJICE_PLANNING_LIVE?.subscribe(s=>{if(token!==epoch)return;liveState=s;refreshPlans();});for(const key of keys)ctx.listen(ctx.db.ref(key),s=>{if(token!==epoch)return;if(key==='planningInbox'){projection=s.val();projectionFailed=false;refreshPlans();return;}data[key]=obj(s.val());ready[key]=true;failed[key]=false;render()},()=>{if(token!==epoch)return;if(key==='planningInbox'){projection=null;projectionFailed=true;refreshPlans();return;}delete data[key];ready[key]=false;failed[key]=true;render()})}
 function bind(){const search=$('manager-client-search');if(search)search.addEventListener('input',()=>{filter=search.value;clients()});$('manager-v3-backup')?.addEventListener('click',()=>h?.backup());$('manager-v3-auto')?.addEventListener('click',()=>h?.autoBackup())}
 return {bind,connect,detach};
})();
