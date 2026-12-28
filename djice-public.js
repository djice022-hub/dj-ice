'use strict';
const byId=id=>document.getElementById(id);
const ds=window.DJICE_SITE;
let settings={...ds.defaults}, legacyDates=null, newCalendar=null, newCalendarReady=false,newCalendarFailed=false;
const now=new Date();
let currentMonth=now.getMonth(), currentYear=now.getFullYear(),selectedDate='';
let photoCount=0,videoCount=0,photosReady=false,videosReady=false,photosError=false,videosError=false;
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const today=dateKey(now);
const prettyDate=key=>new Intl.DateTimeFormat('fr-FR',{dateStyle:'long'}).format(new Date(key+'T12:00:00'));
function datesState(){
  const modern=newCalendarReady&&newCalendar?.initialized===true;
  const dates=modern?Object.keys(newCalendar.dates||{}).filter(k=>newCalendar.dates[k]===true):legacyDates;
  return {dates:dates||[],ready:dates!==null&&newCalendarReady&&!newCalendarFailed};
}
function dateWarning(){
  const date=byId('event-date').value,status=byId('form-date-status'),state=datesState();
  let message='';
  if(date&&date<today)message='Choisissez une date à venir.';
  else if(date&&state.ready&&state.dates.includes(date))message='Cette date est indiquée comme réservée. Contactez DJ ICE pour vérifier.';
  else if(date&&!state.ready)message='Disponibilité non confirmée. DJ ICE vous répondra après vérification.';
  status.textContent=message;status.hidden=!message;
}
function renderCalendar(){
  const state=datesState(),grid=byId('calendar-days');
  const current=new Date(currentYear,currentMonth,1);
  byId('calendar-month-year').textContent=new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric'}).format(current);
  byId('calendar-status').textContent=state.ready?'Sélectionnez une date disponible pour préparer votre devis.':'Disponibilités non confirmées. Contactez DJ ICE pour vérifier votre date.';
  byId('prev-month').disabled=currentYear===now.getFullYear()&&currentMonth===now.getMonth();
  byId('next-month').disabled=currentYear>=now.getFullYear()+5&&currentMonth===11;
  if(selectedDate&&(!state.ready||state.dates.includes(selectedDate)||selectedDate<today)){
    if(byId('event-date').value===selectedDate)byId('event-date').value='';
    selectedDate='';
  }
  byId('selected-date-box').hidden=!selectedDate;
  if(selectedDate)byId('selected-date-label').textContent='Date choisie : '+prettyDate(selectedDate);
  grid.replaceChildren();
  const offset=(current.getDay()+6)%7;
  for(let i=0;i<offset;i++){const c=document.createElement('span');c.className='cal-day empty';c.setAttribute('aria-hidden','true');grid.append(c);}
  for(let day=1;day<=new Date(currentYear,currentMonth+1,0).getDate();day++){
    const key=dateKey(new Date(currentYear,currentMonth,day));const b=document.createElement('button');b.type='button';
    const category=key<today?'past':!state.ready?'unknown':state.dates.includes(key)?'booked':'available';
    b.className='cal-day '+category+(key===selectedDate?' selected':'');b.disabled=category!=='available';
    b.textContent=day;b.setAttribute('aria-label',prettyDate(key)+' — '+({past:'passé',unknown:'non confirmé',booked:'réservé',available:'disponible'}[category]));
    if(category==='available'){b.setAttribute('aria-pressed',String(key===selectedDate));b.addEventListener('click',()=>{selectedDate=key;byId('event-date').value=key;renderCalendar();grid.querySelector('[aria-pressed="true"]')?.focus();});}
    grid.append(b);
  }dateWarning();
}
function moveMonth(delta){const n=new Date(currentYear,currentMonth+delta,1);currentYear=n.getFullYear();currentMonth=n.getMonth();renderCalendar();}
function rows(value){return Object.entries(value||{}).filter(([,v])=>v&&typeof v==='object').sort((a,b)=>(b[1].createdAt||0)-(a[1].createdAt||0));}
function mediaStatus(){
  const el=byId('gallery-status');
  el.hidden=photoCount+videoCount>0;
  el.textContent=(photosError||videosError)&&photosReady&&videosReady?'Galerie momentanément indisponible en partie.':photosReady&&videosReady?'Les photos et vidéos de nos prestations seront bientôt disponibles.':'Chargement de la galerie…';
}
function renderPhotos(data){
  const items=rows(data).filter(([,v])=>typeof v.title==='string'&&typeof v.image==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.image));
  photoCount=items.length;photosReady=true;photosError=false;
  const grid=byId('djice-gallery-grid');grid.replaceChildren();
  for(const [,v] of items){
    const card=document.createElement('article');card.className='media-card';
    const b=document.createElement('button');b.type='button';b.className='photo-button';b.setAttribute('aria-label','Agrandir : '+v.title);
    const img=document.createElement('img');img.src=v.image;img.alt=v.title;img.loading='lazy';img.decoding='async';b.append(img);
    b.addEventListener('click',()=>{byId('photo-large').src=v.image;byId('photo-large').alt=v.title;byId('photo-caption').textContent=v.title;byId('photo-dialog').showModal();});
    const title=document.createElement('h3');title.textContent=v.title;card.append(b,title);grid.append(card);
  }mediaStatus();
}
function renderVideos(data){
  const items=rows(data).filter(([,v])=>typeof v.title==='string'&&typeof v.youtubeId==='string'&&/^[A-Za-z0-9_-]{11}$/.test(v.youtubeId));
  videoCount=items.length;videosReady=true;videosError=false;
  const grid=byId('djice-video-grid');grid.replaceChildren();
  for(const [,v] of items){
    const card=document.createElement('article');card.className='media-card video-card';
    const mark=document.createElement('span');mark.className='video-mark';mark.textContent='▶';mark.setAttribute('aria-hidden','true');
    const title=document.createElement('h3');title.textContent=v.title;
    const link=document.createElement('a');link.className='button button-outline';link.href='https://www.youtube.com/watch?v='+v.youtubeId;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Voir sur YouTube ↗';link.setAttribute('aria-label','Voir '+v.title+' sur YouTube (nouvel onglet)');
    card.append(mark,title,link);grid.append(card);
  }mediaStatus();
}
function renderReviews(data){
  const items=rows(data).filter(([,v])=>Number.isInteger(v.rating)&&v.rating>=1&&v.rating<=5&&typeof v.name==='string'&&typeof v.text==='string');
  const grid=byId('djice-reviews-wrap');grid.replaceChildren();
  for(const [,v] of items){
    const card=document.createElement('article');card.className='review-card';
    const stars=document.createElement('div');stars.className='review-stars';stars.textContent='★'.repeat(v.rating)+'☆'.repeat(5-v.rating);stars.setAttribute('aria-label',v.rating+' sur 5');
    const name=document.createElement('h3');name.textContent=v.name;
    const quote=document.createElement('p');quote.textContent='« '+v.text+' »';card.append(stars,name,quote);grid.append(card);
  }byId('reviews-status').hidden=items.length>0;byId('reviews-status').textContent='Les avis de nos clients seront bientôt disponibles.';
}
function applySettings(raw){
  settings=ds.normalize(raw);
  for(const key of ['headline','headlineAccent','subtitle','intro','name1','name2','promotion','zoneTitle','zoneDescription'])byId(key).textContent=settings[key];
  for(const n of [1,2]){
    byId('price'+n).textContent=ds.formatPrice(settings['price'+n]);
    const list=byId('details'+n);list.replaceChildren();
    for(const text of settings['details'+n].split('\n').map(s=>s.trim()).filter(Boolean)){const li=document.createElement('li');li.textContent=text;list.append(li);}
    const option=document.querySelector('[data-option="'+n+'"]');option.textContent=settings['name'+n]+' – '+ds.formatPrice(settings['price'+n]);option.value=option.textContent;
  }
  const cities=[...new Set(settings.zoneCities.split(/\r?\n/).map(s=>s.trim()).filter(Boolean))];
  const zone=byId('zoneCities');zone.replaceChildren();
  for(const city of cities){const span=document.createElement('span');span.textContent=city;zone.append(span);}
  zone.hidden=!cities.length;
  try{const script=byId('business-schema');const schema=JSON.parse(script.textContent);schema.areaServed=cities.map(name=>({'@type':'AdministrativeArea',name}));script.textContent=JSON.stringify(schema);}catch{}
  byId('promotion-box').hidden=!settings.promotion.trim();
  for(const [section,key] of Object.entries({galerie:'showGallery',avis:'showReviews',materiel:'showEquipment',styles:'showStyles',disponibilites:'showCalendar'})){
    byId(section).hidden=!settings[key];document.querySelectorAll('[data-nav-for="'+section+'"]').forEach(el=>el.hidden=!settings[key]);
  }
  const phone=byId('public-phone'),email=byId('public-email');phone.hidden=!settings.phone;email.hidden=!settings.email;
  phone.textContent=settings.phone;phone.href='tel:'+settings.phone.replace(/[^+0-9]/g,'');
  email.textContent=settings.email;email.href='mailto:'+encodeURIComponent(settings.email).replace(/%40/g,'@');
  byId('contact-methods').hidden=!settings.phone&&!settings.email;
}
const menu=byId('menu-toggle'),links=byId('nav-links');
function closeMenu(){links.classList.remove('open');menu.setAttribute('aria-expanded','false');}
menu.addEventListener('click',()=>{const open=links.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));});
links.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
byId('prev-month').addEventListener('click',()=>moveMonth(-1));byId('next-month').addEventListener('click',()=>moveMonth(1));
byId('event-date').min=today;byId('event-date').addEventListener('change',()=>{const v=byId('event-date').value;const state=datesState();selectedDate=state.ready&&v>=today&&!state.dates.includes(v)?v:'';renderCalendar();});
document.querySelectorAll('[data-plan]').forEach(a=>a.addEventListener('click',()=>{const option=document.querySelector('[data-option="'+a.dataset.plan+'"]');option.selected=true;}));
byId('photo-close').addEventListener('click',()=>byId('photo-dialog').close());
byId('photo-dialog').addEventListener('click',e=>{if(e.target===byId('photo-dialog'))e.currentTarget.close();});
applySettings(null);renderCalendar();
try{
  if(!window.djiceConfigured())throw Error('Configuration indisponible');
  const db=firebase.initializeApp(window.DJICE_FIREBASE,'djice').database();
  db.ref('bookedDates').on('value',s=>{legacyDates=Object.values(s.val()||{}).filter(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d));renderCalendar();},()=>{legacyDates=null;renderCalendar();});
  db.ref('calendar').on('value',s=>{newCalendar=s.val();newCalendarReady=true;newCalendarFailed=false;renderCalendar();},()=>{newCalendarFailed=true;renderCalendar();});
  db.ref('photos').on('value',s=>renderPhotos(s.val()),()=>{photosError=photosReady=true;mediaStatus();});
  db.ref('videos').on('value',s=>renderVideos(s.val()),()=>{videosError=videosReady=true;mediaStatus();});
  db.ref('reviews').on('value',s=>renderReviews(s.val()),()=>{byId('reviews-status').hidden=false;byId('reviews-status').textContent='Avis momentanément indisponibles.';});
  db.ref('siteSettings').on('value',s=>applySettings(s.val()),()=>{/* Retain the complete built-in business data if unavailable. */});
}catch(e){console.warn('Connexion DJ ICE indisponible.');newCalendarFailed=true;renderCalendar();}
