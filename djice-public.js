'use strict';
const byId = id => document.getElementById(id);
let legacyDates = null, newCalendar = null, newCalendarReady = false, newCalendarFailed = false;
let currentMonth = new Date().getMonth(), currentYear = new Date().getFullYear();
function legacyList(v) {
  return Object.values(v || {}).filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d));
}
function renderCalendar() {
  const status=byId('calendar-status'), grid=byId('calendar-days');
  const usingNew = newCalendarReady && newCalendar && newCalendar.initialized === true;
  const dates = usingNew ? Object.keys(newCalendar.dates || {}).filter(k => newCalendar.dates[k] === true) : legacyDates;
  const unknown = dates === null || (window.djiceConfigured() && (!newCalendarReady || newCalendarFailed));
  const title = new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric'}).format(new Date(currentYear,currentMonth,1));
  byId('calendar-month-year').textContent = title[0].toUpperCase()+title.slice(1);
  status.textContent = unknown ? 'Disponibilités non confirmées. Contactez-nous pour vérifier votre date.' : 'Sélectionnez un mois pour consulter les dates. Toute réservation doit être confirmée par DJ ICE.';
  grid.replaceChildren();
  const offset=(new Date(currentYear,currentMonth,1).getDay()+6)%7;
  for(let i=0;i<offset;i++){const cell=document.createElement('div');cell.className='cal-day empty';grid.append(cell);}
  for(let day=1;day<=new Date(currentYear,currentMonth+1,0).getDate();day++){
    const key=[currentYear,String(currentMonth+1).padStart(2,'0'),String(day).padStart(2,'0')].join('-');
    const cell=document.createElement('div');
    cell.className='cal-day '+(unknown?'unknown':dates.includes(key)?'booked':'available');
    cell.textContent=day;grid.append(cell);
  }
}
function changeMonth(direction){
  const next=new Date(currentYear,currentMonth+direction,1);
  currentYear=next.getFullYear();currentMonth=next.getMonth();renderCalendar();
}
function rows(value){return Object.entries(value||{}).filter(([,v])=>v&&typeof v==='object').sort((a,b)=>(b[1].createdAt||0)-(a[1].createdAt||0));}
function renderPhotos(data){
  const items=rows(data).filter(([,v])=>typeof v.title==='string' && typeof v.image==='string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.image));
  const grid=byId('djice-gallery-grid');grid.replaceChildren();
  for(const [,v] of items){
    const card=document.createElement('article');card.className='gallery-card public-photo';
    const img=document.createElement('img');img.src=v.image;img.alt=v.title;img.loading='lazy';
    const copy=document.createElement('div');copy.className='gallery-copy';
    const title=document.createElement('h3');title.textContent=v.title;copy.append(title);card.append(img,copy);grid.append(card);
  }
  byId('gallery-status').hidden=items.length>0;
  byId('gallery-status').textContent='Les photos de nos prestations seront bientôt disponibles.';
}
function renderReviews(data){
  const items=rows(data).filter(([,v])=>Number.isInteger(v.rating)&&v.rating>=1&&v.rating<=5&&typeof v.name==='string'&&typeof v.text==='string');
  const grid=byId('djice-reviews-wrap');grid.replaceChildren();
  for(const [,v] of items){
    const card=document.createElement('article');card.className='review-card';
    const stars=document.createElement('div');stars.className='review-stars';stars.textContent='★'.repeat(v.rating)+'☆'.repeat(5-v.rating);stars.setAttribute('aria-label',v.rating+' sur 5');
    const name=document.createElement('h3');name.textContent=v.name;
    const quote=document.createElement('p');quote.textContent='« '+v.text+' »';card.append(stars,name,quote);grid.append(card);
  }
  byId('reviews-status').hidden=items.length>0;
  byId('reviews-status').textContent='Les avis de nos clients seront bientôt disponibles.';
}
renderCalendar();
try {
  const old = firebase.initializeApp({databaseURL:window.djiceLegacyURL},'legacy');
  old.database().ref('bookedDates').on('value',snap=>{legacyDates=legacyList(snap.val());renderCalendar();},()=>{legacyDates=null;renderCalendar();});
  if (window.djiceConfigured()){
    const db=firebase.initializeApp(window.DJICE_FIREBASE,'djice').database();
    db.ref('photos').on('value',s=>renderPhotos(s.val()),()=>{byId('gallery-status').hidden=false;byId('gallery-status').textContent='Galerie momentanément indisponible.';});
    db.ref('reviews').on('value',s=>renderReviews(s.val()),()=>{byId('reviews-status').hidden=false;byId('reviews-status').textContent='Avis momentanément indisponibles.';});
    db.ref('calendar').on('value',s=>{newCalendar=s.val();newCalendarReady=true;newCalendarFailed=false;renderCalendar();},()=>{newCalendarFailed=true;renderCalendar();});
  }
} catch(err){ console.warn('Connexion DJ ICE indisponible.');newCalendarFailed=true;renderCalendar(); }
