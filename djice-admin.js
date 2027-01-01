'use strict';
const $=id=>document.getElementById(id);
let app,auth,db,authorized=false,connectionReady=false,calendar=null,oldDates=null;
let listeners=[],sessionGeneration=0,photosReady=false,reviewsReady=false,photoCount=0,reviewCount=0;
let homePhotosReady=false,homePhotos=[];
let videosReady=false,videoCount=0,settingsReady=false,settingsDirty=false,settingsSaved={...DJICE_SITE.defaults},settingsSaving=false;
let planningLayoutCleanup=()=>{},pendingQuotePlanning=null;
const managerPanels=Object.freeze({dashboard:'manager-home-panel',calendar:'calendar-panel',planning:'planning-panel',quotes:'quotes-panel',clients:'manager-clients-panel',docs:'manager-docs-panel',payments:'manager-finances-panel',settings:'manager-settings-panel',legacyplanning:'manager-legacy-planning-panel'});
const managerLocal=new Set(['local','events','gear','prep','agenda','plans']);
const managerNames={dashboard:'Bonjour Thomas !',calendar:'Calendrier',planning:'Plannings reçus',quotes:'Demandes de devis',clients:'Dossiers clients',docs:'Documents',payments:'Finances',settings:'Paramètres',legacyplanning:'Préparer un planning'};
const connectedDescriptions={dashboard:'Retrouve tes véritables demandes, plannings et réservations dans un seul espace.',calendar:'Les réservations acceptées et les disponibilités de ton site.',planning:'Retrouve les plannings transmis par tes clients.',quotes:'Gère les demandes reçues directement depuis ton site.',clients:'Les dossiers reçus, les plannings associés et les paiements.',docs:'Documents PDF enregistrés dans les dossiers privés.',payments:'Acomptes, encaissements et soldes des devis acceptés.',settings:'Sauvegardes et accès à tes anciennes données locales.',legacyplanning:'Préparation du planning sélectionné depuis un devis.'};
let connectedSection='',currentPanel='settings-panel',lastSitePanel='settings-panel';
const panelSection=id=>Object.keys(managerPanels).find(key=>managerPanels[key]===id)||'';
function updateWorkspaceChrome(id){
  const section=panelSection(id);
  connectedSection=section;
  document.documentElement.classList.toggle('manager-connected',!!section);
  $('manager-connection-header').hidden=!section;$('manager-connection-nav').hidden=!section;
  const intro=document.querySelector('main .intro');
  if(intro){
    intro.querySelector('.eyebrow').textContent=section?'DJ ICE MANAGER · SYNCHRONISÉ':'ESPACE PRIVÉ';
    intro.querySelector('h1').textContent=section?managerNames[section]:'Administration DJ ICE';
    intro.querySelector('p:last-child').textContent=section?connectedDescriptions[section]:'Modifiez votre site, vos formules et vos publications.';
  }
  document.querySelectorAll('[data-manager-route]').forEach(b=>b.dataset.managerRoute===section?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
}
function requestManager(route){
  if(!Object.hasOwn(managerPanels,route)&&!managerLocal.has(route))return;
  try{if(window.parent!==window&&window.parent.location.origin===location.origin){window.parent.postMessage({type:'DJICE_MANAGER_SECTION',section:route},location.origin);return;}}catch{}
  location.href='launcher/?v=launcher40#manager'+(Object.hasOwn(managerPanels,route)?'-'+route:'-'+route);
}
function setAdminWorkspace(mode,section){
  const next=mode==='manager'&&Object.hasOwn(managerPanels,section)?managerPanels[section]:lastSitePanel;
  selectPanel(next,false);
}
window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==window.parent||e.data?.type!=='DJICE_ADMIN_WORKSPACE')return;
  if(e.data.mode==='site'||e.data.mode==='manager')setAdminWorkspace(e.data.mode,e.data.section);
});
document.querySelectorAll('[data-manager-route]').forEach(b=>b.addEventListener('click',()=>requestManager(b.dataset.managerRoute)));
const quoteCounter=$('quote-tab-count');
if(quoteCounter&&typeof MutationObserver!=='undefined')new MutationObserver(()=>{$('manager-quote-count').textContent=quoteCounter.textContent.trim().replace(/^·\s*/,'');}).observe(quoteCounter,{childList:true,characterData:true,subtree:true});
// Supports a direct bookmarked connected administration view without bypassing login.
const initialManagerRoute=new URLSearchParams(location.search).get('manager');
if(Object.hasOwn(managerPanels,initialManagerRoute))setAdminWorkspace('manager',initialManagerRoute);

