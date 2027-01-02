'use strict';
(()=>{
const $=id=>document.getElementById(id), el=(tag,cls,val)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(val!==undefined)n.textContent=val;return n};
const eventParam=new URLSearchParams(location.search).get('event'),guestMode=eventParam!==null,validEvent=id=>/^[a-f0-9]{32}$/.test(id||'');
const view=guestMode?'guest':'dj';$(view).hidden=false;
const notice=t=>$(guestMode?'guest-notice':'dj-notice').textContent=t;
if(!window.firebase||!window.DJICE_FIREBASE){notice('Connexion indisponible. Vérifie Internet puis recharge.');return}
const app=guestMode?firebase.initializeApp(window.DJICE_FIREBASE,'DJICE_MUSIC_GUEST'):(firebase.apps.find(a=>a.name==='[DEFAULT]')||firebase.initializeApp(window.DJICE_FIREBASE));
const auth=app.auth(),db=app.database(),stamp=()=>firebase.database.ServerValue.TIMESTAMP;
let online=false,offset=0;
let authorized=false,active='',events={},rows={},filter='all',stopEvents=null,stopRows=null,epoch=0,creating=false;
db.ref('.info/connected').on('value',s=>{online=s.val()===true;$('connection').textContent=online?'Connecté à Firebase':'Hors connexion';if(guestMode)guestRender();else if(active){renderEvent();renderRows()}});
db.ref('.info/serverTimeOffset').on('value',s=>offset=Number(s.val())||0);
const now=()=>Date.now()+offset,isOpen=s=>!!s&&s.open===true&&s.expiresAt>now();
const labels={new:'Nouvelle',accepted:'À jouer',played:'Jouée',rejected:'Refusée'};
let currentGuest=null,guestSession=null,guestRows={},guestBusy=false,guestReady=false,guestMessage='';
function guestRender(){if(!guestMode)return;const ok=guestReady&&online&&isOpen(guestSession),used=Object.values(guestRows||{}).filter(Boolean).length;$('guest-event').textContent=guestSession?.label||'';$('guest-form').hidden=!guestReady||!guestSession;$('guest-send').disabled=!ok||guestBusy||used>=3;if(!guestReady)return;notice(!online?'Hors connexion. Réessaie lorsque la connexion revient.':!guestSession?'QR code inconnu ou soirée terminée.':!isOpen(guestSession)?'Les demandes sont fermées.':used>=3?'Tes 3 demandes ont été reçues.':guestMessage||'Les demandes sont ouvertes.');}
if(guestMode){
 if(!validEvent(eventParam)){notice('QR code invalide. Demande le bon code à DJ ICE.');return}
 const eventRef=db.ref('musicSessions/'+eventParam);
 eventRef.on('value',s=>{guestSession=s.val();guestRender()},()=>{guestSession=null;guestReady=true;guestRender()});
 auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).then(()=>new Promise((resolve,reject)=>{let unsub=auth.onAuthStateChanged(()=>{unsub();resolve()},reject)})).then(()=>auth.currentUser?.isAnonymous?auth.currentUser:auth.signInAnonymously().then(r=>r.user)).then(u=>{
  currentGuest=u;db.ref('musicRequests/'+eventParam+'/'+u.uid).on('value',s=>{guestRows=s.val()||{};guestReady=true;guestRender()},()=>{guestReady=false;notice('Impossible de vérifier les demandes. Réessaie.');});
 }).catch(()=>notice('Impossible de se connecter. Vérifie Internet ou contacte DJ ICE.'));
 $('guest-form').onsubmit=async e=>{e.preventDefault();if(!currentGuest||!online||!isOpen(guestSession)||guestBusy||!guestReady)return;const f=new FormData(e.target),song=f.get('song').trim(),artist=f.get('artist').trim(),guest=f.get('guest').trim();if(!song)return;let slot=['0','1','2'].find(k=>!guestRows[k]);if(slot===undefined)return;guestBusy=true;guestMessage='';guestRender();
 try{await db.ref('musicRequests/'+eventParam+'/'+currentGuest.uid+'/'+slot).set({song,artist,guest,status:'new',createdAt:stamp()});e.target.reset();guestMessage='✓ Demande reçue par DJ ICE !';}catch{guestMessage='Envoi non confirmé. Vérifie la connexion puis réessaie.';}finally{guestBusy=false;guestRender();}
 };
 setInterval(guestRender,1000);return;
}

