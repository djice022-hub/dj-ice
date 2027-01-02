'use strict';
(()=>{
const icons={
 'panel-close':'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m7-11-3 3 3 3"/>',
 'panel-open':'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m4-11 3 3-3 3"/>',
 sliders:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="#17151b"/><circle cx="16" cy="12" r="2" fill="#17151b"/><circle cx="10" cy="18" r="2" fill="#17151b"/>',
 'chevron-down':'<path d="m6 9 6 6 6-6"/>',
 external:'<path d="M13 5h6v6m0-6-9 9M19 13v6H5V5h6"/>',
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 13h18M10 13v2h4v-2"/>',
 music:'<path d="M9 18V5l12-2v13M9 7l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="16" rx="3" ry="2.5"/>',
 star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
 search:'<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/>',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.8 3.5 6 3.5 9s-1 6.2-3.5 9c-2.5-2.8-3.5-6-3.5-9s1-6.2 3.5-9Z"/>',
 admin:'<path d="M12 3 4 6v6c0 4.6 3.4 7.6 8 9 4.6-1.4 8-4.4 8-9V6l-8-3Z"/><path d="m8 12 2.7 2.7L16 9"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-14 4h3m4 0h3m-10 3h3"/>',
 camera:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="m8 7 1.8-3h4.4L16 7"/><circle cx="12" cy="13.5" r="3.5"/>',
 game:'<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M7 10v5m-2.5-2.5h5m5.5-1.5h.01M18 14h.01"/>',
 mic:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-4 0h8"/>',
 quiz:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.9 2.3c-1.2 1-1.9 1.2-1.9 2.7m0 3h.01"/>',
 headphone:'<path d="M3 13v-2a9 9 0 0 1 18 0v2M3 13h3a2 2 0 0 1 2 2v3H5a2 2 0 0 1-2-2v-3Zm18 0h-3a2 2 0 0 0-2 2v3h3a2 2 0 0 0 2-2v-3Z"/>',
 smile:'<circle cx="12" cy="12" r="9"/><path d="M8 14c2 2.7 6 2.7 8 0M9 9h.01M15 9h.01"/>',
 word:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 16 3-8 3 8m-5-3h4m4-5h1.5m-1.5 8h1.5"/>'
};
const svg=name=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+(icons[name]||icons.grid)+'</svg>';
document.querySelectorAll('[data-icon]').forEach(x=>x.innerHTML=svg(x.dataset.icon));
const root='https://djice022-hub.github.io/';
const karaoke=root+'karaok-dj-ice/';
const center=karaoke+'game-center/';
const apps=[
 {id:'manager',name:'DJ ICE Manager',category:'management',desc:'Gérer les clients, les prestations, les paiements et les brouillons de documents.',url:new URL('manager.html',location.href).href,icon:'briefcase',accent:'#e9c780'},
 {id:'admin',name:'Administration DJ ICE',category:'management',desc:'Modifier les contenus du site vitrine.',url:root+'dj-ice/admin.html',icon:'admin',accent:'#e9c780'},
 {id:'website',name:'Site internet',category:'management',desc:'Ouvrir ton site vitrine et vérifier ce que voient tes clients.',url:root+'dj-ice/',icon:'globe',accent:'#c9b6eb'},
 {id:'music',name:'Demandes musicales',category:'animation',desc:'Recevoir les demandes de titres par QR code.',url:new URL('music.html?v=1',location.href).href,icon:'headphone',accent:'#e9c780'},
 {id:'photobooth',name:'Photobooth',category:'animation',desc:'Gérer les événements, les photos et ouvrir l’écran des invités.',url:new URL('../../photobooth-dj-ice/?launcher=1',location.href).href,icon:'camera',accent:'#e4a5c7'},
 {id:'gamecenter',name:'Game Center',category:'animation',desc:'Piloter tes jeux, régies et écrans publics depuis un seul endroit.',url:center,icon:'game',accent:'#ebc47c'},
 {id:'karaoke',name:'Karaoké',category:'animation',desc:'Ouvrir la régie karaoké et gérer les inscriptions.',url:karaoke+'?regie=1',icon:'mic',accent:'#efad94'},
 {id:'master',name:'Le Master Quiz',category:'animation',desc:'Questions, buzzers, scores et grande finale.',url:center+'master-quiz/?from=game-center#host-window',icon:'quiz',accent:'#a6badf'},
 {id:'blind',name:'Blind Test',category:'animation',desc:'Faire deviner tes extraits musicaux et attribuer les points.',url:center+'blind-test/?from=game-center#host-window',icon:'headphone',accent:'#c9b3e4'},
 {id:'emoji',name:'Quiz des emojis',category:'animation',desc:'Déchiffrer les émoticônes en équipe.',url:center+'party-games/?game=emoji&from=game-center',icon:'smile',accent:'#f2cf80'},
 {id:'word',name:'Le Mot mystère',category:'animation',desc:'Faire deviner les mots cachés à partir des indices.',url:center+'party-games/?game=word&from=game-center',icon:'word',accent:'#94c7b9'}
];
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('djice-launcher:'+key))??fallback}catch{return fallback}};
const write=(k,v)=>{try{localStorage.setItem('djice-launcher:'+k,JSON.stringify(v))}catch{}};
const initial=read('favorites',[]);let favorites=new Set(Array.isArray(initial)?initial.filter(id=>apps.some(a=>a.id===id)):[]);
const search=document.getElementById('search'), empty=document.getElementById('empty');
const groups={management:document.getElementById('management-apps'),animation:document.getElementById('animation-apps')};
const labels={management:'Gestion',animation:'Animations'};
const normalized=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
const frame=document.getElementById('admin-workspace-frame'), workspaceStatus=document.getElementById('workspace-status');
const gameFrame=document.getElementById('game-workspace-frame'), workspaceBar=document.getElementById('workspace-bar'), workspace=document.getElementById('main-workspace');
const boothFrame=document.getElementById('booth-workspace-frame');
const musicFrame=document.getElementById('music-workspace-frame');let musicStarted=false;
let managerFrame=document.getElementById('manager-workspace-frame');
if(!managerFrame){managerFrame=document.createElement('iframe');managerFrame.id='manager-workspace-frame';managerFrame.className='admin-workspace-frame';managerFrame.title='DJ ICE Manager';managerFrame.hidden=true;frame.after(managerFrame);}
let managerStarted=false,managerLoaded=false,managerSection='dashboard',pendingManagerLocal='';
const managerConnected=new Set(['dashboard','calendar','planning','quotes','clients','docs','payments','settings','legacyplanning']);
const managerLocal=new Set(['local','events','gear','prep','agenda','plans']);
const allManagerSections=new Set([...managerConnected,...managerLocal]);
const sectionFromHash=()=>{const h=location.hash;if(h==='#manager')return 'dashboard';const k=h.startsWith('#manager-')?h.slice(9):'';return allManagerSections.has(k)?k:'';};
const managerHash=k=>k==='dashboard'?'#manager':'#manager-'+k;
function sendAdminWorkspace(){
  if(!frameLoaded)return;
  const connected=selected==='manager'&&managerConnected.has(managerSection);
  frame.contentWindow?.postMessage({type:'DJICE_ADMIN_WORKSPACE',mode:connected?'manager':'site',section:connected?managerSection:''},location.origin);
}
function sendManagerLocal(){
  if(!managerLoaded||!pendingManagerLocal)return;
  managerFrame.contentWindow?.postMessage({type:'DJICE_MANAGER_LOCAL_SECTION',section:pendingManagerLocal==='local'?'dashboard':pendingManagerLocal},location.origin);
  pendingManagerLocal='';
}
managerFrame.addEventListener('load',()=>{if(managerStarted){managerLoaded=true;sendManagerLocal();}});
window.addEventListener('message',e=>{
  if(e.origin!==location.origin)return;
  if(e.data?.type==='DJICE_MANAGER_SECTION'&&(e.source===managerFrame.contentWindow||e.source===frame.contentWindow)&&allManagerSections.has(e.data.section)){
    selectWorkspace('manager',e.data.section);return;
  }
  if(e.data?.type==='DJICE_ADMIN_PANEL_CHANGED'&&e.source===frame.contentWindow&&managerConnected.has(e.data.section)){
    if(selected==='manager'&&managerConnected.has(managerSection)){
      managerSection=e.data.section;history.replaceState(null,'',managerHash(managerSection));
    }
  }
});
navigator.serviceWorker?.addEventListener('message',e=>{
  if(window.DJICE_NOTIFICATIONS_ONLY||e.data?.type!=='DJICE_OPEN_INBOX')return;
  const section=e.data.kind==='quote'?'quotes':e.data.kind==='planning'?'planning':'';
  if(section)selectWorkspace('manager',section);
});

