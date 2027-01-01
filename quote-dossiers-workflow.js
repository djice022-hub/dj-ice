'use strict';
window.DJICE_QUOTES=(()=>{
  const $=id=>document.getElementById(id);
  const statuses={nouveau:'Nouvelle',en_cours:'En cours',envoye:'Devis envoyé',accepte:'Acceptée',refuse:'Refusée'};
  let hooks=null,items=[],selected='',ready=false,meta={},bookings={},metaReady=false,bookingsReady=false,epoch=0,notified=false,reminderTimer=null,busy=false,lastReminderDay='';
  const text=(tag,value,cls)=>{const n=document.createElement(tag);n.textContent=String(value??'');if(cls)n.className=cls;return n;};
  const button=(label,cls,fn)=>{const b=text('button',label,cls);b.type='button';b.onclick=fn;return b;};
  const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value.split('-').reverse().join('/'):'—';
  const dateReceived=value=>Number.isFinite(value)?new Date(value).toLocaleString('fr-FR'):'—';
  const normalized=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const category=value=>{const s=normalized(value).trim();return s.includes('mariage')?'mariage':s.includes('anniversaire')?'anniversaire':s==='prive'||s.includes('soiree prive')?'prive':'autre';};
  const dayKey=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const dayNumber=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?Date.parse(value+'T00:00:00Z')/864e5:NaN;
  const toDay=n=>new Date(n*864e5).toISOString().slice(0,10);
  const dayRange=(start,end)=>{
    const a=dayNumber(start),b=dayNumber(end||start);
    if(!Number.isFinite(a)||!Number.isFinite(b)||b<a||b-a>30||toDay(a)!==start||toDay(b)!==(end||start))return [];
    return Array.from({length:b-a+1},(_,i)=>toDay(a+i));
  };
  const linked=id=>Object.keys(bookings).filter(d=>bookings[d]===id).sort();
  const euros=c=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format((Number(c)||0)/100);
  const payment=id=>meta[id]||{total:0,deposit:0,received:0};
  const tell=(message)=>hooks?.status(message);
  function notification(message){
    tell(message);
    if(typeof Notification!=='undefined'&&Notification.permission==='granted'&&notified){try{new Notification('DJ ICE', {body:message,icon:'logo.webp'});}catch{}}
  }
  async function enableNotifications(){
    if(typeof Notification==='undefined'){tell('Notifications du navigateur indisponibles. Le compteur des demandes reste actif.');return;}
    try{const permission=await Notification.requestPermission();notified=permission==='granted';$('quote-notify').textContent=notified?'Notifications activées':'Activer les notifications';tell(notified?'Notifications activées tant que l’administration est ouverte.':'Notifications non autorisées. Le compteur reste actif.');if(notified)reminders();}catch{tell('Notifications indisponibles dans ce navigateur.');}
  }
  function reminders(){
    const out=$('quote-reminders');out.replaceChildren();
    if(!ready||!bookingsReady){out.append(text('p','Chargement des rappels…'));return;}
    const now=dayNumber(dayKey());
    const upcoming=items.flatMap(([id,v])=>{
      const dates=linked(id).filter(d=>dayNumber(d)>=now);
      const event=dates[0];
      if(v.status!=='accepte'||!event||dayNumber(event)-now>14)return [];
      return [{id,v,event,days:dayNumber(event)-now}];
    }).sort((a,b)=>a.event.localeCompare(b.event));
    const manual=Object.keys(hooks?.getCalendar?.()?.dates||{}).filter(d=>hooks.getCalendar().dates[d]===true&&!bookings[d]&&dayNumber(d)>=now&&dayNumber(d)-now<=14).sort();
    const imminent=upcoming.filter(r=>r.days<=1).length+manual.filter(d=>dayNumber(d)-now<=1).length;
    if(imminent&&notified&&lastReminderDay!==dayKey()&&typeof Notification!=='undefined'&&Notification.permission==='granted'){lastReminderDay=dayKey();try{new Notification('DJ ICE — Rappel',{body:imminent+' prestation(s) ou date(s) réservée(s) aujourd’hui ou demain. Consultez votre administration.',icon:'logo.webp'});}catch{}}
    if(!upcoming.length&&!manual.length){out.append(text('p','Aucune date réservée dans les 14 prochains jours.','quote-empty'));return;}
    for(const r of upcoming){const b=button('', 'quote-row',()=>{$('quote-filter').value='';$('quote-category').value='';$('quote-search').value='';selected=r.id;render();$('quote-detail').scrollIntoView({block:'start'});});const copy=text('div','');copy.append(text('strong',r.v.name),text('small',date(r.event)+' · '+(r.v.place||r.v.eventType)));const p=payment(r.id);if(p.total>p.received)copy.append(text('small','Reste à encaisser : '+euros(p.total-p.received)));b.append(copy,text('span',r.days===0?'Aujourd’hui':r.days===1?'Demain':'Dans '+r.days+' jours','quote-pill'));out.append(b);}
    for(const d of manual){const b=button('', 'quote-row',()=>hooks.selectPanel('calendar-panel'));const copy=text('div','');copy.append(text('strong','Date réservée'),text('small',date(d)+' · Calendrier'));const days=dayNumber(d)-now;b.append(copy,text('span',days===0?'Aujourd’hui':days===1?'Demain':'Dans '+days+' jours','quote-pill'));out.append(b);}
  }
  function paymentEditor(id){
    const wrapper=text('section','','quote-subpanel');wrapper.dataset.managerFocus='payments';wrapper.append(text('h3','Acompte et paiements'));
    if(!metaReady){wrapper.append(text('p','Suivi des paiements indisponible.'));return wrapper;}
    const p=payment(id),fields=text('div','','form-grid'),inputs={};
    for(const [name,label] of [['total','Montant du devis (€)'],['deposit','Acompte prévu (€)'],['received','Total encaissé (€)']]){
      const lab=text('label',label),input=document.createElement('input');input.type='number';input.min='0';input.max='100000';input.step='0.01';input.value=meta[id]?String((p[name]||0)/100):'';input.placeholder='0,00';lab.append(input);fields.append(lab);inputs[name]=input;
    }
    const balance=text('p',p.total>0?'Reste à encaisser : '+euros(p.total-p.received)+(p.deposit>p.received?' · Acompte restant : '+euros(p.deposit-p.received):p.deposit?' · Acompte réglé':''):'Renseignez le montant du devis.','quote-balance');
    const save=button('Enregistrer les paiements','secondary',async()=>{
      if(busy)return;
      const values=Object.fromEntries(Object.entries(inputs).map(([k,input])=>[k,Math.round(Number(input.value||0)*100)]));
      if(Object.values(values).some(n=>!Number.isInteger(n)||n<0||n>10000000)||values.deposit>values.total||values.received>values.total){tell('Vérifiez les montants : acompte et encaissements ne peuvent pas dépasser le devis.');return;}
      const token=epoch;busy=true;save.disabled=true;
      try{hooks.requireAdmin();const update={['quoteMeta/'+id]:{...values,updatedAt:firebase.database.ServerValue.TIMESTAMP}};window.DJICE_DOSSIERS.historyPatch(id,'Suivi des acomptes et paiements mis à jour',update);await hooks.db.ref().update(update);if(token===epoch)tell('Paiements enregistrés.');}
      catch(e){if(token===epoch)hooks?.showError(e);}finally{busy=false;save.disabled=false;}
    });
    wrapper.append(fields,balance,save);return wrapper;
  }
  async function saveStatus(id,v,next,end){
    if(busy)return;
    const token=epoch,h=hooks;busy=true;
    try{
      h.requireAdmin();
      const [calSnap,bookSnap]=await Promise.all([h.db.ref('calendar').once('value'),h.db.ref('quoteBookings').once('value')]);
      if(token!==epoch)return;
      const cal=calSnap.val(),current=bookSnap.val()||{},owned=Object.keys(current).filter(d=>current[d]===id).sort();
      const update={['quoteRequests/'+id+'/status']:next};
      if(next==='accepte'){
        const dates=dayRange(v.date,end||v.date);
        if(!dates.length){tell('Vérifiez la période : de 1 à 31 jours maximum.');return;}
        if(cal?.initialized!==true){tell('Activez d’abord votre calendrier des réservations.');return;}
        if(dates.some(d=>d<dayKey()&&!owned.includes(d))){tell('Impossible de réserver une nouvelle date passée.');return;}
        const conflict=dates.find(d=>(current[d]&&current[d]!==id)||(cal.dates?.[d]===true&&current[d]!==id));
        if(conflict){tell('Date déjà réservée : '+date(conflict)+'. Vérifiez le calendrier avant de confirmer.');return;}
        const release=owned.filter(d=>!dates.includes(d));
        if(!confirm('Confirmer la réservation du '+date(dates[0])+(dates.length>1?' au '+date(dates.at(-1)):'')+' ? Le calendrier sera mis à jour.'+(release.length?' Les anciennes dates liées à ce devis seront libérées.':'')))return;
        for(const d of release){update['calendar/dates/'+d]=null;update['quoteBookings/'+d]=null;}
        for(const d of dates){update['calendar/dates/'+d]=true;update['quoteBookings/'+d]=id;}
      }else if(owned.length){
        if(!confirm('Changer le statut et libérer les dates réservées par ce devis ?'))return;
        for(const d of owned){update['calendar/dates/'+d]=null;update['quoteBookings/'+d]=null;}
      }
      window.DJICE_DOSSIERS.historyPatch(id,next==='accepte'?'Réservation confirmée et calendrier synchronisé':'Statut modifié : '+statuses[next],update);h.requireAdmin();await h.db.ref().update(update);
      if(token===epoch)tell(next==='accepte'?'Réservation confirmée et calendrier synchronisé.':owned.length?'Statut modifié et dates libérées.':'Statut enregistré.');
    }catch(e){if(token===epoch)h.showError(e);}finally{busy=false;}
  }
  async function deleteQuote(id){
    if(busy)return;const token=epoch,h=hooks;busy=true;
    try{
      h.requireAdmin();const current=(await h.db.ref('quoteBookings').once('value')).val()||{};
      if(token!==epoch)return;const owned=Object.keys(current).filter(d=>current[d]===id);
      if(!confirm('Supprimer définitivement cette demande, ses documents PDF, notes, checklist, historique et suivi des paiements ?'+(owned.length?' Les dates liées seront aussi libérées.':'')+' Le planning éventuel est conservé.'))return;
      const update={['quoteRequests/'+id]:null,['quoteMeta/'+id]:null,['quoteDossiers/'+id]:null,['quoteFiles/'+id]:null};for(const d of owned){update['calendar/dates/'+d]=null;update['quoteBookings/'+d]=null;}
      h.requireAdmin();await h.db.ref().update(update);if(token===epoch){selected='';tell('Demande supprimée.');}
    }catch(e){if(token===epoch)h.showError(e);}finally{busy=false;}
  }
  function render(){
    const list=$('quote-list'),detail=$('quote-detail');list.replaceChildren();detail.replaceChildren();
    const count=items.filter(([,v])=>v.status==='nouveau').length;
    for(const o of $('quote-category').options){const label=({mariage:'Mariages',anniversaire:'Anniversaires',prive:'Soirées privées',autre:'Autres'})[o.value]||'Tous les événements';o.textContent=label+(ready?' ('+items.filter(([,v])=>!o.value||category(v.eventType)===o.value).length+')':'');}
    $('quote-tab-count').textContent=ready&&count?' · '+count:'';
    for(const s of Object.keys(statuses))$('quote-count-'+s).textContent=ready?items.filter(([,v])=>v.status===s).length:'—';
    $('quote-payment-total').textContent=metaReady&&ready?euros(items.filter(([,v])=>v.status==='accepte').reduce((n,[id])=>n+Math.max(0,payment(id).total-payment(id).received),0)):'—';
    reminders();
    if(!ready){detail.append(text('p','Les demandes apparaîtront après connexion.'));return;}
    const filter=$('quote-filter').value,cat=$('quote-category').value,q=normalized($('quote-search').value.trim());
    const visible=items.filter(([,v])=>(!filter||v.status===filter)&&(!cat||category(v.eventType)===cat)&&(!q||normalized([v.name,v.phone,v.email,v.date,date(v.date),v.place,v.formula,v.eventType].join(' ')).includes(q)));
    if(!visible.length)list.append(text('p',items.length?'Aucune demande correspondante.':'Aucune demande reçue.','quote-empty'));
    for(const [id,v] of visible){const b=button('', 'quote-row'+(selected===id?' active':''),()=>{selected=id;render();});const a=text('div','');a.append(text('strong',v.name||'Demande'),text('small',date(v.date)+' · '+(v.eventType||'Événement')),text('small',v.place||'Lieu non précisé'));if(linked(id).length)a.append(text('small','Calendrier réservé'));b.append(a,text('span',statuses[v.status]||'Nouvelle','quote-pill'));list.append(b);}
    const record=visible.find(([id])=>id===selected);
    if(!record){detail.append(text('h3','Détail de la demande'),text('p','Sélectionnez une demande pour préparer votre devis.'));return;}
    const [id,v]=record;detail.append(text('h3',v.name||'Demande de devis'),text('p','Reçue le '+dateReceived(v.createdAt)));
    const fields=[['Nom et prénom',v.name],['Téléphone',v.phone],['Adresse e-mail',v.email],['Type d’événement',v.eventType],['Formule souhaitée',v.formula],['Date de l’événement',date(v.date)],['Ville / lieu',v.place],['Adresse de facturation',v.billingAddress],['Heure de début',v.start],['Heure de fin',v.end],['Nombre d’invités',v.guests],['Précisions / demandes particulières',v.message]];
    const dl=text('dl','','quote-fields');for(const [label,value] of fields)dl.append(text('dt',label),text('dd',value||'Non renseigné'));detail.append(dl);
    const label=text('label','Statut');const select=document.createElement('select');
    for(const [value,title] of Object.entries(statuses)){const o=text('option',title);o.value=value;select.append(o);}select.value=v.status||'nouveau';label.append(select);detail.append(label);
    const reserved=linked(id),period=text('div','','quote-subpanel');period.append(text('h3','Réservation et calendrier'));
    const endLabel=text('label','Dernier jour réservé (facultatif)'),end=document.createElement('input');end.type='date';end.min=v.date;end.value=reserved.at(-1)||(/\b2\s*jours?\b/i.test(v.formula)&&Number.isFinite(dayNumber(v.date))?toDay(dayNumber(v.date)+1):v.date);endLabel.append(end);period.append(text('p','Premier jour : '+date(v.date)+(reserved.length?' · '+reserved.length+' jour(s) réservés':'')),endLabel,text('p','Enregistrer le statut « Acceptée » bloque ces dates si elles sont libres.','small'));detail.append(period);
    const actions=text('div','','form-actions');
    const change=button('Enregistrer le statut','',()=>saveStatus(id,v,select.value,end.value));change.disabled=!bookingsReady;actions.append(change);
    const plan=button('Créer / ouvrir le planning','secondary',()=>{try{hooks.requireAdmin();hooks.openPlanning({id,name:v.name,email:v.email,phone:v.phone,eventType:v.eventType,date:v.date,place:v.place,billingAddress:v.billingAddress,formula:v.formula,start:v.start,end:v.end,guests:v.guests,message:v.message,confirmed:v.status==='accepte'&&linked(id).length>0});}catch(e){hooks?.showError(e);}});actions.append(plan);
    if(typeof v.phone==='string'&&/^[+0-9 .()/-]{3,35}$/.test(v.phone)){const a=text('a','Appeler','action-link');a.href='tel:'+v.phone.replace(/[^+0-9]/g,'');actions.append(a);}
    if(typeof v.email==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)){const a=text('a','Répondre par e-mail','action-link');a.href='mailto:'+encodeURIComponent(v.email)+'?subject='+encodeURIComponent('Votre demande de devis DJ ICE');actions.append(a);}
    const copy=button('Copier les informations','secondary',async()=>{try{await navigator.clipboard.writeText(fields.map(([k,val])=>k+' : '+(val||'Non renseigné')).join('\n'));tell('Informations copiées.');}catch{tell('Copie impossible dans ce navigateur.');}});actions.append(copy);
    const del=button('Supprimer définitivement','danger',()=>deleteQuote(id));del.disabled=!bookingsReady||!metaReady;actions.append(del);detail.append(actions,paymentEditor(id),window.DJICE_DOSSIERS.render(id));
  }
  function bind(){ $('quote-search').addEventListener('input',render);$('quote-filter').addEventListener('change',render);$('quote-category').addEventListener('change',render);$('quote-notify').onclick=enableNotifications; $('quote-backup').onclick=()=>hooks?.backup(); }
  function detach(){window.DJICE_DOSSIERS.detach();epoch++;hooks=null;items=[];selected='';ready=false;meta={};bookings={};metaReady=bookingsReady=false;busy=false;notified=false;lastReminderDay='';clearInterval(reminderTimer);$('quote-search').value='';$('quote-filter').value='';$('quote-category').value='';$('quote-info').textContent='Connexion requise.';$('quote-notify').textContent='Activer les notifications';render();}
  function connect(h){window.DJICE_DOSSIERS.connect(h);hooks=h;const token=++epoch;ready=false;notified=typeof Notification!=='undefined'&&Notification.permission==='granted';if(notified)$('quote-notify').textContent='Notifications activées';$('quote-info').textContent='Chargement des demandes…';render();
    h.listen(h.db.ref('quoteRequests'),snap=>{if(token!==epoch)return;const old=new Set(items.map(([id])=>id));const wasReady=ready;items=Object.entries(snap.val()||{}).filter(([,v])=>v&&typeof v==='object'&&typeof v.name==='string').sort((a,b)=>(b[1].createdAt||0)-(a[1].createdAt||0));ready=true;const news=items.filter(([id,v])=>!old.has(id)&&v.status==='nouveau');$('quote-info').textContent=items.length+' demande(s) reçue(s) en ligne.';render();if(wasReady&&news.length)notification(news.length===1?'Nouvelle demande de devis reçue !':news.length+' nouvelles demandes de devis reçues !');},()=>{if(token!==epoch)return;ready=false;items=[];selected='';$('quote-info').textContent='Demandes indisponibles : vérifiez la connexion et les règles Firebase.';render();});
    h.listen(h.db.ref('quoteMeta'),snap=>{if(token!==epoch)return;meta=snap.val()||{};metaReady=true;render();},()=>{if(token!==epoch)return;meta={};metaReady=false;render();});
    h.listen(h.db.ref('quoteBookings'),snap=>{if(token!==epoch)return;bookings=snap.val()||{};bookingsReady=true;render();h.onBookingsChanged();},()=>{if(token!==epoch)return;bookings={};bookingsReady=false;render();h.onBookingsChanged();});
    reminderTimer=setInterval(()=>{if(token===epoch)reminders();},60000);
  }
  function bookingOwner(day){return bookingsReady?bookings[day]||'':null;}
  function openBooking(day){const id=bookingOwner(day);if(!id)return;selected=id;$('quote-search').value='';$('quote-filter').value='';$('quote-category').value='';hooks.selectPanel('quotes-panel');render();}
  function openRequest(id,focus){if(!hooks||typeof id!=='string')return;selected=id;$('quote-search').value='';$('quote-filter').value='';$('quote-category').value='';render();const detail=$('quote-detail');const target=focus==='payments'?detail.querySelector('[data-manager-focus=payments]'):focus==='documents'?detail.querySelector('.dossier'):null;(target||detail).scrollIntoView({block:'nearest'});}
  return {bind,detach,connect,bookingOwner,openBooking,openRequest,refreshReminders:reminders};
})();