const validStatus=s=>Object.hasOwn(labels,s);
function detach(){stopEvents?.();stopRows?.();stopEvents=stopRows=null;events={};rows={};active='';authorized=false;$('session').hidden=true;$('dj-tools').hidden=true;$('login').hidden=false;$('qr-dialog').close();}
function renderEvents(){const s=$('events');s.replaceChildren(el('option','','Choisir une soirée'));s.firstChild.value='';Object.entries(events).sort((a,b)=>b[1].createdAt-a[1].createdAt).forEach(([id,v])=>{if(!validEvent(id))return;let o=el('option','',v.label+(v.expiresAt<=now()?' · terminée':''));o.value=id;s.append(o)});if(active&&events[active])s.value=active;else if(!active){const newest=Object.keys(events).filter(validEvent).sort((a,b)=>events[b].createdAt-events[a].createdAt)[0];if(newest)selectEvent(newest)}}
function selectEvent(id){stopRows?.();rows={};active=validEvent(id)&&events[id]?id:'';$('events').value=active;$('session').hidden=!active;if(!active){renderRows();return}const ref=db.ref('musicRequests/'+active);const selected=active;const cb=s=>{if(active!==selected)return;rows=s.val()||{};renderRows()};ref.on('value',cb,()=>notice('Impossible de lire les demandes. Vérifie les règles Firebase.'));stopRows=()=>ref.off('value',cb);renderEvent();renderRows();}
function renderEvent(){const s=events[active];if(!s)return;$('session').hidden=false;$('event-title').textContent=s.label;$('event-time').textContent='QR valable jusqu’au '+new Date(s.expiresAt).toLocaleString('fr-FR');const opened=isOpen(s);$('event-status').textContent=opened?'● Demandes ouvertes':s.expiresAt<=now()?'Soirée terminée':'● Demandes en pause';$('event-status').classList.toggle('closed',!opened);$('pause').textContent=opened?'Mettre en pause':'Rouvrir les demandes';$('pause').disabled=!online||s.expiresAt<=now();$('qr-open').disabled=s.expiresAt<=now();$('share').disabled=s.expiresAt<=now()}
function renderRows(){let all=[];Object.entries(rows||{}).forEach(([uid,slots])=>Object.entries(slots||{}).forEach(([slot,r])=>{if(r&&validStatus(r.status))all.push({...r,uid,slot})}));all.sort((a,b)=>b.createdAt-a.createdAt);for(const st of ['new','accepted','played'])$('count-'+st).textContent=all.filter(r=>r.status===st).length;
const list=$('requests');list.replaceChildren();let visible=all.filter(r=>filter==='all'||r.status===filter);if(!visible.length){list.append(el('p','empty','Aucune demande dans cette catégorie.'));return}
for(const r of visible){let row=el('article','request'),info=el('div','info'),title=el('h3','',r.song);title.append(el('span','state',labels[r.status]));info.append(title,el('p','',r.artist||'Artiste non précisé'),el('small','',(r.guest?'Demandée par '+r.guest:'Invité anonyme')+' · '+new Date(r.createdAt).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})));let actions=el('div','buttons');
const btn=(label,st)=>{let b=el('button','secondary',label);b.disabled=!online;b.onclick=async()=>{if(!authorized||!active||!online)return;b.disabled=true;const id=active;try{await db.ref('musicRequests/'+id+'/'+r.uid+'/'+r.slot+'/status').set(st);notice('')}catch{notice('Modification non confirmée.');b.disabled=false;}};actions.append(b)};
if(r.status==='new'){btn('Accepter','accepted');btn('Refuser','rejected')}else if(r.status==='accepted'){btn('Marquer jouée','played');btn('Refuser','rejected')}else btn('Rétablir','new');row.append(el('div','music','♫'),info,actions);list.append(row)}
}
auth.onAuthStateChanged(async u=>{const generation=++epoch;detach();if(!u||u.isAnonymous){notice('Connecte-toi avec ton compte administrateur DJ ICE.');return}try{const s=await db.ref('adminUid').once('value');if(generation!==epoch)return;if(s.val()!==u.uid)throw Error('denied');authorized=true;$('login').hidden=true;$('dj-tools').hidden=false;notice('');
const ref=db.ref('musicSessions');const cb=s=>{if(generation!==epoch)return;events=s.val()||{};renderEvents();if(active&&!events[active])selectEvent('');else renderEvent();};ref.on('value',cb,()=>notice('Les règles Firebase des demandes musicales ne sont pas encore activées.'));stopEvents=()=>ref.off('value',cb)
}catch{if(generation===epoch)notice('Accès administrateur refusé. Vérifie ton compte.');}});
$('login-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await auth.signInWithEmailAndPassword(f.get('email').trim(),f.get('password'));e.target.reset()}catch{notice('Connexion impossible. Vérifie tes identifiants.')}};
$('new-event').onsubmit=async e=>{e.preventDefault();if(!online||!authorized||creating)return;let label=new FormData(e.target).get('label').trim();if(!label)return;creating=true;const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');try{await db.ref('musicSessions/'+id).set({label,open:true,createdAt:stamp(),expiresAt:Math.floor(now()+23*3600000+59*60000)});e.target.reset();if(events[id])selectEvent(id);notice('Soirée créée. Affiche le QR code.')}catch{notice('Création non confirmée. Vérifie la connexion et les règles Firebase.')}finally{creating=false}};
$('events').onchange=e=>selectEvent(e.target.value);
$('pause').onclick=async()=>{if(!online||!authorized||!events[active]||events[active].expiresAt<=now())return;try{await db.ref('musicSessions/'+active+'/open').set(!events[active].open);notice('')}catch{notice('Modification non confirmée.')}};
$('filters').onclick=e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;$('filters').querySelectorAll('button').forEach(x=>x.classList.toggle('selected',x===b));renderRows()};
const guestLink=()=>{const u=new URL('music.html',location.href);u.searchParams.set('event',active);return u.href};
$('qr-open').onclick=()=>{if(!active||!events[active])return;try{DJICEMusicQR(guestLink(),$('qr'));$('qr-label').textContent=events[active].label;$('qr-dialog').showModal()}catch{notice('Impossible de générer le QR code.')}};
$('qr-close').onclick=()=>$('qr-dialog').close();$('qr-save').onclick=()=>{const a=document.createElement('a');a.href=$('qr').toDataURL('image/png');a.download='DJ-ICE-demandes-musicales.png';a.click()};
$('share').onclick=async()=>{if(!active)return;try{await navigator.clipboard.writeText(guestLink());notice('Lien invité copié.')}catch{notice('Lien invité : '+guestLink())}};
setInterval(()=>{if(active)renderEvent()},1000);
})();
