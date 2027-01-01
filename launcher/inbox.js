'use strict';
(()=>{
  if(!window.DJICE_NOTIFICATIONS_ONLY)return;
  const $=id=>document.getElementById(id);
  const el=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=String(value??'');if(cls)e.className=cls;return e;};
  const categoryLabels={mariage:'Mariage',anniversaire:'Anniversaire',prive:'Soirée privée',autre:'Autre'};
  const categoryPlural={mariage:'Mariages',anniversaire:'Anniversaires',prive:'Soirées privées',autre:'Autres'};
  const quotesStatus={nouveau:'Nouvelle',en_cours:'En cours',envoye:'Devis envoyé',accepte:'Acceptée',refuse:'Refusée'};
  const plansStatus={received:'Reçu',confirmed:'Confirmé',done:'Terminé'};
  const normal=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const category=value=>{const s=normal(value);return s.includes('mariage')?'mariage':s.includes('anniversaire')?'anniversaire':s==='prive'||s.includes('soiree prive')?'prive':'autre';};
  const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value.split('-').reverse().join('/'):'Date non renseignée';
  const dateTime=value=>Number.isFinite(value)&&value>0?new Date(value).toLocaleString('fr-FR'):'—';
  const initial=new URLSearchParams(location.search).get('inbox');
  let kind=initial==='planning'?'planning':'quote',session=null,sessionEpoch=0,qStop=null,pStop=null,liveState=null,fallbackPlanning=null;
  const state={quote:{rows:[],ready:false,error:'',loading:false},planning:{rows:[],ready:false,error:'',loading:false}};
  const openIds={quote:new Set(),planning:new Set()};
  function refreshPlanning(){const direct=liveState?.records;if(direct){const snap={val:()=>({records:direct,lastSync:liveState.lastSync})};state.planning={...planningState(snap),direct:true,online:liveState.mode==='live'};}else state.planning=fallbackPlanning||{rows:[],ready:false,error:'',loading:true};render();}
  function clean(k){state[k]={rows:[],ready:false,error:'',loading:false};openIds[k].clear();}
  function dataRows(k){return state[k].rows;}
  function quoteRows(snap){return Object.entries(snap.val()||{}).filter(([,v])=>v&&typeof v==='object'&&typeof v.name==='string').map(([id,v])=>({id,v,category:category(v.eventType),name:v.name,date:v.date,place:v.place,status:quotesStatus[v.status]||'Nouvelle',received:v.createdAt||0})).sort((a,b)=>b.received-a.received);}
  function planRows(snap){return Object.entries(snap.val()?.records||{}).flatMap(([id,v])=>{try{const p=JSON.parse(v.payload);if(!p||typeof p.names!=='string')return [];return [{id,v:p,category:category(p.type),name:p.names,date:p.date,place:p.location,status:plansStatus[v.status]||'Reçu',received:v.updatedAt||v.createdAt||0}];}catch{return [];}}).sort((a,b)=>b.received-a.received);}
  function planningState(snap){const lastSync=snap.val()?.lastSync||0;return {rows:planRows(snap),ready:!!lastSync,loading:false,error:lastSync?'':'Les plannings sont en attente de leur première synchronisation.',lastSync};}
  function fields(parent,items){const dl=el('dl',undefined,'inbox-fields');for(const [label,value] of items){dl.append(el('dt',label),el('dd',value===undefined||value===null||value===''?'Non renseigné':value));}parent.append(dl);}
  function renderCard(k,r){
    const c=el('details',undefined,'inbox-card');c.open=openIds[k].has(r.id);c.ontoggle=()=>{if(c.open)openIds[k].add(r.id);else openIds[k].delete(r.id);};
    const s=el('summary'),badges=el('div',undefined,'inbox-card-badges');
    badges.append(el('span',categoryLabels[r.category],'inbox-pill'),el('span',r.status,'inbox-pill state'));
    s.append(badges,el('strong',r.name||'Dossier','inbox-card-title'),el('span',date(r.date)+(r.place?' · '+r.place:''),'inbox-card-meta'));
    const body=el('div',undefined,'inbox-card-body'),v=r.v;
    if(k==='quote'){
      fields(body,[['Nom et prénom',v.name],['Téléphone',v.phone],['Adresse e-mail',v.email],['Type d’événement',v.eventType],['Formule',v.formula],['Date',date(v.date)],['Lieu / salle',v.place],['Adresse de facturation',v.billingAddress],['Heure de début',v.start],['Heure de fin',v.end],['Nombre d’invités',v.guests],['Précisions / demandes particulières',v.message],['Reçue le',dateTime(v.createdAt)]]);
    }else{
      fields(body,[['Nom(s) des clients',v.names],['E-mail',v.email],['Type d’événement',categoryLabels[r.category]],['Date',date(v.date)],['Lieu / salle',v.location],['Nombre d’invités',v.guests],['Musiques souhaitées',v.music],['Musiques à éviter',v.avoid],['Consignes générales',v.notes]]);
      body.append(el('h3','Programme de la soirée'));
      const steps=Array.isArray(v.steps)?v.steps.slice(0,60):[];
      if(!steps.length)body.append(el('p','Aucun moment renseigné.','inbox-card-meta'));
      for(const step of steps){if(!step||typeof step!=='object')continue;const line=el('div',undefined,'inbox-step');line.append(el('strong',(step.time||'—')+(step.day?' (J+'+step.day+')':'')+' · '+(step.title||'Moment')));if(step.duration!==undefined)line.append(el('span',step.duration+' min'));if(step.song)line.append(el('span','Musique : '+step.song));if(step.note)line.append(el('span','Consigne : '+step.note));body.append(line);}
    }
    c.append(s,body);return c;
  }
  function render(){
    const a=state[kind],authorized=!!session,logged=authorized;
    $('inbox-quote-count').textContent=authorized&&state.quote.ready?state.quote.rows.length:'—';
    $('inbox-planning-count').textContent=authorized&&state.planning.ready?state.planning.rows.length:'—';
    for(const b of document.querySelectorAll('[data-inbox]')){const active=b.dataset.inbox===kind;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}
    $('inbox-signin').hidden=authorized;
    $('inbox-refresh').hidden=!logged||(kind==='planning'&&liveState?.mode==='live');
    const liveButton=$('inbox-live-enable'),liveStatus=$('inbox-live-status');liveStatus.hidden=!logged||kind!=='planning';liveStatus.textContent=liveState?.message||'Active la réception en direct avec Google.';liveButton.hidden=!logged||kind!=='planning'||['live','loading'].includes(liveState?.mode);liveButton.disabled=!!liveState?.busy;
    $('inbox-refresh').disabled=a.loading;
    $('inbox-filters').hidden=!logged;
    const list=$('inbox-list');list.replaceChildren();
    const status=$('inbox-status');
    if(!authorized){status.textContent='Connecte-toi à ton administration pour consulter tes dossiers privés. Les notifications restent actives après déconnexion.';return;}
    if(a.error){status.textContent=a.error;return;}
    if(!a.ready){status.textContent='Chargement sécurisé des dossiers…';return;}
    const rows=dataRows(kind),cat=$('inbox-category').value,q=normal($('inbox-search').value);
    for(const o of $('inbox-category').options){o.textContent=(categoryPlural[o.value]||'Tous les événements')+' ('+rows.filter(r=>!o.value||r.category===o.value).length+')';}
    const visible=rows.filter(r=>(!cat||r.category===cat)&&(!q||normal([r.name,r.place,r.date,date(r.date),r.v.email,categoryLabels[r.category],r.status].join(' ')).includes(q)));
    status.textContent=visible.length+' '+(kind==='quote'?'demande(s) de devis':'planning(s)')+(a.loading?' · Actualisation…':'')+(cat?' · '+categoryPlural[cat]:'')+(kind==='planning'&&a.lastSync?(a.direct?(a.online?' · En direct':' · Dernière lecture directe '+dateTime(a.lastSync)):' · Mode de secours · Synchronisé le '+dateTime(a.lastSync)+(Date.now()-a.lastSync>20*60000?' (synchronisation en attente)':'')):'');
    if(!visible.length)list.append(el('p',rows.length?'Aucun dossier dans cette catégorie ou cette recherche.':'Aucun dossier reçu.','inbox-status'));
    else for(const row of visible)list.append(renderCard(kind,row));
  }
  function changeKind(next){if(!['quote','planning'].includes(next))return;kind=next;$('inbox-category').value='';$('inbox-search').value='';render();}
  function listenQuotes(a,epoch){
    state.quote.loading=true;render();
    qStop=a.onValue(a.ref(a.db,'quoteRequests'),snap=>{if(sessionEpoch!==epoch)return;state.quote={rows:quoteRows(snap),ready:true,loading:false,error:''};render();},()=>{if(sessionEpoch!==epoch)return;clean('quote');state.quote.error='Impossible de consulter les devis. Vérifie ta connexion et ton compte administrateur.';render();});
  }
  function listenPlans(a,epoch){
    state.planning.loading=true;render();
    pStop=a.onValue(a.ref(a.db,'planningInbox'),snap=>{if(sessionEpoch!==epoch)return;fallbackPlanning=planningState(snap);refreshPlanning();},()=>{if(sessionEpoch!==epoch)return;fallbackPlanning={rows:[],ready:false,loading:false,error:'Impossible de consulter les plannings de secours.'};refreshPlanning();});
  }
  function syncSession(){
    const current=window.DJICE_INBOX_SESSION?.get()||null;
    if(current===session)return;
    session=current;sessionEpoch++;
    if(qStop){qStop();qStop=null;}if(pStop){pStop();pStop=null;}
    clean('quote');clean('planning');fallbackPlanning=null;liveState=null;
    if(!session){void window.DJICE_MOBILE_LIVE?.disconnect();render();return;}
    listenQuotes(session,sessionEpoch);listenPlans(session,sessionEpoch);void window.DJICE_MOBILE_LIVE?.connect(session);
  }
  $('inbox-signin').onclick=()=>{const settings=$('notification-settings');if(settings)settings.open=true;$('notify-login').scrollIntoView({block:'center',behavior:'smooth'});$('notify-email').focus({preventScroll:true});};
  $('inbox-category').onchange=render;$('inbox-search').oninput=render;
  $('inbox-refresh').onclick=async()=>{
    if(!session)return;
    const k=kind,a=session,epoch=sessionEpoch;state[k].loading=true;render();
    try{if(k==='quote'){const snap=await a.get(a.ref(a.db,'quoteRequests'));if(epoch!==sessionEpoch)return;state.quote={rows:quoteRows(snap),ready:true,loading:false,error:''};}
    else{if(liveState?.records){await window.DJICE_MOBILE_LIVE?.activate();return;}const snap=await a.get(a.ref(a.db,'planningInbox'));if(epoch!==sessionEpoch)return;fallbackPlanning=planningState(snap);refreshPlanning();}}
    catch{if(epoch===sessionEpoch){state[k].error='Actualisation impossible. Vérifie Internet puis réessaie.';state[k].loading=false;}}finally{if(epoch===sessionEpoch)render();}
  };
  document.querySelectorAll('[data-inbox]').forEach(b=>b.onclick=()=>changeKind(b.dataset.inbox));
  window.addEventListener('djice:admin-session',syncSession);
  navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='DJICE_OPEN_INBOX')changeKind(e.data.kind);});
  $('inbox-live-enable').onclick=()=>window.DJICE_MOBILE_LIVE?.activate();
  window.DJICE_MOBILE_LIVE?.subscribe(s=>{liveState=s;if(session)refreshPlanning();});
  syncSession();render();
})();