// Public display: open inside the Launcher by default, never in another browser tab.
const publicScreen=document.getElementById('launcher-public-screen'),publicFrame=document.getElementById('launcher-public-frame');
const publicBack=document.getElementById('launcher-public-back'),publicSecond=document.getElementById('launcher-public-secondary'),publicStatus=document.getElementById('launcher-public-status');
const launcherShell=document.querySelector('.workspace-shell');
let publicWindow=null,publicReturnFocus=null;
function openPublicPreview(){
  if(window.DJICE_NOTIFICATIONS_ONLY)return;
  if(publicWindow&&!publicWindow.closed){try{publicWindow.focus();return;}catch{}}
  if(!publicScreen.hidden)return;
  publicReturnFocus=document.activeElement;
  publicStatus.hidden=true;
  publicFrame.src=center+'?ecran=1&v=vinyl2';
  publicScreen.hidden=false;launcherShell.inert=true;publicBack.focus();
}
function closePublicPreview(){
  if(publicScreen.hidden)return;
  publicScreen.hidden=true;publicFrame.src='about:blank';launcherShell.inert=false;
  publicReturnFocus?.focus();publicReturnFocus=null;
}
function movePublicToSecondScreen(){
  // Only an explicit second-screen action requests a separate Launcher window.
  try{
    if(!publicWindow||publicWindow.closed)publicWindow=window.open(new URL('public-screen.html?v=vinyl2',location.href).href,'DJICE-launcher-public','popup,width=1280,height=800');
    if(!publicWindow||publicWindow.closed)throw Error('Fenêtre bloquée');
    try{publicWindow.focus();}catch{}
    closePublicPreview();
  }catch{
    publicStatus.textContent='Fenêtre bloquée : autorise les fenêtres du Launcher pour utiliser un deuxième écran.';
    publicStatus.hidden=false;
  }
}
publicBack.addEventListener('click',closePublicPreview);
publicSecond.addEventListener('click',movePublicToSecondScreen);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!publicScreen.hidden&&!document.fullscreenElement){e.preventDefault();closePublicPreview();}});
window.DJICELauncherPublic=Object.freeze({open:openPublicPreview});
// End public display.
const gameControls=document.getElementById('launcher-game-controls');
const sidebarToggle=document.getElementById('sidebar-toggle'),sidebarSearch=document.getElementById('sidebar-search'),gameControlsSummary=document.getElementById('game-controls-summary');
const sidebarViewport=window.matchMedia('(min-width: 481px)');
let sidebarCollapsed=false;
const compactSidebar=()=>sidebarCollapsed&&sidebarViewport.matches;
function setSidebarCollapsed(value,persist=true){
  if(window.DJICE_NOTIFICATIONS_ONLY||!sidebarToggle)return;
  sidebarCollapsed=!!value;
  document.documentElement.classList.toggle('sidebar-collapsed',sidebarCollapsed);
  const label=sidebarCollapsed?'Déployer le menu latéral':'Réduire le menu latéral';
  sidebarToggle.setAttribute('aria-expanded',String(!sidebarCollapsed));
  sidebarToggle.setAttribute('aria-label',label);
  sidebarToggle.title=label;
  sidebarToggle.innerHTML=svg(sidebarCollapsed?'panel-open':'panel-close');
  if(sidebarCollapsed){
    // Show every application in the narrow rail, regardless of the previous filter.
    if(search.value){search.value='';render();}
    if(gameControls)gameControls.open=false;
  }
  if(persist)write('sidebar-collapsed',sidebarCollapsed);
}
if(sidebarToggle&&!window.DJICE_NOTIFICATIONS_ONLY){
  sidebarToggle.hidden=false;
  sidebarToggle.addEventListener('click',()=>setSidebarCollapsed(!sidebarCollapsed));
  sidebarSearch?.addEventListener('click',()=>{setSidebarCollapsed(false);search.focus();});
  gameControlsSummary?.addEventListener('click',e=>{
    if(!compactSidebar())return;
    e.preventDefault();setSidebarCollapsed(false);gameControls.open=true;gameControlsSummary.focus();
  });
}
if(gameControls)document.documentElement.classList.add('launcher-game-commands');
function refreshGameControls(){
  if(!gameControls)return;
  try{
    const bridge=gameFrame.contentWindow?.DJICEGameCenter;
    const available=gameReady&&typeof bridge?.command==='function'&&typeof bridge?.getControls==='function';
    gameControls.hidden=!Object.hasOwn(gameKeys,selected)||!available;
    if(!available)return;
    const state=bridge.getControls();
    gameControls.querySelector('[data-game-command="waiting"]').textContent=state.waiting?'Diffuser le jeu':'Écran d’attente';
    document.getElementById('game-master-tools').hidden=state.game!=='master-quiz';
    const effects=gameControls.querySelector('[data-game-command="effects"]');
    if(state.masterEffects===null)effects.removeAttribute('aria-pressed');else effects.setAttribute('aria-pressed',String(state.masterEffects));
  }catch{gameControls.hidden=true;}
}
gameControls?.addEventListener('click',e=>{
  const button=e.target.closest('[data-game-command]');
  if(!button||!Object.hasOwn(gameKeys,selected)||!gameReady)return;
  try{gameFrame.contentWindow?.DJICEGameCenter?.command(button.dataset.gameCommand);refreshGameControls();}catch{}
});
// One persistent Game Center frame drives every game and its existing public-screen synchronization.
const gameKeys={gamecenter:null,karaoke:'karaoke',master:'master-quiz',blind:'blind-test',emoji:'emoji',word:'word'};
const inWorkspace=id=>id==='admin'||id==='manager'||id==='photobooth'||id==='music'||Object.hasOwn(gameKeys,id);
let selected='admin',nextGame='gamecenter',gameStarted=false,gameReady=false,boothStarted=false;
const BOOTH_RELEASE=30;
let boothChecking=false,boothLastCheck=0,boothRetryRelease=0;
function boothURL(version,force=false){
  const u=new URL('index.html',apps.find(a=>a.id==='photobooth').url);
  u.searchParams.set('launcher','1');u.searchParams.set('v','pro'+version);
  if(force)u.searchParams.set('refresh',String(Date.now()));
  return u.href;
}
function boothCurrentVersion(){
  try{
    const doc=boothFrame.contentDocument;
    const value=doc?.querySelector('meta[name="djice-booth-version"]')?.content||doc?.querySelector('script[src*="booth.js?v=pro"]')?.getAttribute('src')||'';
    return Number(value.match(/pro(\d+)/)?.[1])||0;
  }catch{return 0;}
}
function boothCanReload(){
  // Never interrupt an active or opening public screen. No database or photo data is cleared.
  try{return boothFrame.contentDocument?.getElementById('public-close')?.hidden===true;}catch{return false;}
}
async function checkBoothUpdate(force=false){
  if(window.DJICE_NOTIFICATIONS_ONLY||selected!=='photobooth'||!boothStarted||!navigator.onLine||boothChecking)return;
  if(!force&&Date.now()-boothLastCheck<30000)return;
  boothChecking=true;boothLastCheck=Date.now();
  try{
    const response=await fetch(boothURL(BOOTH_RELEASE,true),{cache:'no-store'});
    if(!response.ok)return;
    const html=await response.text(),remote=Number(html.match(/booth\.js\?v=pro(\d+)/)?.[1])||0;
    const current=boothCurrentVersion();
    if(selected!=='photobooth'||!current||remote<=current||remote<BOOTH_RELEASE||!boothCanReload())return;
    if(boothRetryRelease===remote&&!force)return;
    boothRetryRelease=remote;boothFrame.src=boothURL(remote,true);
  }catch{/* Offline stays usable; a subsequent online opening retries. */}
  finally{boothChecking=false;}
}
boothFrame.addEventListener('load',()=>{if(boothStarted&&selected==='photobooth')checkBoothUpdate();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkBoothUpdate();});
window.addEventListener('online',()=>checkBoothUpdate(true));