function mountPlanning(){
  if(!authorized||!auth?.currentUser||$('dashboard').hidden)return;
  const host=$('planning-host');if(host.querySelector('iframe'))return;
  const frame=document.createElement('iframe');frame.className='planning-frame';frame.title='Espace DJ — gestion des plannings';
  frame.addEventListener('load',()=>{
    planningLayoutCleanup();planningLayoutCleanup=()=>{};
    if(!frame.isConnected)return;
    try{
      const doc=frame.contentDocument,shell=doc?.querySelector('main.shell');
      if(!shell||!doc.body.classList.contains('embedded-dj'))return;
      // Let the administration page scroll naturally instead of the iframe.
      const fit=()=>{
        if(!frame.isConnected||!frame.getClientRects().length)return;
        const height=Math.ceil(shell.getBoundingClientRect().height)+2;
        if(height>2&&frame.style.height!==height+'px')frame.style.height=height+'px';
      };
      const observer=new ResizeObserver(fit);observer.observe(shell);
      const dialogs=Array.from(doc.querySelectorAll('dialog'));
      const modalObserver=new MutationObserver(records=>{
        for(const record of records){
          const dialog=record.target;
          if(dialog.open){
            dialog.style.maxHeight=Math.floor(window.innerHeight*.88)+'px';
            requestAnimationFrame(()=>{if(dialog.open&&frame.isConnected)dialog.scrollIntoView({block:'center',inline:'nearest'});});
          }
        }
      });
      dialogs.forEach(dialog=>modalObserver.observe(dialog,{attributes:true,attributeFilter:['open']}));
      planningLayoutCleanup=()=>{observer.disconnect();modalObserver.disconnect();};
      fit();
    }catch{/* Preserve the normal scrollable frame if embedding cannot be measured. */}
    flushPendingQuote();
  });
  frame.src='../Planning-de-Soir-e/?mode=dj&embed=1&v=single-login1';host.append(frame);
}
function planningBridge(){
  try{return $('planning-host').querySelector('iframe')?.contentWindow?.DJICE_PLANNING_BRIDGE||null;}catch{return null;}
}
function flushPendingQuote(){
  if(!authorized||!pendingQuotePlanning)return;
  const bridge=planningBridge();
  if(bridge?.queueQuote?.(pendingQuotePlanning)){pendingQuotePlanning=null;}
}
function openPlanningFromQuote(payload){
  requireAdmin();pendingQuotePlanning=payload;$('planning-advanced').open=true;selectPanel('manager-legacy-planning-panel');flushPendingQuote();
  status('Espace DJ ouvert. Les dossiers utilisent votre connexion administrateur.');
  $('planning-advanced').scrollIntoView({block:'start',behavior:'smooth'});
}
let autoBackupHandle=null,autoBackupTimer=null,autoBackupAt=0,autoBackupBusy=false;
async function collectAdministrationBackup(){
  requireAdmin();const generation=sessionGeneration,bridge=planningBridge();
  const planning=bridge?.ready?.()?await bridge.backup():null;
  const paths=['siteSettings','photos','reviews','videos','offers','heroImages','calendar','bookedDates','quoteRequests','quoteMeta','quoteBookings','quoteDossiers','quoteFiles','crm','planningInbox','planningWorkspace','planningOperations'];
  const entries=await Promise.all(paths.map(async path=>[path,(await db.ref(path).once('value')).val()]));
  if(generation!==sessionGeneration)throw Error('Session interrompue');
  requireAdmin();
  const payload={format:'djice-administration-backup-v1',createdAt:new Date().toISOString(),includesPlanning:!!planning,site:Object.fromEntries(entries),planning};
  return {blob:new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),includesPlanning:!!planning,generation};
}
async function backupAdministration(){
  try{
    requireAdmin();const bridge=planningBridge();
    const message=bridge?.ready?.()?'Télécharger une sauvegarde privée de l’administration, des documents PDF et des plannings ?':'L’Espace DJ n’est pas encore synchronisé. Télécharger la sauvegarde du site, des devis, documents PDF, paiements et réservations avec les copies synchronisées disponibles des plannings ?';
    if(!confirm(message+' Le fichier contient les informations clients en clair. Conservez-le en sécurité.'))return;
    const {blob,includesPlanning}=await collectAdministrationBackup(),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='DJ_ICE_sauvegarde_'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    status(includesPlanning?'Sauvegarde du site, documents et plannings téléchargée.':'Sauvegarde du site, documents et copies synchronisées des plannings téléchargée.');
  }catch(e){showError(e);}
}
function autoInfo(message){if($('quote-auto-info'))$('quote-auto-info').textContent=message;if($('manager-v3-auto-info'))$('manager-v3-auto-info').textContent=message;if($('manager-v3-auto'))$('manager-v3-auto').textContent=autoBackupHandle?'Désactiver la sauvegarde automatique':'Activer la sauvegarde automatique';}
function stopAutoBackup(){
  clearInterval(autoBackupTimer);autoBackupTimer=null;autoBackupHandle=null;autoBackupAt=0;
  if($('quote-auto-backup'))$('quote-auto-backup').textContent='Activer la sauvegarde automatique';
  autoInfo('Sauvegarde automatique désactivée. Les notifications, rappels et sauvegardes automatiques nécessitent une administration ouverte.');
}
async function runAutoBackup(){
  if(!autoBackupHandle||autoBackupBusy||!authorized||!connectionReady)return;
  autoBackupBusy=true;const handle=autoBackupHandle,generation=sessionGeneration;let writer=null;
  try{
    autoInfo('Sauvegarde automatique en cours…');
    const data=await collectAdministrationBackup();
    if(handle!==autoBackupHandle||generation!==sessionGeneration)return;
    writer=await handle.createWritable();
    if(handle!==autoBackupHandle||generation!==sessionGeneration){await writer.abort();return;}
    await writer.write(data.blob);
    if(handle!==autoBackupHandle||generation!==sessionGeneration){await writer.abort();return;}
    await writer.close();writer=null;autoBackupAt=Date.now();
    autoInfo('Dernière sauvegarde automatique : '+new Date(autoBackupAt).toLocaleString('fr-FR')+(data.includesPlanning?' · Plannings inclus.':' · Copies synchronisées des plannings incluses (éditeur non ouvert).')+' Répétition toutes les 24 h tant que cette session reste ouverte.');
  }catch(e){if(writer)await writer.abort().catch(()=>{});if(handle===autoBackupHandle)autoInfo('Sauvegarde automatique non confirmée. La sauvegarde précédente est conservée ; vérifiez la connexion et les autorisations du fichier.');}
  finally{autoBackupBusy=false;}
}
async function toggleAutoBackup(){
  if(autoBackupHandle){stopAutoBackup();status('Sauvegarde automatique désactivée. Le fichier existant est conservé.');return;}
  if(typeof window.showSaveFilePicker!=='function'){status('Sauvegarde automatique locale non prise en charge par ce navigateur. Utilisez la sauvegarde manuelle.');return;}
  try{
    requireAdmin();
    if(!confirm('Choisissez un fichier local qui sera remplacé par la sauvegarde la plus récente, maintenant puis toutes les 24 heures pendant cette session. Il contiendra les données clients, paiements et documents PDF en clair. Les plannings sont inclus lorsque l’Espace DJ est synchronisé. Choisissez un emplacement privé.'))return;
    const generation=sessionGeneration;
    const handle=await window.showSaveFilePicker({suggestedName:'DJ_ICE_sauvegarde_auto.json',types:[{description:'Sauvegarde DJ ICE',accept:{'application/json':['.json']}}]});
    if(generation!==sessionGeneration)return;requireAdmin();
    autoBackupHandle=handle;autoBackupAt=0;$('quote-auto-backup').textContent='Désactiver la sauvegarde automatique';
    await runAutoBackup();
    if(handle===autoBackupHandle)autoBackupTimer=setInterval(()=>{if(Date.now()-autoBackupAt>=86400000)runAutoBackup();},300000);
  }catch(e){if(e?.name!=='AbortError')showError(e);}
}
function selectPanel(id,notify=true){
  if(!document.getElementById(id)?.classList.contains('view-panel'))return;
  currentPanel=id;
  if(!panelSection(id))lastSitePanel=id;
  updateWorkspaceChrome(id);
  document.querySelectorAll('.view-panel').forEach(p=>p.hidden=p.id!==id);
  document.querySelectorAll('.tab').forEach(b=>{const active=b.dataset.panel===id;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));});
  if(id==='manager-legacy-planning-panel'&&authorized&&$('planning-advanced').open)mountPlanning();
  if(notify&&connectedSection&&window.parent!==window)window.parent.postMessage({type:'DJICE_ADMIN_PANEL_CHANGED',section:connectedSection},location.origin);
}
function hydrateSettings(data){for(const input of document.querySelectorAll('[data-setting]')){const v=data[input.dataset.setting];if(input.type==='checkbox')input.checked=v;else input.value=v;}renderOrder();settingsDirty=false;}
function orderChanged(order,announce,focusKey,direction){
  const field=$('section-order');field.value=order.join(',');
  field.dispatchEvent(new Event('input',{bubbles:true}));renderOrder();
  $('order-feedback').textContent=announce;
  if(focusKey){
    const row=[...$('order-list').children].find(li=>li.dataset.section===focusKey);
    const buttons=row?.querySelectorAll('button');const desired=direction<0?buttons?.[0]:buttons?.[1];
    (desired&&!desired.disabled?desired:[...buttons||[]].find(b=>!b.disabled))?.focus();
  }
}
function renderOrder(){
  const raw=$('section-order').value;
  const order=(DJICE_SITE.valid('sectionOrder',raw)?raw:DJICE_SITE.defaults.sectionOrder).split(',');
  const list=$('order-list');list.replaceChildren();
  order.forEach((key,i)=>{
    const row=document.createElement('li');row.dataset.section=key;
    const label=document.createElement('span');label.textContent=DJICE_SITE.sections[key];label.className='order-name';
    const controls=document.createElement('div');controls.className='order-controls';
    for(const [delta,text,action] of [[-1,'↑','Monter'],[1,'↓','Descendre']]){
      const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=text;
      b.setAttribute('aria-label',action+' '+DJICE_SITE.sections[key]);b.disabled=i+delta<0||i+delta>=order.length;
      b.onclick=()=>{const next=[...order];[next[i],next[i+delta]]=[next[i+delta],next[i]];orderChanged(next,DJICE_SITE.sections[key]+' — position '+(i+delta+1)+' sur '+order.length,key,delta);};
      controls.append(b);
    }
    row.append(label,controls);list.append(row);
  });
}
function renderHomePhotos(snap){
  homePhotos=DJICE_SITE.heroImages(snap.val());homePhotosReady=true;$('home-photo-fields').disabled=false;
  $('home-photo-info').textContent=homePhotos.length+' photo(s) d’accueil publiée(s) sur 3.';
  const list=$('home-photo-list');list.replaceChildren();
  for(const slot of ['1','2','3']){
    const v=homePhotos.find(p=>p.slot===slot);
    const card=document.createElement('article');card.className='home-photo-card';
    const frame=document.createElement('div');frame.className='home-photo-preview';
    if(v){const img=document.createElement('img');img.src=v.image;img.alt=v.title;frame.append(img);}
    else{const span=document.createElement('span');span.textContent='Emplacement vide';frame.append(span);}
    const name=document.createElement('strong');name.textContent='Photo '+slot+(v?' — '+v.title:'');
    const edit=document.createElement('button');edit.type='button';edit.className='secondary';edit.textContent=v?'Remplacer':'Ajouter';
    edit.onclick=()=>{$('home-photo-slot').value=slot;$('home-photo-title').value=v?.title||'';$('home-photo-file').focus();};
    card.append(frame,name,edit);
    if(v){
      const remove=document.createElement('button');remove.type='button';remove.className='danger';remove.textContent='Retirer';
      remove.onclick=async()=>{if(!confirm('Retirer cette photo d’accueil du site ?'))return;remove.disabled=true;try{requireAdmin();await db.ref('heroImages').child(slot).remove();status('Photo d’accueil retirée.');}catch(e){showError(e);}finally{remove.disabled=false;}};
      card.append(remove);
    }
    list.append(card);
  }
}
function receiveSettings(snap){settingsSaved=DJICE_SITE.normalize(snap.val());settingsReady=true;$('settings-fields').disabled=false;if(!settingsDirty||settingsSaving){hydrateSettings(settingsSaved);$('settings-info').textContent='Réglages synchronisés. Vos modifications seront visibles après publication.';}else{$('settings-info').textContent='Vous avez des modifications non publiées. Rechargez les réglages si nécessaire.';}}
function readSettingsForm(){const values={};for(const input of document.querySelectorAll('[data-setting]')){const key=input.dataset.setting;const v=input.type==='checkbox'?input.checked:input.type==='number'?Number(input.value):input.value.trim();if(!DJICE_SITE.valid(key,v)){input.focus();throw Error('Champ invalide : '+key);}values[key]=v;}return values;}
function renderVideos(snap){const entries=sorted(snap.val());videosReady=true;videoCount=entries.length;$('video-fields').disabled=false;$('videos-info').textContent='Vidéos synchronisées. Maximum de 30 liens.';const list=$('video-list');list.replaceChildren();if(!entries.length){const p=document.createElement('p');p.textContent='Aucune vidéo publiée.';list.append(p);}for(const [id,v] of entries)makeRow(list,v.title,'YouTube — '+v.youtubeId,()=>db.ref('videos').child(id).remove());}
function status(message){$('status').hidden=!message;$('status').textContent=message||'';}
function showError(err){console.error(err?.code||'DJICE operation error');status("Action impossible. Vérifiez la connexion et les droits administrateur, puis réessayez.");}
function requireAdmin(){if(!authorized||!auth?.currentUser||!connectionReady)throw Error('Not connected');}
function detach(){stopAutoBackup();pendingQuotePlanning=null;planningLayoutCleanup();planningLayoutCleanup=()=>{};$('planning-host').replaceChildren();DJICE_MANAGEMENT.detach();window.DJICE_QUOTES?.detach();window.DJICE_PLANNING_INBOX?.detach();window.DJICE_PLANNING_SERVICE?.detach();window.DJICE_MANAGER_V3?.detach();window.DJICE_PLANNING_LIVE?.detach();$('manager-cloud-state').textContent='Connexion administrateur requise';$('planning-advanced').open=false;homePhotosReady=false;homePhotos=[];$('home-photo-fields').disabled=true;$('home-photo-form').reset();$('home-photo-list').replaceChildren();$('home-photo-info').textContent='Chargement…';for(const [r,cb] of listeners)r.off('value',cb);listeners=[];authorized=false;connectionReady=false;photosReady=reviewsReady=videosReady=settingsReady=false;settingsDirty=false;settingsSaving=false;settingsSaved={...DJICE_SITE.defaults};$('settings-fields').disabled=true;$('video-fields').disabled=true;calendar=null;oldDates=null;$('dashboard').hidden=true;$('login').hidden=false;for(const id of ['photo-list','review-list','date-list','video-list'])$(id).replaceChildren();}
function listen(ref,cb,onError=showError){ref.on('value',cb,onError);listeners.push([ref,cb]);}
function makeRow(container,heading,detail,onDelete,image){
  const row=document.createElement('div');row.className='item';
  if(image&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image)){const img=document.createElement('img');img.src=image;img.alt=heading;row.append(img);}
  const copy=document.createElement('div');copy.className='copy';const title=document.createElement('strong');title.textContent=heading;copy.append(title);
  if(detail){const p=document.createElement('p');p.textContent=detail;copy.append(p);}
  const b=document.createElement('button');b.type='button';b.className='danger';b.textContent='Supprimer';
  b.addEventListener('click',async()=>{if(!confirm('Supprimer cet élément du site ?'))return;b.disabled=true;try{requireAdmin();await onDelete();status('Suppression synchronisée.');}catch(e){showError(e);}finally{b.disabled=false;}});row.append(copy,b);container.append(row);return row;
}
function sorted(v){return Object.entries(v||{}).filter(([,x])=>x&&typeof x==='object').sort((a,b)=>(b[1].createdAt||0)-(a[1].createdAt||0));}
function publishList(type,snap){
  const entries=sorted(snap.val()),isPhoto=type==='photos',list=$(isPhoto?'photo-list':'review-list');
  if(isPhoto){photoCount=entries.length;photosReady=true;}else{reviewCount=entries.length;reviewsReady=true;}
  list.replaceChildren();
  if(!entries.length){const p=document.createElement('p');p.textContent=isPhoto?'Aucune photo publiée.':'Aucun avis publié.';list.append(p);}
  for(const [id,v] of entries){
    const row=makeRow(list,isPhoto?v.title:v.name,isPhoto?(v.category||'Autre'):v.rating+'/5 — '+v.text,()=>db.ref(type).child(id).remove(),isPhoto?v.image:null);
    if(isPhoto){
      const label=document.createElement('label');label.className='photo-classify';label.textContent='Catégorie';
      const select=document.createElement('select');for(const category of ['Autre','Mariage','Anniversaire','Soirée privée']){const o=document.createElement('option');o.textContent=category;select.append(o);}select.value=v.category||'Autre';
      const save=document.createElement('button');save.type='button';save.className='secondary';save.textContent='Classer';
      save.onclick=async()=>{save.disabled=true;try{requireAdmin();await db.ref('photos').child(id).child('category').set(select.value);status('Catégorie de la photo synchronisée.');}catch(e){showError(e);}finally{save.disabled=false;}};
      label.append(select);row.insertBefore(label,row.lastChild);row.insertBefore(save,row.lastChild);
    }
  }
}
async function resize(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024)throw Error('Image non acceptée (JPG, PNG, WebP de moins de 20 Mo).');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    let max=1400;
    for(let i=0;i<6;i++,max=Math.round(max*.8)){
      const ratio=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
      const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*ratio));c.height=Math.max(1,Math.round(img.naturalHeight*ratio));
      const ctx=c.getContext('2d');ctx.fillStyle='#111';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
      for(const q of [.84,.7,.55,.42]){const data=c.toDataURL('image/jpeg',q);if(data.length<=220000&&data.startsWith('data:image/jpeg;base64,'))return data;}
    }
    throw Error('Image trop volumineuse.');
  }finally{URL.revokeObjectURL(url);}
}
function bindForm(id,handler){
  $(id).addEventListener('submit',async e=>{e.preventDefault();const button=e.currentTarget.querySelector('button[type=submit]');button.disabled=true;try{requireAdmin();await handler();}catch(err){showError(err);}finally{button.disabled=false;}});
}
function renderCalendar(){
  const initialized=calendar?.initialized===true;
  $('migration').hidden=initialized;
  $('calendar-editor').hidden=!initialized;
  $('calendar-info').textContent=initialized?'Les modifications sont visibles sur le site.':'Votre ancien calendrier reste affiché sur le site jusqu’à l’import.';
  $('import-calendar').disabled=oldDates===null;
  const list=$('date-list');list.replaceChildren();
  if(initialized){
    const dates=Object.keys(calendar.dates||{}).filter(k=>calendar.dates[k]===true).sort();
    for(const d of dates){
      const owner=window.DJICE_QUOTES?.bookingOwner?.(d);
      if(owner){const row=document.createElement('div');row.className='item';const copy=document.createElement('div');copy.className='copy';const label=document.createElement('strong');label.textContent=d;const desc=document.createElement('p');desc.textContent='Réservation liée à une demande de devis';copy.append(label,desc);const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='Gérer le devis';b.onclick=()=>window.DJICE_QUOTES?.openBooking?.(d);row.append(copy,b);list.append(row);}
      else makeRow(list,d,'',async()=>{if((await db.ref('quoteBookings').child(d).once('value')).exists())throw Error('Date liée à un devis');await db.ref('calendar/dates').child(d).remove();});
    }
    if(!dates.length){const p=document.createElement('p');p.textContent='Aucune date réservée.';list.append(p);}
  }
}
async function initializeCalendar(importOld){
  try{
    requireAdmin();if(importOld&&oldDates===null)throw Error('Ancien calendrier inaccessible');
    const dates=importOld?oldDates:[];
    if(!confirm(importOld?'Importer '+dates.length+' date(s) et activer le nouveau calendrier ?':'Activer un calendrier vide ? Les anciennes dates ne seront plus affichées.'))return;
    const result=await db.ref('calendar').transaction(current=>current?.initialized===true?undefined:{initialized:true,dates:Object.fromEntries(dates.map(d=>[d,true]))});
    if(result.committed)status('Nouveau calendrier activé.');else status('Le calendrier est déjà activé.');
  }catch(e){showError(e);}
}
async function start(){
  if(!window.djiceConfigured?.()){$('login-button').disabled=true;status('Activation requise : créez et configurez le projet Firebase avant de vous connecter. Consultez le guide fourni.');return;}
  if(typeof firebase==='undefined'){$('login-button').disabled=true;status('Le service de connexion ne se charge pas. Vérifiez Internet.');return;}
  app=firebase.initializeApp(window.DJICE_FIREBASE);auth=app.auth();db=app.database();
  const rememberKey='djice-admin:remember-on-personal-device';
  const readRemember=()=>{try{return localStorage.getItem(rememberKey)==='1'}catch{return false}};
  const setRemember=value=>{try{if(value)localStorage.setItem(rememberKey,'1');else localStorage.removeItem(rememberKey);return readRemember()===value}catch{return false}};
  const remember=$('remember-admin'), activeRemember=$('remember-admin-active');
  let remembered=readRemember();
  function reflectRemember(){remember.checked=remembered;activeRemember.checked=remembered;}
  async function changePersistence(value){
    const type=firebase.auth.Auth.Persistence;
    if(value&&!setRemember(true))throw Error('Le stockage de cet appareil est indisponible.');
    try{
      await auth.setPersistence(value?type.LOCAL:type.SESSION);
      if(!value)setRemember(false);
      remembered=value;reflectRemember();
    }catch(err){
      setRemember(remembered);reflectRemember();throw err;
    }
  }
  reflectRemember();
  try{await changePersistence(remembered);}catch{
    remembered=false;setRemember(false);reflectRemember();
    try{await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);}catch{}
  }
  $('login-form').addEventListener('submit',async e=>{
    e.preventDefault();const b=$('login-button');b.disabled=true;status('Connexion…');
    try{
      await changePersistence(remember.checked);
      await auth.signInWithEmailAndPassword($('email').value.trim(),$('password').value);
      $('password').value='';
    }
    catch(err){status('Connexion refusée. Vérifiez votre adresse e-mail, votre mot de passe et les réglages de stockage.');}
    finally{b.disabled=false;$('password').value='';}
  });
  activeRemember.addEventListener('change',async()=>{
    if(!authorized){reflectRemember();return;}
    const requested=activeRemember.checked;activeRemember.disabled=true;
    try{await changePersistence(requested);await window.DJICE_PLANNING_LIVE?.changePersistence(requested).catch(()=>{});status(requested?'Cet appareil personnel reste connecté jusqu’à la déconnexion.':'La connexion sera fermée à la fin de la session du navigateur.');}
    catch{status('Impossible de modifier la mémorisation de la connexion.');}
    finally{activeRemember.disabled=false;reflectRemember();}
  });
  $('logout').addEventListener('click',async()=>{try{await window.DJICE_PLANNING_LIVE?.signOut();await auth.signOut();setRemember(false);remembered=false;reflectRemember();await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);status('Vous êtes déconnecté.');}catch(e){showError(e);}});
  auth.onAuthStateChanged(async user=>{
    const generation=++sessionGeneration;detach();
    if(!user){void window.DJICE_PLANNING_LIVE?.signOut();return;}
    try{
      const s=await db.ref('adminUid').once('value');
      if(generation!==sessionGeneration)return;
      if(s.val()!==user.uid)throw Error('Not administrator');
      authorized=true;$('login').hidden=true;$('dashboard').hidden=false;status('Connexion administrateur réussie.');
      DJICE_MANAGEMENT.connect({db,listen,requireAdmin,status,showError,selectPanel,sorted});window.DJICE_QUOTES?.connect({db,listen,requireAdmin,status,showError,selectPanel,openPlanning:openPlanningFromQuote,backup:backupAdministration,onBookingsChanged:renderCalendar,getCalendar:()=>calendar});window.DJICE_PLANNING_INBOX?.connect({db,listen});window.DJICE_PLANNING_SERVICE?.bind({db,listen,requireAdmin});window.DJICE_MANAGER_V3?.connect({db,listen,selectPanel,backup:backupAdministration,autoBackup:toggleAutoBackup});window.DJICE_PLANNING_LIVE?.connect({isAuthorized:()=>authorized&&!!auth?.currentUser,notify:status});selectPanel(currentPanel,false);
      listen(db.ref('.info/connected'),s=>{connectionReady=s.val()===true;$('manager-cloud-state').textContent=connectionReady?'Connecté à Firebase':'Hors connexion';$('connection-label').textContent=connectionReady?'Connecté à Firebase':'Hors connexion — modifications indisponibles';$('connection-label').classList.toggle('online',connectionReady);});
      listen(db.ref('siteSettings'),receiveSettings,()=>{$('settings-fields').disabled=true;settingsReady=false;$('settings-info').textContent='Réglages indisponibles : vérifiez les règles Firebase.';});
      listen(db.ref('heroImages'),renderHomePhotos,()=>{homePhotosReady=false;$('home-photo-fields').disabled=true;$('home-photo-list').replaceChildren();$('home-photo-info').textContent='Photos d’accueil indisponibles : vérifiez la connexion.';});
      listen(db.ref('videos'),renderVideos,()=>{$('video-fields').disabled=true;videosReady=false;$('videos-info').textContent='Vidéos indisponibles : vérifiez les règles Firebase.';});
      listen(db.ref('photos'),s=>publishList('photos',s));
      listen(db.ref('reviews'),s=>publishList('reviews',s));
      listen(db.ref('calendar'),s=>{calendar=s.val();renderCalendar();window.DJICE_QUOTES?.refreshReminders?.();});
      try{
        const snap=await db.ref('bookedDates').once('value');
        if(generation===sessionGeneration){oldDates=[...new Set(Object.values(snap.val()||{}).filter(x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)))];renderCalendar();}
      }catch{if(generation===sessionGeneration){oldDates=null;renderCalendar();}}
    }catch(err){if(generation!==sessionGeneration)return;status('Accès refusé : ce compte n’est pas administrateur ou les règles Firebase ne sont pas prêtes.');await auth.signOut().catch(()=>{});}
  });
  DJICE_MANAGEMENT.bind(bindForm,selectPanel);window.DJICE_QUOTES?.bind();window.DJICE_PLANNING_INBOX?.bind();window.DJICE_PLANNING_LIVE?.bind();window.DJICE_MANAGER_V3?.bind();$('planning-advanced').addEventListener('toggle',()=>{if($('planning-advanced').open&&authorized)mountPlanning()});$('quote-auto-backup')?.addEventListener('click',toggleAutoBackup);
  $('reset-order').addEventListener('click',()=>orderChanged(DJICE_SITE.defaults.sectionOrder.split(','),'Ordre d’origine restauré. Publiez pour appliquer.'));
  bindForm('home-photo-form',async()=>{
    if(!homePhotosReady)throw Error('Photos non chargées');
    const slot=$('home-photo-slot').value,title=$('home-photo-title').value.trim(),file=$('home-photo-file').files[0],generation=sessionGeneration;
    if(!['1','2','3'].includes(slot)||!title||!file)return;
    if(homePhotos.some(v=>v.slot===slot)&&!confirm('Remplacer la photo '+slot+' actuellement publiée ?'))return;
    let image;try{image=await resize(file);}catch(e){status(e.message);return;}
    if(generation!==sessionGeneration)return;
    requireAdmin();await db.ref('heroImages').child(slot).set({title,image,createdAt:firebase.database.ServerValue.TIMESTAMP});
    if(generation===sessionGeneration){$('home-photo-form').reset();status('Photo d’accueil publiée et synchronisée.');}
  });
  bindForm('photo-form',async()=>{
    if(!photosReady)throw Error('Not loaded');
    if(photoCount>=30){status('Maximum de 30 photos. Supprimez une photo pour en ajouter une autre.');return;}
    const file=$('photo').files[0],title=$('title').value.trim(),category=$('photo-category').value;if(!file||!title)return;
    let image;try{image=await resize(file);}catch(e){status(e.message);return;}
    requireAdmin();await db.ref('photos').push({title,image,category,createdAt:firebase.database.ServerValue.TIMESTAMP});$('photo-form').reset();status('Photo publiée et synchronisée.');
  });
  bindForm('review-form',async()=>{
    if(!reviewsReady)throw Error('Not loaded');
    if(reviewCount>=100){status('Maximum de 100 avis.');return;}
    const name=$('name').value.trim(),text=$('review').value.trim(),rating=Number($('rating').value);
    if(!name||!text||!Number.isInteger(rating)||rating<1||rating>5){status('Renseignez un avis complet et une note valide.');return;}
    await db.ref('reviews').push({name,text,rating,createdAt:firebase.database.ServerValue.TIMESTAMP});$('review-form').reset();status('Avis publié et synchronisé.');
  });
  document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>selectPanel(b.dataset.panel)));
  $('settings-form').addEventListener('input',()=>{settingsDirty=true;$('settings-info').textContent='Modifications non publiées.';});
  $('reset-settings').addEventListener('click',()=>{hydrateSettings(settingsSaved);$('settings-info').textContent='Réglages enregistrés rechargés.';});
  bindForm('settings-form',async()=>{
    if(!settingsReady)throw Error('Réglages non chargés');
    let values;try{values=readSettingsForm();}catch(e){status('Vérifiez les champs : prix, textes, téléphone ou e-mail.');return;}
    settingsSaving=true;
    try{await db.ref('siteSettings').set(values);settingsSaved=values;hydrateSettings(values);$('settings-info').textContent='Réglages publiés et synchronisés.';status('Site mis à jour.');}finally{settingsSaving=false;}
  });
  bindForm('video-form',async()=>{
    if(!videosReady)throw Error('Vidéos non chargées');
    if(videoCount>=30){status('Maximum de 30 vidéos. Supprimez un lien avant d’en ajouter un autre.');return;}
    const title=$('video-title').value.trim(),youtubeId=DJICE_SITE.videoId($('video-url').value);
    if(!title||!youtubeId){status('Entrez un titre et un lien YouTube valide.');return;}
    await db.ref('videos').push({title,youtubeId,createdAt:firebase.database.ServerValue.TIMESTAMP});$('video-form').reset();status('Vidéo publiée et synchronisée.');
  });
  $('import-calendar').addEventListener('click',()=>initializeCalendar(true));
  bindForm('calendar-form',async()=>{
    if(calendar?.initialized!==true)return;
    const dates=DJICE_MANAGEMENT.range($('date').value,$('date-end').value);
    if(!dates){status('Choisissez une période valide, de 1 à 31 jours.');return;}
    const result=await db.ref('calendar').transaction(current=>{
      if(current?.initialized!==true)return;
      return {...current,dates:{...(current.dates||{}),...Object.fromEntries(dates.map(d=>[d,true]))}};
    });
    if(!result.committed)throw Error('Calendrier non initialisé');
    $('calendar-form').reset();status(dates.length+' jour(s) réservés, calendrier synchronisé.');
  });
}
start().catch(showError);




