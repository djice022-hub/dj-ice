'use strict';
(()=>{
const KEY='djice-manager:v1', root=document.getElementById('djicemanager'),nav=document.getElementById('nav'),view=document.getElementById('view'),editor=document.getElementById('editor'),status=document.getElementById('status'),saveState=document.getElementById('save-state'),printArea=document.getElementById('print-area');
const initialGear=['Contrôleur DJ','Enceintes et pieds','Micro','Jeux de lumière','Photobooth et caméra','Imprimante et papier photo','Câbles de secours'];
const initialPrep=['Confirmer le lieu et les horaires','Valider la playlist avec le client','Choisir les animations','Préparer les cadres du photobooth','Vérifier le matériel et le transport','Confirmer le solde de la prestation'];
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const fresh=()=>({version:1,clients:[],events:[],payments:[],documents:[],gear:initialGear.map(name=>({id:uid(),name,checked:false})),prep:{},plans:{},expenses:[],profile:{brand:'DJ ICE',legal:'',address:'',siret:'',email:'',phone:'',vat:'',vatNumber:'',terms:'',validity:'30'},collapsed:false});
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cents=v=>Math.round(Number(v)*100);
const euro=v=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format((v||0)/100);
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const today=()=>iso(new Date());
const fmt=d=>d?new Date(d+'T12:00:00').toLocaleDateString('fr-FR'):'—';
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&iso(new Date(d+'T12:00:00'))===d;
const money=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000000;
const str=(v,max=1000)=>typeof v==='string'&&v.length<=max;
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const statuses=['À confirmer','Confirmée','Terminée','Annulée'];
const methods=['Espèces','Virement','Chèque','Carte','Autre'];
const connectedRoutes=new Set(['calendar','planning','quotes']);
const localRoutes=new Set(['dashboard','events','clients','docs','payments','gear','prep','settings','agenda','plans']);
function openConnected(section){
  if(!connectedRoutes.has(section))return;
  try{if(window.parent!==window&&window.parent.location.origin===location.origin){window.parent.postMessage({type:'DJICE_MANAGER_SECTION',section},location.origin);return;}}catch{}
  location.href='./?v=launcher40#manager-'+section;
}
window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==window.parent||e.data?.type!=='DJICE_MANAGER_LOCAL_SECTION'||!localRoutes.has(e.data.section))return;
  go(e.data.section);
});
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function validate(d){
 if(!obj(d)||d.version!==1||!['clients','events','payments','documents','gear'].every(k=>Array.isArray(d[k])&&d[k].length<=5000)||!obj(d.prep)||!obj(d.profile))return false;
 const ids=new Set();for(const k of ['clients','events','payments','documents','gear'])for(const x of d[k]){if(!obj(x)||!str(x.id,100)||!x.id||! /^[A-Za-z0-9_-]+$/.test(x.id)||['__proto__','constructor','prototype'].includes(x.id)||ids.has(x.id))return false;ids.add(x.id);}
 const clients=new Set(d.clients.map(x=>x.id)),events=new Set(d.events.map(x=>x.id));
 if(!d.clients.every(x=>['name','email','phone','address','notes'].every(k=>str(x[k]))&&x.name.trim()))return false;
 if(!d.events.every(x=>str(x.title,200)&&x.title.trim()&&clients.has(x.clientId)&&validDate(x.date)&&str(x.place,300)&&money(x.amount)&&statuses.includes(x.status)&&str(x.notes)&&str(x.start,10)&&str(x.end,10)))return false;
 if(!d.payments.every(x=>events.has(x.eventId)&&validDate(x.date)&&money(x.amount)&&x.amount>0&&methods.includes(x.method)&&str(x.notes)))return false;
 if(d.events.some(e=>d.payments.filter(p=>p.eventId===e.id).reduce((sum,p)=>sum+p.amount,0)>e.amount))return false;
 if(!d.gear.every(x=>str(x.name,200)&&x.name.trim()&&typeof x.checked==='boolean'))return false;
 if(!Object.entries(d.prep).every(([id,a])=>events.has(id)&&Array.isArray(a)&&a.length===initialPrep.length&&a.every(v=>typeof v==='boolean')))return false;
 if(d.plans!==undefined&&(!obj(d.plans)||!Object.entries(d.plans).every(([id,a])=>events.has(id)&&Array.isArray(a)&&a.length<=500&&a.every(x=>obj(x)&&str(x.id,100)&&/^[A-Za-z0-9_-]+$/.test(x.id)&&str(x.text,200)&&x.text.trim()&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x.time)&&typeof x.done==='boolean')&&new Set(a.map(x=>x.id)).size===a.length)))return false;
 if(d.expenses!==undefined&&(!Array.isArray(d.expenses)||d.expenses.length>5000||!d.expenses.every(x=>obj(x)&&str(x.id,100)&&/^[A-Za-z0-9_-]+$/.test(x.id)&&str(x.label,200)&&x.label.trim()&&validDate(x.date)&&money(x.amount)&&x.amount>0)||new Set(d.expenses.map(x=>x.id)).size!==d.expenses.length))return false;
 const profileOk=p=>obj(p)&&['brand','legal','address','siret','email','phone','vat','vatNumber','terms','validity'].every(k=>str(p[k]))&&['','franchise','0','5.5','10','20'].includes(p.vat);
 if(!profileOk(d.profile)||!d.documents.every(x=>['devis','facture','contrat'].includes(x.kind)&&events.has(x.eventId)&&validDate(x.date)&&validDate(x.serviceDate)&&str(x.ref,100)&&str(x.description)&&money(x.amount)&&money(x.paid)&&profileOk(x.profile)&&obj(x.client)&&['name','email','phone','address','notes'].every(k=>str(x.client[k]))))return false;
 return true;
}
let state=fresh(),storageBlocked=false,raw=null;
try{raw=localStorage.getItem(KEY);if(raw){const parsed=JSON.parse(raw);if(!validate(parsed))throw Error('Sauvegarde illisible');state=parsed;state.plans??={};state.expenses??=[]}}catch(e){storageBlocked=true;saveState.textContent='Sauvegarde indisponible';status.textContent='Impossible de lire les données locales. Elles ne seront pas écrasées. Exporte une sauvegarde ou recharge après vérification.';status.className='error'}
let active='dashboard',selection='',sheetId='',month=new Date(new Date().getFullYear(),new Date().getMonth(),1),search='',openDoc=null,editMode=null;
const msg=(s,error=false)=>{status.textContent=s;status.className=error?'error':''};
function commit(next,message){
 if(storageBlocked){msg('Sauvegarde bloquée : aucune modification enregistrée.',true);return false}
 if(!validate(next)){msg('Les données ne sont pas valides. Vérifie les champs.',true);return false}
 try{if(localStorage.getItem(KEY)!==raw){msg('Les données ont changé dans une autre fenêtre. Recharge le Manager avant de continuer.',true);return false}const blob=JSON.stringify(next);localStorage.setItem(KEY,blob);raw=blob;state=next;saveState.textContent='Enregistré';if(message)msg(message);return true}catch{msg('Impossible d’enregistrer sur cet appareil. Vérifie l’espace disponible et sauvegarde tes données.',true);return false}
}
const clone=()=>JSON.parse(JSON.stringify(state));
const findClient=id=>state.clients.find(c=>c.id===id);
const findEvent=id=>state.events.find(c=>c.id===id);
const paid=id=>state.payments.filter(p=>p.eventId===id).reduce((sum,p)=>sum+p.amount,0);
const balance=id=>(findEvent(id)?.amount||0)-paid(id);
const signed=()=>state.events.filter(e=>['Confirmée','Terminée'].includes(e.status));
const sorted=()=>state.events.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start));
const control=(action,label,cls='secondary',id='')=>'<button type="button" class="'+cls+'" data-action="'+action+'"'+(id?' data-id="'+esc(id)+'"':'')+'>'+label+'</button>';
const tab=(id,label)=>'<button type="button" class="textbtn" data-tab="'+id+'">'+label+'</button>';
const title=(label,heading,sub,action='')=>'<div class="header"><div><div class="overline">'+label+'</div><h1>'+heading+'</h1><p>'+sub+'</p></div>'+action+'</div>';
const empty=(title,text,action='')=>'<div class="empty"><b>'+title+'</b>'+text+(action?'<div style="margin-top:13px">'+action+'</div>':'')+'</div>';
const pill=s=>'<span class="pill '+(['Confirmée','Terminée','Réglé'].includes(s)?'confirmed':'pending')+'">'+esc(s)+'</span>';
const table=(head,rows)=>'<div class="tablewrap"><table><thead><tr>'+head.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const input=(label,name,val='',type='text',extra='',full=false)=>'<label class="field'+(full?' full':'')+'">'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(val)+'" '+extra+'></label>';
const textarea=(label,name,val='',extra='')=>'<label class="field full">'+label+'<textarea name="'+name+'" '+extra+'>'+esc(val)+'</textarea></label>';
const select=(label,name,options,value,extra='')=>'<label class="field">'+label+'<select name="'+name+'" '+extra+'>'+options.map(([v,l])=>'<option value="'+esc(v)+'"'+(v===value?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>';
const clientsOpts=()=>[['','Choisir un client'],...state.clients.map(c=>[c.id,c.name])];
const eventOpts=()=>[['','Choisir une prestation'],...sorted().map(e=>[e.id,e.title+' · '+fmt(e.date)])];
const rowActions=(...a)=>'<div class="rowactions">'+a.join('')+'</div>';
const stat=(label,value,description)=>'<div class="stat"><div class="label">'+label+'</div><strong>'+value+'</strong><small>'+description+'</small></div>';
const panel=(heading,body,more='')=>'<section class="panel"><div class="panelhead"><h2>'+heading+'</h2>'+more+'</div>'+body+'</section>';
function filter(items,fn){return !search?items:items.filter(x=>norm(fn(x)).includes(norm(search)))}
const toolSearch=placeholder=>'<div class="toolbar" style="margin-bottom:13px"><input type="search" id="search-records" placeholder="'+placeholder+'" aria-label="'+placeholder+'" value="'+esc(search)+'"></div>';
function calendar(){
 const y=month.getFullYear(),m=month.getMonth(),first=(new Date(y,m,1).getDay()+6)%7,days=new Date(y,m+1,0).getDate();
 let cells=['L','M','M','J','V','S','D'].map(d=>'<span class="weekday">'+d+'</span>').join('')+'<span></span>'.repeat(first);
 for(let n=1;n<=days;n++){let key=iso(new Date(y,m,n)),ev=state.events.filter(e=>e.date===key&&e.status!=='Annulée'),cls=ev.some(e=>['Confirmée','Terminée'].includes(e.status))?'datehot':ev.length?'datemaybe':'';cells+='<span class="'+cls+(key===today()?' today':'')+'"'+(ev.length?' title="'+esc(ev.map(e=>e.title).join(', '))+'"':'')+'>'+n+'</span>'}
 return '<div class="panelhead"><h2>'+month.toLocaleDateString('fr-FR',{month:'long',year:'numeric'})+'</h2><div class="calnav">'+control('prev-month','‹','secondary')+control('next-month','›','secondary')+'</div></div><div class="calendar">'+cells+'</div><div class="calnote"><span class="dot"></span> Agenda local · Confirmées / à confirmer</div><button type="button" class="textbtn" data-connected="calendar">Gérer les disponibilités affichées sur le site →</button>';
}
function agenda(){
 const next=sorted().filter(e=>e.date>=today()&&e.status!=='Annulée'&&e.status!=='Terminée').slice(0,5);
 return next.length?next.map(e=>'<div class="event"><div class="datebox">'+esc(e.date.slice(8))+'<small>'+esc(new Date(e.date+'T12:00:00').toLocaleDateString('fr-FR',{month:'short'}).toUpperCase())+'</small></div><div class="evbody"><b>'+esc(e.title)+'</b><small>'+esc(e.place||findClient(e.clientId)?.name||'')+'</small></div>'+pill(e.status)+control('open-event','Ouvrir','secondary',e.id)+'</div>').join(''):empty('Aucune prestation à venir','Ajoute ta première réservation.',control('new-event','+ Nouvelle prestation','primary'));
}
function docPreview(d){
 const vat=d.profile.vat,rate=vat==='franchise'?0:Number(vat),hasTax=vat!==''&&Number.isFinite(rate),base=hasTax?Math.round(d.amount/(1+rate/100)):d.amount,tax=d.amount-base;
 const line=label=>'<p>'+esc(label)+'</p>';
 const seller=[d.profile.legal||d.profile.brand,d.profile.address,d.profile.siret?'SIRET : '+d.profile.siret:'',d.profile.vatNumber?'N° TVA : '+d.profile.vatNumber:'',d.profile.email,d.profile.phone].filter(Boolean).join('\n');
 const buyer=[d.client.name,d.client.address,d.client.email,d.client.phone].filter(Boolean).join('\n');
 const docTitle=d.kind==='devis'?'Devis':d.kind==='contrat'?'Contrat':'Facture';
 return '<article class="document-preview"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px"><div><img src="icon-192.png" alt="DJ ICE" width="70" height="70"><h2>'+esc(d.profile.brand||'DJ ICE')+'</h2></div><div style="text-align:right"><h1>'+docTitle+' · BROUILLON</h1>'+line('Référence interne : '+d.ref)+line('Date : '+fmt(d.date))+'</div></div><p style="color:#85412e;font-weight:650;margin-top:12px">Brouillon — à vérifier et finaliser avant envoi.</p><div class="docgrid"><div><b>Prestataire</b>'+line(seller)+'</div><div><b>Client</b>'+line(buyer)+'</div></div><p><b>Prestation : </b>'+fmt(d.serviceDate)+'</p>'+table(['Description','Quantité','Montant TTC'],[[esc(d.description).replace(/\n/g,'<br>'),'1',euro(d.amount)]])+'<div style="margin:18px 0;text-align:right">'+(hasTax?'<p>Total HT : '+euro(base)+'</p><p>TVA ('+esc(vat==='franchise'?'0':vat)+' %) : '+euro(tax)+'</p>':'<p>Régime TVA à renseigner.</p>')+'<h2>Total TTC : '+euro(d.amount)+'</h2><p>Règlements enregistrés : '+euro(d.paid)+'</p><p><b>Solde : '+euro(d.amount-d.paid)+'</b></p></div>'+(vat==='franchise'?line('TVA non applicable, article 293 B du CGI.'): '')+(d.kind==='devis'?line('Validité proposée : '+(d.profile.validity||'30')+' jours.'):'')+line(d.profile.terms||'Conditions de règlement à renseigner.')+(d.kind==='contrat'?'<p>Conditions particulières, annulation et obligations des parties : à compléter avant signature.</p><div class="docgrid"><p>Signature du prestataire :</p><p>Signature du client :</p></div>':'')+'</article>';
}
function render(){
 nav.querySelectorAll('[data-tab]').forEach(b=>b.dataset.tab===({gear:'settings',prep:'plans'}[active]||active)?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
 document.getElementById('window').classList.toggle('compact',!!state.collapsed);
 const confirmed=signed(),total=confirmed.reduce((s,e)=>s+e.amount,0),received=confirmed.reduce((s,e)=>s+paid(e.id),0);
 let html='';
 if(active==='dashboard')html=title('Espace professionnel','Bonjour Thomas !','Pilote tes prestations et tes clients.',control('new-event','+ Nouvelle prestation','primary'))+'<div class="stats">'+stat('Prestations confirmées',confirmed.length,'Confirmées et terminées')+stat('À confirmer',state.events.filter(e=>e.status==='À confirmer').length,'Demandes en attente')+stat('Restes à encaisser',euro(total-received),'Prestations confirmées')+'</div>'+panel('Demandes de devis reçues','<p>Retrouve les demandes envoyées depuis ton site, leurs statuts et leurs dossiers clients.</p>','<button type="button" class="primary" data-connected="quotes">Voir mes demandes de devis →</button>')+'<div class="subpanel">'+panel('Prochaines prestations',agenda(),tab('events','Voir tout'))+'</div>'+'<div class="actions">'+[['docs','▤','Documents'],['clients','♙','Mes clients'],['plans','☷','Plannings de soirée'],['agenda','▦','Calendrier']].map(([t,i,l])=>'<button class="quick" type="button" data-tab="'+t+'"><span>'+i+'</span>'+l+'</button>').join('')+'</div>';
 if(active==='events'){
 const rows=filter(sorted(),e=>[e.title,e.place,findClient(e.clientId)?.name,e.status].join(' '));
 html=title('Organisation','Prestations','Réservations, dates et suivi.',control('new-event','+ Nouvelle prestation','primary'))+panel('Agenda',toolSearch('Rechercher une prestation')+(rows.length?table(['Événement','Date','Client','Montant','Statut','Actions'],rows.map(e=>['<b>'+esc(e.title)+'</b><small style="display:block;color:#a59da9">'+esc(e.place)+'</small>',fmt(e.date)+(e.start?'<small style="display:block">'+esc(e.start)+'</small>':''),esc(findClient(e.clientId)?.name),euro(e.amount),pill(e.status),control('open-event','Ouvrir la fiche','secondary',e.id)])):empty('Aucune prestation',search?'Aucun résultat pour cette recherche.':'Ajoute tes événements.')))+'<div class="sheetlinks"><button type="button" class="secondary" data-connected="quotes">Demandes de devis du site</button></div>';
 if(findEvent(sheetId))html=eventSheet(findEvent(sheetId));
 }
 if(active==='agenda')html=title('','Calendrier','Tes prestations enregistrées sur cet appareil. Les disponibilités publiques se gèrent séparément.')+panel('Agenda local',calendar())+'<div class="subpanel">'+panel('Prochaines prestations',agenda())+'</div>';
 if(active==='plans'){
 if(!findEvent(selection))selection=sorted()[0]?.id||'';
 html=title('','Plannings de soirée','Prépare les horaires et les animations de chaque événement.')+
 '<div class="sheetlinks"><button type="button" class="secondary" data-connected="planning">Plannings reçus des clients</button>'+tab('prep','Checklist de préparation')+'</div>'+
 (selection?panel('Choisir la prestation','<div class="formgrid">'+select('Prestation','plan-event',eventOpts().filter(x=>x[0]),selection,'id="plan-event"')+'</div>'+planBody(selection)):panel('Planning',empty('Aucune prestation','Crée une prestation pour préparer ta soirée.',control('new-event','+ Nouvelle prestation','primary'))))+
 '<a class="legacy-link" href="https://djice022-hub.github.io/Planning-de-Soir-e/" target="_blank" rel="noopener">Ouvrir les anciens plannings (application d’origine)</a>';
 }
 if(active==='clients'){
 const rows=filter(state.clients,c=>[c.name,c.email,c.phone].join(' '));
 html=title('Répertoire','Mes clients','Retrouve leurs coordonnées et leurs dossiers.',control('new-client','+ Nouveau client','primary'))+panel('Contacts',toolSearch('Rechercher un client')+(rows.length?table(['Nom','Coordonnées','Prestations','Actions'],rows.map(c=>['<b>'+esc(c.name)+'</b>',esc(c.email||'—')+'<small style="display:block">'+esc(c.phone)+'</small>',state.events.filter(e=>e.clientId===c.id).length,rowActions(control('edit-client','Modifier','secondary',c.id),control('delete-client','Supprimer','textbtn danger',c.id))])):empty('Aucun client',search?'Aucun résultat.':'Ajoute ton premier contact.')));
 }
 if(active==='docs'){
 const rows=filter(state.documents,d=>[d.ref,d.client.name,d.kind].join(' ')).slice().reverse();
 html=title('Documents','Devis, factures et contrats','Prépare et exporte tes documents en PDF.',control('new-doc','+ Nouveau document','primary'))+panel('Brouillons',toolSearch('Rechercher un document')+(rows.length?table(['Référence','Type','Client','Total TTC','Actions'],rows.map(d=>[esc(d.ref)+'<small style="display:block">'+fmt(d.date)+'</small>',d.kind==='devis'?'Devis':d.kind==='contrat'?'Contrat':'Facture',esc(d.client.name),euro(d.amount),rowActions(control('preview-doc','Ouvrir','secondary',d.id),control('copy-invoice','Préparer facture','secondary',d.id),control('delete-doc','Supprimer','textbtn danger',d.id))])):empty('Aucun document','Crée un devis à partir d’une prestation.')))+'<div class="note">Les documents sont des brouillons imprimables. Renseigne ton identité et ton régime de TVA dans les réglages, puis vérifie les mentions avant utilisation. Le Manager ne délivre pas de facture officielle numérotée ou de facture électronique.</div>';
 if(openDoc){const d=state.documents.find(d=>d.id===openDoc);if(d)html+='<section class="panel subpanel"><div class="panelhead"><h2>Aperçu du document</h2>'+rowActions(control('print-doc','Imprimer / Enregistrer en PDF','primary',d.id),control('open-event','Retour à la prestation','secondary',d.eventId),control('close-doc','Fermer'))+'</div>'+docPreview(d)+'</section>'}
 }
 if(active==='payments'){
 html=title('Règlements','Paiements','Acomptes reçus et soldes à régler.',control('new-payment','+ Nouveau règlement','primary'))+'<div class="stats">'+stat('Montants confirmés',euro(total),'Total prévu')+stat('Encaissé',euro(received),'Règlements des prestations confirmées')+stat('Solde restant',euro(total-received),'À encaisser')+'</div>'+panel('Soldes par prestation',confirmed.length?table(['Événement','Total TTC','Réglé','Solde','Action'],confirmed.map(e=>[esc(e.title),euro(e.amount),euro(paid(e.id)),euro(balance(e.id)),control('new-payment','Ajouter','secondary',e.id)])):empty('Aucune prestation confirmée','Les soldes apparaissent ici.'))+'<section class="panel subpanel"><div class="panelhead"><h2>Historique des règlements</h2></div>'+(state.payments.length?table(['Date','Prestation','Moyen','Montant','Action'],state.payments.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(p=>[fmt(p.date),esc(findEvent(p.eventId)?.title),esc(p.method),euro(p.amount),control('delete-payment','Supprimer','textbtn danger',p.id)])):empty('Aucun règlement','Enregistre tes acomptes et paiements.'))+'</section>';
 }
 if(active==='payments'){
 const expenses=state.expenses||[],spent=expenses.reduce((sum,x)=>sum+x.amount,0),allReceived=state.payments.reduce((sum,x)=>sum+x.amount,0);
 html+='<div class="subpanel">'+panel('Dépenses', '<p>Encaissé (tous règlements) : '+euro(allReceived)+' · Dépenses : '+euro(spent)+' · Solde de trésorerie saisi : '+euro(allReceived-spent)+'</p>'+(expenses.length?table(['Date','Libellé','Montant','Action'],expenses.map(x=>[fmt(x.date),esc(x.label),euro(x.amount),control('delete-expense','Supprimer','textbtn danger',x.id)])):empty('Aucune dépense','Ajoute tes frais de matériel, transport, etc.')),control('new-expense','+ Dépense','primary'))+'</div>';
 }
 if(active==='gear')html=title('Logistique','Mon matériel','Prépare et vérifie ton équipement.',control('add-gear','+ Ajouter du matériel','primary'))+panel(state.gear.filter(g=>g.checked).length+' / '+state.gear.length+' vérifiés',state.gear.map(g=>'<div class="listitem"><label style="display:flex;align-items:center;gap:11px"><input class="checks" type="checkbox" data-gear="'+esc(g.id)+'" '+(g.checked?'checked':'')+'><span class="'+(g.checked?'checked-name':'')+'">'+esc(g.name)+'</span></label>'+control('delete-gear','Supprimer','textbtn danger',g.id)+'</div>').join('')||empty('Aucun matériel','Ajoute un équipement.'),control('reset-gear','Tout décocher','secondary'));
 if(active==='prep'){
 if(!findEvent(selection))selection=sorted()[0]?.id||'';
 const checklist=state.prep[selection]||initialPrep.map(()=>false);
 html=title('Organisation','Préparer une soirée','Ta checklist avant chaque prestation.')+(selection?'<section class="panel"><div class="formgrid" style="margin-top:0">'+select('Prestation','prep-event',eventOpts().filter(x=>x[0]),selection,'id="prep-event"')+'</div><div class="panelhead"><h2>'+checklist.filter(Boolean).length+' / '+initialPrep.length+' étapes réalisées</h2></div>'+initialPrep.map((name,i)=>'<label class="listitem"><span class="'+(checklist[i]?'checked-name':'')+'">'+esc(name)+'</span><input class="checks" type="checkbox" data-prep="'+i+'" '+(checklist[i]?'checked':'')+'></label>').join('')+'</section>':panel('Checklist',empty('Aucune prestation','Crée une prestation pour préparer ta soirée.',control('new-event','+ Nouvelle prestation','primary'))));
 }
 if(active==='settings'){
 const p=state.profile;
 html=title('Configuration','Paramètres','Identité professionnelle et sauvegardes.')+'<div class="sheetlinks">'+tab('gear','Mon matériel')+tab('prep','Checklist de préparation')+'</div>'+panel('Mon entreprise','<form data-form="profile"><div class="formgrid">'+input('Nom commercial','brand',p.brand,'text','required maxlength="100"')+input('Nom légal / raison sociale','legal',p.legal,'text','maxlength="200"')+input('SIRET','siret',p.siret,'text','inputmode="numeric" maxlength="14" pattern="[0-9]{14}"')+input('E-mail','email',p.email,'email','maxlength="100"')+input('Téléphone','phone',p.phone,'tel','maxlength="40"')+textarea('Adresse professionnelle','address',p.address,'maxlength="500"')+select('Régime de TVA à confirmer','vat',[['','À renseigner'],['franchise','Franchise en base (si applicable)'],['0','0 %'],['5.5','5,5 %'],['10','10 %'],['20','20 %']],p.vat)+input('N° TVA intracommunautaire (si applicable)','vatNumber',p.vatNumber,'text','maxlength="40"')+input('Validité du devis (jours)','validity',p.validity,'number','min="1" max="365"')+textarea('Conditions de règlement / mentions complémentaires','terms',p.terms,'maxlength="1000"')+'</div><button class="primary" type="submit">Enregistrer mon entreprise</button></form>')+'<section class="panel subpanel"><div class="panelhead"><h2>Sauvegarde locale</h2></div><p>Les données restent dans ce navigateur sur cet appareil, sans synchronisation ni protection par compte. Une suppression des données du navigateur peut les effacer. Sauvegarde-les régulièrement et conserve le fichier dans un endroit privé.</p><div class="form-actions">'+control('export','Exporter la sauvegarde','primary')+'<label class="secondary" style="cursor:pointer">Importer une sauvegarde<input type="file" id="import-file" accept=".json,application/json" style="width:0;min-height:0;padding:0;border:0;opacity:0" aria-label="Importer une sauvegarde"></label></div></section>';
 }
 view.innerHTML=html;
}
function planBody(id){
 const a=(state.plans?.[id]||[]).slice().sort((x,y)=>x.time.localeCompare(y.time));
 return '<h2>Déroulement de la soirée</h2><p>'+a.filter(x=>x.done).length+' / '+a.length+' étapes terminées</p>'+
 (a.length?a.map(x=>'<div class="planrow"><time>'+esc(x.time)+'</time><label><input type="checkbox" class="checks" data-plan-check="'+esc(x.id)+'" data-event="'+esc(id)+'" '+(x.done?'checked':'')+'><span class="'+(x.done?'checked-name':'')+'">'+esc(x.text)+'</span></label>'+control('edit-step','Modifier','secondary',x.id)+control('delete-step','Supprimer','textbtn danger',x.id)+'</div>').join(''):empty('Aucune étape','Ajoute les horaires de ta soirée.'))+
 '<div class="sheetlinks">'+control('new-step','+ Ajouter une étape','primary',id)+control('print-plan','Imprimer / PDF','secondary',id)+(a.length?'':' '+control('plan-template','Exemple de soirée','secondary',id))+'</div>';
}
function eventSheet(e){
 const c=findClient(e.clientId),docs=state.documents.filter(d=>d.eventId===e.id),payments=state.payments.filter(p=>p.eventId===e.id);
 selection=e.id;
 return title('Fiche prestation',esc(e.title),fmt(e.date)+' · '+esc(e.place||'Lieu à préciser'),control('back-events','Retour aux prestations'))+
 '<div class="stats">'+stat('Tarif total',euro(e.amount),esc(e.status))+stat('Acomptes / règlements',euro(paid(e.id)),'Reçus')+stat('Reste à payer',euro(balance(e.id)),'Solde')+'</div>'+
 panel('Informations', '<p><b>'+esc(c?.name)+'</b> · '+esc(c?.phone||'')+' · '+esc(c?.email||'')+'</p><p>'+esc(e.start||'')+' '+esc(e.end||'')+'</p><p>'+esc(e.notes)+'</p><div class="sheetlinks">'+control('edit-event','Modifier la prestation','secondary',e.id)+control('edit-client','Modifier le client','secondary',e.clientId)+control('delete-event','Supprimer','textbtn danger',e.id)+'</div>')+
 '<div class="subpanel">'+panel('Documents',docs.map(d=>'<div class="listitem"><span>'+esc(d.kind)+' · '+esc(d.ref)+'</span>'+control('sheet-doc','Ouvrir','secondary',d.id)+'</div>').join('')||'<p>Aucun document.</p>',control('new-doc','+ Devis / facture / contrat','primary',e.id))+'</div>'+
 '<div class="subpanel">'+panel('Paiements',payments.map(p=>'<div class="listitem"><span>'+fmt(p.date)+' · '+esc(p.method)+'</span><b>'+euro(p.amount)+'</b></div>').join('')||'<p>Aucun règlement enregistré.</p>',control('new-payment','+ Acompte / règlement','primary',e.id))+'</div>'+
 '<div class="subpanel">'+panel('Planning de soirée',planBody(e.id))+'</div>';
}
function showForm(mode,id=''){
 editMode={mode,id};let heading='',fields='';
 if(mode==='client'){const c=state.clients.find(c=>c.id===id)||{name:'',phone:'',email:'',address:'',notes:''};heading=id?'Modifier le client':'Nouveau client';fields=input('Nom / entreprise','name',c.name,'text','required maxlength="200"')+input('Téléphone','phone',c.phone,'tel','maxlength="40"')+input('E-mail','email',c.email,'email','maxlength="100"')+textarea('Adresse','address',c.address,'maxlength="1000"')+textarea('Notes','notes',c.notes,'maxlength="1000"')}
 if(mode==='event'){const e=findEvent(id)||{title:'',clientId:'',date:today(),place:'',amount:0,status:'À confirmer',start:'',end:'',notes:''};heading=id?'Modifier la prestation':'Nouvelle prestation';fields=input('Nom de l’événement','title',e.title,'text','required maxlength="200"')+select('Client existant (ou nouveau ci-dessous)','clientId',[...clientsOpts().map((x,i)=>i===0?['','Créer un nouveau client']:x)],e.clientId)+input('Nom du nouveau client','newClient','','text','maxlength="200"')+input('Téléphone du nouveau client','newPhone','','tel','maxlength="40"')+input('E-mail du nouveau client','newEmail','','email','maxlength="100"')+input('Date','date',e.date,'date','required')+input('Lieu','place',e.place,'text','maxlength="300"')+input('Heure de début','start',e.start,'time')+input('Heure de fin','end',e.end,'time')+input('Montant TTC (€)','amount',e.amount/100,'number','required min="0" max="10000000" step="0.01"')+select('Statut','status',statuses.map(s=>[s,s]),e.status)+textarea('Notes / animations prévues','notes',e.notes,'maxlength="1000"')}
 if(mode==='payment'){heading='Nouveau règlement';fields=select('Prestation','eventId',eventOpts(),id,'required')+input('Date du règlement','date',today(),'date','required')+input('Montant (€)','amount','','number','required min="0.01" max="10000000" step="0.01"')+select('Moyen de paiement','method',methods.map(m=>[m,m]),'Virement')+textarea('Notes','notes','','maxlength="1000"')}
 if(mode==='doc'){heading='Nouveau brouillon';fields=select('Prestation','eventId',eventOpts(),id,'required')+select('Type de document','kind',[['devis','Devis'],['facture','Facture'],['contrat','Contrat']], 'devis')+textarea('Description de la prestation (facultatif)','description','','maxlength="1000"')}
 if(mode==='step'){const a=state.plans?.[selection]||[],x=a.find(x=>x.id===id);heading=x?'Modifier l’étape':'Ajouter une étape';fields=input('Heure','time',x?.time||'19:00','time','required')+input('Animation / action','text',x?.text||'','text','required maxlength="200"')}
 if(mode==='expense'){heading='Nouvelle dépense';fields=input('Libellé','label','','text','required maxlength="200"')+input('Date','date',today(),'date','required')+input('Montant (€)','amount','','number','required min="0.01" max="10000000" step="0.01"')}
 if(mode==='gear'){heading='Ajouter un équipement';fields=input('Nom de l’équipement','name','','text','required maxlength="200"',true)}
 editor.innerHTML='<div class="panelhead"><h2>'+heading+'</h2>'+control('close-editor','Annuler','textbtn')+'</div><form data-form="'+mode+'"><div class="formgrid">'+fields+'</div><div class="form-actions"><button class="primary" type="submit">Enregistrer</button></div></form>';
 editor.hidden=false;editor.classList.add('open');editor.querySelector('input,select,textarea')?.focus();editor.scrollIntoView({block:'nearest'});
}
function closeEditor(){editMode=null;editor.hidden=true;editor.classList.remove('open');editor.innerHTML=''}
function go(t){active=t;sheetId='';search='';openDoc=null;closeEditor();render()}
function needEvent(mode,id=''){if(!state.events.length){go('events');msg('Ajoute d’abord une prestation.');return}showForm(mode,id)}
function createDoc(next,event,kind,description){
 const client=findClient(event.clientId),d={id:uid(),ref:(kind==='devis'?'DEV':kind==='contrat'?'CTR':'FAC')+'-BROUILLON-'+Date.now().toString(36).toUpperCase(),kind,eventId:event.id,date:today(),serviceDate:event.date,amount:event.amount,paid:paid(event.id),description:description.trim()||[event.title,event.place,event.notes].filter(Boolean).join('\n'),profile:JSON.parse(JSON.stringify(state.profile)),client:JSON.parse(JSON.stringify(client))};
 next.documents.push(d);return d;
}
function exportData(){
 const content=storageBlocked&&raw?raw:JSON.stringify(state,null,2);const blob=new Blob([content],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='DJ_ICE_Manager_'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);msg('Sauvegarde téléchargée. Conserve-la dans un dossier privé.');
}
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.connected){openConnected(b.dataset.connected);return}
 if(b.dataset.tab){go(b.dataset.tab);return}
 const action=b.dataset.action,id=b.dataset.id||'';if(!action)return;let next=clone();
 if(action==='new-client'||action==='edit-client'){showForm('client',id);return}
 if(action==='new-event'||action==='edit-event'){showForm('event',id);return}
 if(action==='open-event'){go('events');sheetId=id;render();return}
 if(action==='back-events'){go('events');return}
 if(action==='sheet-doc'){go('docs');openDoc=id;render();return}
 if(action==='new-expense'){showForm('expense');return}
 if(action==='plan-template'){if((next.plans?.[id]||[]).length||!findEvent(id))return;next.plans??={};next.plans[id]=[['18:00','Installation du matériel'],['19:00','Accueil des invités'],['20:00','Repas et musique d’ambiance'],['22:00','Animations'],['23:00','Ouverture de la piste']].map(([time,text])=>({id:uid(),time,text,done:false}));if(commit(next,'Exemple ajouté.'))render();return}
 if(action==='new-step'){selection=id;showForm('step');return}
 if(action==='edit-step'){showForm('step',id);return}
 if(action==='delete-step'){if(!confirm('Supprimer cette étape ?'))return;next.plans[selection]=(next.plans[selection]||[]).filter(x=>x.id!==id);if(commit(next,'Étape supprimée.'))render();return}
 if(action==='print-plan'){const ev=findEvent(id);if(!ev)return;const a=(state.plans?.[id]||[]).slice().sort((x,y)=>x.time.localeCompare(y.time));printArea.innerHTML='<article class="document-preview"><h1>Planning · '+esc(ev.title)+'</h1><p>'+fmt(ev.date)+' · '+esc(ev.place)+'</p>'+table(['Heure','Étape','Fait'],a.map(x=>[esc(x.time),esc(x.text),x.done?'Oui':'Non']))+'</article>';printArea.hidden=false;window.print();printArea.hidden=true;return}
 if(action==='new-payment'){needEvent('payment',id);return}
 if(action==='new-doc'){needEvent('doc',id);return}
 if(action==='add-gear'){showForm('gear');return}
 if(action==='close-editor'){closeEditor();return}
 if(action==='prev-month'||action==='next-month'){month=new Date(month.getFullYear(),month.getMonth()+(action==='next-month'?1:-1),1);render();return}
 if(action==='collapse'){next.collapsed=!state.collapsed;if(commit(next))render();return}
 if(action==='export'){exportData();return}
 if(action==='preview-doc'){openDoc=id;render();return}
 if(action==='close-doc'){openDoc=null;render();return}
 if(action==='print-doc'){const d=state.documents.find(x=>x.id===id);if(!d)return;printArea.innerHTML=docPreview(d);printArea.hidden=false;window.print();printArea.hidden=true;return}
 if(action==='copy-invoice'){const d=state.documents.find(x=>x.id===id),event=findEvent(d?.eventId);if(!d||!event)return;const newDoc=createDoc(next,event,'facture',d.description);if(commit(next,'Brouillon de facture créé.')){openDoc=newDoc.id;render()}return}
 if(action==='reset-gear'){next.gear.forEach(g=>g.checked=false);if(commit(next,'Checklist réinitialisée.'))render();return}
 if(action==='delete-client'){if(state.events.some(x=>x.clientId===id)){msg('Ce client possède des prestations : conserve sa fiche ou supprime ses prestations d’abord.',true);return}if(!confirm('Supprimer ce client ?'))return;next.clients=next.clients.filter(x=>x.id!==id)}
 else if(action==='delete-event'){if(state.payments.some(x=>x.eventId===id)||state.documents.some(x=>x.eventId===id)){msg('Cette prestation a des règlements ou documents associés. Tu peux la marquer Annulée pour conserver son historique.',true);return}if(!confirm('Supprimer cette prestation ?'))return;next.events=next.events.filter(x=>x.id!==id);delete next.prep[id];if(next.plans)delete next.plans[id];sheetId=''}
 else if(action==='delete-expense'){if(!confirm('Supprimer cette dépense ?'))return;next.expenses=(next.expenses||[]).filter(x=>x.id!==id)}
 else if(action==='delete-payment'){if(!confirm('Supprimer ce règlement de l’historique ?'))return;next.payments=next.payments.filter(x=>x.id!==id)}
 else if(action==='delete-doc'){if(!confirm('Supprimer ce brouillon ?'))return;next.documents=next.documents.filter(x=>x.id!==id);if(openDoc===id)openDoc=null}
 else if(action==='delete-gear'){if(!confirm('Retirer cet équipement de la liste ?'))return;next.gear=next.gear.filter(x=>x.id!==id)}
 else return;
 if(commit(next,'Élément supprimé.'))render();
});
root.addEventListener('submit',e=>{
 const f=e.target;if(!f.matches('form[data-form]'))return;e.preventDefault();const mode=f.dataset.form,values=Object.fromEntries(new FormData(f).entries()),next=clone(),id=(['client','event','step'].includes(mode)&&editMode?.id)||uid(),v=k=>String(values[k]??'').trim();
 if(mode==='client'){const c={id,name:v('name'),phone:v('phone'),email:v('email'),address:v('address'),notes:v('notes')};if(!c.name){msg('Indique le nom du client.',true);return}next.clients=next.clients.filter(x=>x.id!==id);next.clients.push(c)}
 else if(mode==='event'){const amount=cents(values.amount);let clientId=v('clientId');if(!clientId){if(!v('newClient')){msg('Choisis un client ou indique son nom.',true);return}clientId=uid();next.clients.push({id:clientId,name:v('newClient'),phone:v('newPhone'),email:v('newEmail'),address:'',notes:''})}const event={id,title:v('title'),clientId,date:v('date'),place:v('place'),amount,status:v('status'),start:v('start'),end:v('end'),notes:v('notes')};if(amount<paid(id)){msg('Le montant ne peut pas être inférieur aux règlements déjà reçus.',true);return}next.events=next.events.filter(x=>x.id!==id);next.events.push(event)}
 else if(mode==='step'){if(!findEvent(selection))return;next.plans??={};const a=next.plans[selection]||[],old=a.find(x=>x.id===id);next.plans[selection]=[...a.filter(x=>x.id!==id),{id,time:v('time'),text:v('text'),done:old?.done||false}]}
 else if(mode==='expense'){next.expenses??=[];next.expenses.push({id,date:v('date'),label:v('label'),amount:cents(values.amount)})}
 else if(mode==='payment'){const amount=cents(values.amount),event=findEvent(v('eventId'));if(!event||amount>balance(event.id)||amount<=0){msg('Le règlement doit être positif et inférieur ou égal au solde restant.',true);return}next.payments.push({id,eventId:event.id,date:v('date'),amount,method:v('method'),notes:v('notes')})}
 else if(mode==='doc'){const event=findEvent(v('eventId'));if(!event){msg('Choisis une prestation.',true);return}const d=createDoc(next,event,v('kind'),v('description'));if(commit(next,'Brouillon créé.')){go('docs');openDoc=d.id;render()}return}
 else if(mode==='gear'){next.gear.push({id,name:v('name'),checked:false})}
 else if(mode==='profile'){next.profile={brand:v('brand'),legal:v('legal'),address:v('address'),siret:v('siret'),email:v('email'),phone:v('phone'),vat:v('vat'),vatNumber:v('vatNumber'),terms:v('terms'),validity:v('validity')}}
 else return;
 if(commit(next,'Enregistré sur cet appareil.')){if(mode==='event'){go('events');sheetId=id;render()}else if(sheetId&&['client','payment','step'].includes(mode)){closeEditor();render()}else if(mode==='client')go('clients');else if(mode==='payment')go('payments');else{closeEditor();render()}}
});
root.addEventListener('input',e=>{if(e.target.id==='search-records'){const caret=e.target.selectionStart;search=e.target.value;render();const i=document.getElementById('search-records');i.focus();i.setSelectionRange(caret,caret)}});
root.addEventListener('change',async e=>{
 const target=e.target,next=clone();
 if(target.dataset.planCheck){const x=next.plans?.[target.dataset.event]?.find(x=>x.id===target.dataset.planCheck);if(x){x.done=target.checked;commit(next);render()}return}
 if(target.id==='plan-event'){selection=target.value;render();return}
 if(target.dataset.gear){const g=next.gear.find(g=>g.id===target.dataset.gear);if(g){g.checked=target.checked;commit(next);render()}return}
 if(target.dataset.prep!==undefined){if(!findEvent(selection))return;const a=next.prep[selection]||initialPrep.map(()=>false);a[Number(target.dataset.prep)]=target.checked;next.prep[selection]=a;commit(next);render();return}
 if(target.id==='prep-event'){selection=target.value;render();return}
 if(target.id==='import-file'){
 const file=target.files?.[0];target.value='';if(!file)return;
 try{if(file.size>20*1024*1024)throw Error('Fichier trop volumineux');const data=JSON.parse(await file.text());if(!validate(data))throw Error('Format de sauvegarde invalide');if(!confirm('Remplacer toutes les données du Manager par cette sauvegarde ? Exporte d’abord ta version actuelle si nécessaire.'))return;if(storageBlocked){msg('Le stockage actuel est bloqué. Exporte les données existantes avant de demander une restauration.',true);return}data.plans??={};data.expenses??=[];if(commit(data,'Sauvegarde restaurée.'))go('dashboard')}catch(e){msg('Import refusé : '+e.message,true)}
 }
});
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue!==raw){msg('Les données ont changé dans une autre fenêtre. Recharge le Manager.',true)}});
render();
})();