function gameId(key){return Object.keys(gameKeys).find(id=>gameKeys[id]===key)||'gamecenter';}
function applyGameSelection(){
  if(!gameReady)return;
  const key=gameKeys[nextGame];
  try{
    const child=gameFrame.contentWindow, bridge=child?.DJICEGameCenter;
    if(typeof bridge?.selectGame==='function'){bridge.selectGame(key);return;}
    // Older, locally cached Game Center: its existing controls still keep one host and public screen.
    const doc=gameFrame.contentDocument, target=key===null?doc?.getElementById('home-nav'):doc?.querySelector('[data-launch="'+key+'"]');
    target?.click();
  }catch{ /* The Game Center's own controls remain usable. */ }
}
function selectWorkspace(id,section){
  selected=id;
  if(id==='manager'){if(section&&allManagerSections.has(section))managerSection=section;else managerSection='dashboard';}
  const isAdmin=id==='admin',isManager=id==='manager',isBooth=id==='photobooth',isMusic=id==='music',isGame=Object.hasOwn(gameKeys,id);
  const isConnected=isManager&&managerConnected.has(managerSection);
  frame.hidden=!(isAdmin||isConnected);managerFrame.hidden=!isManager||isConnected;gameFrame.hidden=!isGame;boothFrame.hidden=!isBooth;musicFrame.hidden=!isMusic;workspaceBar.hidden=!isAdmin;
  if(isManager&&!isConnected){
    pendingManagerLocal=managerSection;
    if(!managerStarted){managerStarted=true;managerFrame.src=new URL('manager.html?v=4',location.href).href;}else sendManagerLocal();
  }
  if(isAdmin||isConnected)sendAdminWorkspace();
  workspace.setAttribute('aria-label',isAdmin?'Administration DJ ICE':isManager?'DJ ICE Manager':isBooth?'Administration Photobooth':isMusic?'Demandes musicales':'DJ ICE Game Center');
  if(isMusic){if(!musicStarted){musicStarted=true;musicFrame.src=new URL('music.html?v=1',location.href).href;}if(location.hash!=='#music')history.replaceState(null,'','#music');}else if(location.hash==='#music')history.replaceState(null,'',location.pathname+location.search);
  if(isBooth){
    if(!boothStarted){boothStarted=true;boothFrame.src=boothURL(BOOTH_RELEASE,navigator.onLine);}else checkBoothUpdate(true);
    if(location.hash!=='#photobooth')history.replaceState(null,'','#photobooth');
  }else if(location.hash==='#photobooth')history.replaceState(null,'',location.pathname+location.search);
  if(isManager){const h=managerHash(managerSection);if(location.hash!==h)history.replaceState(null,'',h);}else if(sectionFromHash())history.replaceState(null,'',location.pathname+location.search);
  if(isGame){
    nextGame=id;
    if(!gameStarted){gameStarted=true;gameFrame.src=center+'?launcher=1&v=vinyl2';}
    else applyGameSelection();
  }
  refreshGameControls();render();
}
gameFrame.addEventListener('load',()=>{if(gameStarted){gameReady=true;applyGameSelection();refreshGameControls();}});
window.addEventListener('message',e=>{
  if(!gameReady||e.origin!==location.origin||e.source!==gameFrame.contentWindow||e.data?.type!=='DJICE_LAUNCHER_GAME')return;
  const key=e.data.game;if(key!==null&&!Object.values(gameKeys).includes(key))return;
  nextGame=gameId(key);
  if(Object.hasOwn(gameKeys,selected)&&selected!==nextGame){selected=nextGame;render();}
  refreshGameControls();
});

