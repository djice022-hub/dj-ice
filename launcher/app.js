'use strict';
(()=>{
const icons={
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
 {id:'admin',name:'Administration DJ ICE',category:'management',desc:'Gérer les devis, réservations, plannings et contenus du site.',url:root+'dj-ice/admin.html',icon:'admin',accent:'#e9c780'},
 {id:'website',name:'Site internet',category:'management',desc:'Ouvrir ton site vitrine et vérifier ce que voient tes clients.',url:root+'dj-ice/',icon:'globe',accent:'#c9b6eb'},
 {id:'planning',name:'Planning de soirée',category:'management',desc:'Préparer le déroulement et les moments importants des événements.',url:root+'Planning-de-Soir-e/',icon:'calendar',accent:'#9bcfaf'},
 {id:'photobooth',name:'Photobooth',category:'animation',desc:'Lancer la borne photo et retrouver les réglages de la prestation.',url:root+'photobooth-dj-ice/',icon:'camera',accent:'#e4a5c7'},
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
let filter='all',last=read('last',null);const search=document.getElementById('search'),grid=document.getElementById('apps'),empty=document.getElementById('empty');
const labels={all:'Toutes les applications',management:'Gestion',animation:'Animations',favorites:'Favoris'};
function remember(id){if(apps.some(a=>a.id===id)){last=id;write('last',id);quick();}}
function quick(){const item=apps.find(x=>x.id===last)||apps[0];const link=document.getElementById('quick-link');link.href=item.url;link.dataset.open=item.id;document.getElementById('quick-text').textContent=last&&apps.some(x=>x.id===last)?'Reprendre : '+item.name:'Ouvrir mon administration';}
const normalized=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
function render(){
 const q=normalized(search.value.trim());
 const items=apps.filter(a=>(filter==='all'||filter==='favorites'&&favorites.has(a.id)||a.category===filter)&&(!q||normalized(a.name+' '+a.desc+' '+labels[a.category]).includes(q)));
 document.querySelectorAll('[data-filter]').forEach(btn=>{const selected=btn.dataset.filter===filter;btn.classList.toggle('active',selected);btn.setAttribute('aria-pressed',String(selected));});
 document.getElementById('section-title').textContent=labels[filter];
 document.getElementById('result-count').textContent=items.length+' application'+(items.length!==1?'s':'')+(q?' trouvée'+(items.length!==1?'s':''):'');
 document.getElementById('total-count').textContent=apps.length;document.getElementById('favorites-count').textContent=favorites.size;
 grid.replaceChildren();
 items.forEach(item=>{
   const card=document.createElement('article');card.className='app-card';card.style.setProperty('--accent',item.accent);
   const top=document.createElement('div');top.className='card-top';
   const ic=document.createElement('div');ic.className='app-icon';ic.innerHTML=svg(item.icon);
   const fav=document.createElement('button');fav.className='favorite';fav.type='button';fav.innerHTML=svg('star');fav.dataset.favorite=item.id;fav.setAttribute('aria-label',(favorites.has(item.id)?'Retirer des favoris : ':'Ajouter aux favoris : ')+item.name);fav.title=favorites.has(item.id)?'Retirer des favoris':'Ajouter aux favoris';fav.setAttribute('aria-pressed',String(favorites.has(item.id)));
   top.append(ic,fav);
   const body=document.createElement('div');body.className='card-body';const title=document.createElement('h3');title.textContent=item.name;const desc=document.createElement('p');desc.textContent=item.desc;body.append(title,desc);
   const link=document.createElement('a');link.className='open-app';link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';link.dataset.open=item.id;link.setAttribute('aria-label','Ouvrir '+item.name+' dans un nouvel onglet');link.innerHTML='Ouvrir '+svg('arrow');
   card.append(top,body,link);grid.append(card);
 });
 empty.hidden=items.length!==0;
 document.getElementById('empty-title').textContent=filter==='favorites'&&!q?'Aucun favori':'Aucun résultat';
 document.getElementById('empty-text').textContent=filter==='favorites'&&!q?'Clique sur l’étoile d’une application pour l’ajouter ici.':'Essaie une autre recherche ou affiche toutes les applications.';
}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-filter]');
 if(button){filter=button.dataset.filter;render();return;}
 const fav=e.target.closest('[data-favorite]');
 if(fav){const id=fav.dataset.favorite;if(favorites.has(id))favorites.delete(id);else favorites.add(id);write('favorites',[...favorites]);render();const next=grid.querySelector('[data-favorite="'+id+'"]');if(next)next.focus();return;}
 const open=e.target.closest('[data-open]');if(open)remember(open.dataset.open);
});
search.addEventListener('input',render);
document.getElementById('clear').addEventListener('click',()=>{filter='all';search.value='';render();search.focus()});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA/.test(e.target.tagName)){e.preventDefault();search.focus()}else if(e.key==='Escape'&&document.activeElement===search){search.value='';render()}});
function connection(){const connected=navigator.onLine;document.getElementById('connection-dot').classList.toggle('offline',!connected);document.getElementById('connection-text').textContent=connected?'Connecté à Internet':'Hors connexion';}
window.addEventListener('online',connection);window.addEventListener('offline',connection);connection();
let prompt=null;const install=document.getElementById('install'),dialog=document.getElementById('install-dialog');
function installed(){return window.matchMedia('(display-mode: standalone)').matches||window.matchMedia('(display-mode: window-controls-overlay)').matches}
function updateInstall(){if(installed()){install.hidden=true;return;}install.hidden=false;}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;updateInstall()});
window.addEventListener('appinstalled',()=>{prompt=null;install.hidden=true;dialog.close()});
install.addEventListener('click',async()=>{if(prompt){const event=prompt;prompt=null;try{await event.prompt();await event.userChoice;updateInstall();return}catch{}}dialog.showModal()});
document.getElementById('close-dialog').onclick=document.getElementById('dialog-ok').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
updateInstall();quick();render();
if('serviceWorker'in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{}));}
})();

