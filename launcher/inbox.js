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
  const sdk='https://www.gstatic.com/firebasejs/13.5.1/';
  const initial=new URLSearchParams(location.search).get('inbox');
  let kind=initial==='planning'?'planning':'quote',session=null,sessionEpoch=0,qStop=null,pStop=null,pa=null,paLoad=null,pSigned=false,pBusy=false;
  const state={quote:{rows:[],ready:false,error:'',loading:false},planning:{rows:[],ready:false,error:'',loading:false}};
  const openIds={quote:new Set(),planning:new Set()};
  function clean(k){state[k]={rows:[],ready:false,error:'',loading:false};openIds[k].clear();}
  function dataRows(k){return state[k].rows;}
  const planEmail='djice022@gmail.com';
  function validGoogle(user){return !!user&&user.emailVerified&&user.email?.toLowerCase()===planEmail;}
  function quoteRows(snap){return Object.entries(snap.val()||{}).filter(([,v])=>v&&typeof v==='object'&&typeof v.name==='string').map(([id,v])=>({id,v,category:category(v.eventType),name:v.name,date:v.date,place:v.place,status:quotesStatus[v.status]||'Nouvelle',received:v.createdAt||0})).sort((a,b)=>b.received-a.received);}
  function planRows(snap){return snap.docs.flatMap(d=>{try{const v=d.data(),p=JSON.parse(v.payload);if(!p||typeof p.names!=='string')return [];return [{id:d.id,v:p,category:category(p.type),name:p.names,date:p.date,place:p.location,status:plansStatus[v.status]||'Reçu',received:v.updatedAt?.toMillis?.()||v.createdAt?.toMillis?.()||0}];}catch{return [];}}).sort((a,b)=>b.received-a.received);}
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
    const a=state[kind],authorized=!!session,logged=authorized&&(kind==='quote'||pSigned);
    $('inbox-quote-count').textContent=authorized&&state.quote.ready?state.quote.rows.length:'—';
    $('inbox-planning-count').textContent=authorized&&pSigned&&state.planning.ready?state.planning.rows.length:'—';
    for(const b of document.querySelectorAll('[data-inbox]')){const active=b.dataset.inbox===kind;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}
    $('inbox-signin').hidden=authorized;
    $('inbox-google').hidden=!authorized||kind!=='planning'||pSigned;
    $('inbox-google').disabled=pBusy||!pa;
    $('inbox-google-remember-label').hidden=$('inbox-google').hidden;
    $('inbox-google-logout').hidden=!authorized||kind!=='planning'||!pSigned;
    $('inbox-refresh').hidden=!logged;
    $('inbox-refresh').disabled=a.loading;
    $('inbox-filters').hidden=!logged;
    const list=$('inbox-list');list.replaceChildren();
    const status=$('inbox-status');
    if(!authorized){status.textContent='Connecte-toi à ton administration pour consulter tes dossiers privés. Les notifications restent actives après déconnexion.';return;}
    if(kind==='planning'&&!pSigned){status.textContent=state.planning.error||(!pa?'Préparation de la connexion Google…':'Connecte le compte Google DJ ICE pour voir les plannings reçus.');return;}
    if(a.error){status.textContent=a.error;return;}
    if(!a.ready){status.textContent='Chargement sécurisé des dossiers…';return;}
    const rows=dataRows(kind),cat=$('inbox-category').value,q=normal($('inbox-search').value);
    for(const o of $('inbox-category').options){o.textContent=(categoryPlural[o.value]||'Tous les événements')+' ('+rows.filter(r=>!o.value||r.category===o.value).length+')';}
    const visible=rows.filter(r=>(!cat||r.category===cat)&&(!q||normal([r.name,r.place,r.date,date(r.date),r.v.email,categoryLabels[r.category],r.status].join(' ')).includes(q)));
    status.textContent=visible.length+' '+(kind==='quote'?'demande(s) de devis':'planning(s)')+(a.loading?' · Actualisation…':'')+(cat?' · '+categoryPlural[cat]:'');
    if(!visible.length)list.append(el('p',rows.length?'Aucun dossier dans cette catégorie ou cette recherche.':'Aucun dossier reçu.','inbox-status'));
    else for(const row of visible)list.append(renderCard(kind,row));
  }
  function changeKind(next){if(!['quote','planning'].includes(next))return;kind=next;$('inbox-category').value='';$('inbox-search').value='';render();if(kind==='planning'&&session)preparePlanning();}
  function listenQuotes(a,epoch){
    state.quote.loading=true;render();
    qStop=a.onValue(a.ref(a.db,'quoteRequests'),snap=>{if(sessionEpoch!==epoch)return;state.quote={rows:quoteRows(snap),ready:true,loading:false,error:''};render();},()=>{if(sessionEpoch!==epoch)return;clean('quote');state.quote.error='Impossible de consulter les devis. Vérifie ta connexion et ton compte administrateur.';render();});
  }
  function clearPlans(){if(pStop){pStop();pStop=null;}pSigned=false;clean('planning');}
  function listenPlans(){
    if(!session||!pa||!validGoogle(pa.auth.currentUser))return;
    if(pStop)pStop();pSigned=true;state.planning.loading=true;state.planning.error='';const epoch=sessionEpoch;render();
    pStop=pa.onSnapshot(pa.query(pa.collection(pa.db,'planningSubmissions'),pa.orderBy('updatedAt','desc')),snap=>{if(epoch!==sessionEpoch||!pSigned)return;state.planning={rows:planRows(snap),ready:true,loading:false,error:''};render();},()=>{if(epoch!==sessionEpoch)return;clean('planning');state.planning.error='Impossible de consulter les plannings. Vérifie la connexion Google DJ ICE et Internet.';render();});
  }
  async function preparePlanning(){
    if(!session)return;
    const epoch=sessionEpoch;
    if(!paLoad)paLoad=(async()=>{
      const [a,u,f]=await Promise.all(['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(x=>import(sdk+x)));
      const app=a.initializeApp(window.DJICE_PLANNING_FIREBASE,'launcher-planning-inbox');
      const auth=u.initializeAuth(app,{persistence:[u.browserLocalPersistence,u.inMemoryPersistence],popupRedirectResolver:u.browserPopupRedirectResolver});
      await auth.authStateReady();
      pa={...u,...f,auth,db:f.getFirestore(app)};
      u.onAuthStateChanged(auth,user=>{if(pSigned&&!validGoogle(user)){clearPlans();render();}});
      return pa;
    })().catch(e=>{paLoad=null;throw e;});
    try{
      const a=await paLoad;if(!session||epoch!==sessionEpoch)return;
      if(validGoogle(a.auth.currentUser)){if(!pSigned)listenPlans();}
      else if(a.auth.currentUser){await a.signOut(a.auth);if(epoch!==sessionEpoch)return;state.planning.error='Utilise le compte Google DJ ICE autorisé.';}
    }catch{if(epoch===sessionEpoch)state.planning.error='Connexion Google indisponible. Recharge l’application pour réessayer.';}
    render();
  }
  async function googleLogin(){
    if(!session||!pa||pBusy)return;const epoch=sessionEpoch,a=pa;pBusy=true;state.planning.error='';render();
    try{
      await a.setPersistence(a.auth,$('inbox-google-remember').checked?a.browserLocalPersistence:a.inMemoryPersistence);
      const provider=new a.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
      const {user}=await a.signInWithPopup(a.auth,provider,a.browserPopupRedirectResolver);
      if(!session||epoch!==sessionEpoch||!validGoogle(user)){await a.signOut(a.auth);if(epoch===sessionEpoch)state.planning.error='Ce compte n’est pas autorisé. Choisis le compte Google DJ ICE.';return;}
      listenPlans();
    }catch(e){if(epoch===sessionEpoch)state.planning.error=e?.code==='auth/popup-closed-by-user'?'Connexion annulée. Réessaie.':'Connexion Google impossible. Vérifie Internet et autorise la fenêtre Google.';}
    finally{pBusy=false;render();}
  }
  function syncSession(){
    const current=window.DJICE_INBOX_SESSION?.get()||null;
    if(current===session)return;
    const had=!!session;
    session=current||null;sessionEpoch++;if(qStop){qStop();qStop=null;}clean('quote');clearPlans();
    if(!session){if(had&&pa)pa.signOut(pa.auth).catch(()=>{});render();return;}
    listenQuotes(session,sessionEpoch);preparePlanning();
  }
  $('inbox-signin').onclick=()=>{const settings=$('notification-settings');if(settings)settings.open=true;$('notify-login').scrollIntoView({block:'center',behavior:'smooth'});$('notify-email').focus({preventScroll:true});};
  $('inbox-google').onclick=googleLogin;
  $('inbox-google-logout').onclick=async()=>{if(pa){clearPlans();render();await pa.signOut(pa.auth).catch(()=>{});}};
  $('inbox-category').onchange=render;$('inbox-search').oninput=render;
  $('inbox-refresh').onclick=async()=>{
    if(!session)return;
    const k=kind,a=session,epoch=sessionEpoch;state[k].loading=true;render();
    try{if(k==='quote'){const snap=await a.get(a.ref(a.db,'quoteRequests'));if(epoch!==sessionEpoch)return;state.quote={rows:quoteRows(snap),ready:true,loading:false,error:''};}
    else if(pSigned&&pa){const snap=await pa.getDocsFromServer(pa.query(pa.collection(pa.db,'planningSubmissions'),pa.orderBy('updatedAt','desc')));if(epoch!==sessionEpoch||!pSigned)return;state.planning={rows:planRows(snap),ready:true,loading:false,error:''};}}
    catch{if(epoch===sessionEpoch){state[k].error='Actualisation impossible. Vérifie Internet puis réessaie.';state[k].loading=false;}}finally{if(epoch===sessionEpoch)render();}
  };
  document.querySelectorAll('[data-inbox]').forEach(b=>b.onclick=()=>changeKind(b.dataset.inbox));
  window.addEventListener('djice:admin-session',syncSession);
  navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='DJICE_OPEN_INBOX')changeKind(e.data.kind);});
  syncSession();render();
})();