function remember(id){if(apps.some(a=>a.id===id))write('last',id);}
function render(){
  const q=normalized(search.value.trim());
  let count=0;
  Object.values(groups).forEach(group=>group.replaceChildren());
  apps.filter(item=>!q||normalized(item.name+' '+item.desc+' '+labels[item.category]).includes(q)).forEach(item=>{
    count++;
    const row=document.createElement('div');row.className='app-nav-row';row.style.setProperty('--accent',item.accent);
    const link=document.createElement('a');link.className='nav-item app-nav-link';link.href=item.id==='admin'?'../admin.html':item.id==='photobooth'?'#photobooth':item.id==='manager'?'#manager':item.id==='music'?'#music':item.url;link.dataset.open=item.id;
    link.title=item.name+" — "+item.desc;
    if(inWorkspace(item.id)){
      link.setAttribute('aria-label',item.name);
      if(item.id===selected){link.classList.add('active');link.setAttribute('aria-current','page');}
    }else{link.target='_blank';link.rel='noopener noreferrer';link.setAttribute('aria-label','Ouvrir '+item.name+' dans un nouvel onglet');}
    const icon=document.createElement('span');icon.className='nav-icon';icon.innerHTML=svg(item.icon);
    const name=document.createElement('span');name.className='app-name';name.textContent=item.name;
    link.append(icon,name);row.append(link);
    const fav=document.createElement('button');fav.className='favorite nav-favorite';fav.type='button';fav.innerHTML=svg('star');fav.dataset.favorite=item.id;
    fav.setAttribute('aria-label',(favorites.has(item.id)?'Retirer des favoris : ':'Ajouter aux favoris : ')+item.name);
    fav.title=favorites.has(item.id)?'Retirer des favoris':'Ajouter aux favoris';fav.setAttribute('aria-pressed',String(favorites.has(item.id)));
    row.append(fav);groups[item.category].append(row);
  });
  for(const [category,group] of Object.entries(groups))document.getElementById(category+'-group').hidden=!group.childElementCount;
  empty.hidden=count!==0;
}
document.addEventListener('click',e=>{
  const fav=e.target.closest('[data-favorite]');
  if(fav){const id=fav.dataset.favorite;if(favorites.has(id))favorites.delete(id);else favorites.add(id);write('favorites',[...favorites]);render();document.querySelector('[data-favorite="'+id+'"]')?.focus();return;}
  const open=e.target.closest('[data-open]');if(!open)return;
  remember(open.dataset.open);
  if(inWorkspace(open.dataset.open)&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&e.button===0){
    // Keep both the administration and the current game mounted when switching views.
    e.preventDefault();selectWorkspace(open.dataset.open);
    document.querySelector('[data-open="'+open.dataset.open+'"]')?.focus();
  }
});
search.addEventListener('input',render);
document.addEventListener('keydown',e=>{
  if(window.DJICE_NOTIFICATIONS_ONLY)return;
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA/.test(e.target.tagName)&&!e.target.isContentEditable){
    e.preventDefault();if(compactSidebar())setSidebarCollapsed(false);search.focus();
  }else if(e.key==='Escape'&&document.activeElement===search){search.value='';render()}
});
let frameLoaded=false;
if(!window.DJICE_NOTIFICATIONS_ONLY){
  frame.addEventListener('load',()=>{
    frameLoaded=true;
    sendAdminWorkspace();
    workspaceStatus.textContent=navigator.onLine?'':'Hors connexion — l’administration nécessite Internet.';
  });
  frame.src='../admin.html?launcher=1&v=manager10';
}
function connection(){const connected=navigator.onLine;document.getElementById('connection-dot').classList.toggle('offline',!connected);document.getElementById('connection-text').textContent=connected?'Connecté à Internet':'Hors connexion';document.getElementById('connection-text').parentElement?.setAttribute('title',connected?'Connecté à Internet':'Hors connexion');workspaceStatus.textContent=connected?(frameLoaded?'':'Chargement de l’administration…'):'Hors connexion — l’administration nécessite Internet.';}
window.addEventListener('online',connection);window.addEventListener('offline',connection);connection();
let prompt=null;const install=document.getElementById('install'),dialog=document.getElementById('install-dialog');
function installed(){return window.matchMedia('(display-mode: standalone)').matches||window.matchMedia('(display-mode: window-controls-overlay)').matches}
function updateInstall(){if(installed()){install.hidden=true;return;}install.hidden=false;}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;updateInstall()});
window.addEventListener('appinstalled',()=>{prompt=null;install.hidden=true;dialog.close()});
install.addEventListener('click',async()=>{if(prompt){const event=prompt;prompt=null;try{await event.prompt();await event.userChoice;updateInstall();return}catch{}}dialog.showModal()});
document.getElementById('close-dialog').onclick=document.getElementById('dialog-ok').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
updateInstall();render();
if(!window.DJICE_NOTIFICATIONS_ONLY&&location.hash==='#music')selectWorkspace('music');
if(!window.DJICE_NOTIFICATIONS_ONLY&&location.hash==='#photobooth')selectWorkspace('photobooth');
if(!window.DJICE_NOTIFICATIONS_ONLY&&sectionFromHash())selectWorkspace('manager',sectionFromHash());
window.addEventListener('hashchange',()=>{if(!window.DJICE_NOTIFICATIONS_ONLY&&location.hash==='#music'&&selected!=='music')selectWorkspace('music');if(!window.DJICE_NOTIFICATIONS_ONLY&&location.hash==='#photobooth'&&selected!=='photobooth')selectWorkspace('photobooth');if(!window.DJICE_NOTIFICATIONS_ONLY&&sectionFromHash()&&(selected!=='manager'||managerSection!==sectionFromHash()))selectWorkspace('manager',sectionFromHash());});
if(sidebarToggle&&!window.DJICE_NOTIFICATIONS_ONLY)setSidebarCollapsed(read('sidebar-collapsed',false)===true,false);
if('serviceWorker'in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{if(navigator.onLine)reg.update().catch(()=>{});}).catch(()=>{}));}
})();









