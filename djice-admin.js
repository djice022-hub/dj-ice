'use strict';
const $=id=>document.getElementById(id);
let app,auth,db,authorized=false,connectionReady=false,calendar=null,oldDates=null;
let listeners=[],sessionGeneration=0,photosReady=false,reviewsReady=false,photoCount=0,reviewCount=0;
function status(message){$('status').hidden=!message;$('status').textContent=message||'';}
function showError(err){console.error(err?.code||'DJICE operation error');status("Action impossible. Vérifiez la connexion et les droits administrateur, puis réessayez.");}
function requireAdmin(){if(!authorized||!auth?.currentUser||!connectionReady)throw Error('Not connected');}
function detach(){for(const [r,cb] of listeners)r.off('value',cb);listeners=[];authorized=false;connectionReady=false;photosReady=reviewsReady=false;calendar=null;oldDates=null;$('dashboard').hidden=true;$('login').hidden=false;for(const id of ['photo-list','review-list','date-list'])$(id).replaceChildren();}
function listen(ref,cb){ref.on('value',cb,showError);listeners.push([ref,cb]);}
function makeRow(container,heading,detail,onDelete,image){
  const row=document.createElement('div');row.className='item';
  if(image&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image)){const img=document.createElement('img');img.src=image;img.alt=heading;row.append(img);}
  const copy=document.createElement('div');copy.className='copy';const title=document.createElement('strong');title.textContent=heading;copy.append(title);
  if(detail){const p=document.createElement('p');p.textContent=detail;copy.append(p);}
  const b=document.createElement('button');b.type='button';b.className='danger';b.textContent='Supprimer';
  b.addEventListener('click',async()=>{if(!confirm('Supprimer cet élément du site ?'))return;b.disabled=true;try{requireAdmin();await onDelete();status('Suppression synchronisée.');}catch(e){showError(e);}finally{b.disabled=false;}});row.append(copy,b);container.append(row);
}
function sorted(v){return Object.entries(v||{}).filter(([,x])=>x&&typeof x==='object').sort((a,b)=>(b[1].createdAt||0)-(a[1].createdAt||0));}
function publishList(type,snap){
  const entries=sorted(snap.val()),isPhoto=type==='photos',list=$(isPhoto?'photo-list':'review-list');
  if(isPhoto){photoCount=entries.length;photosReady=true;}else{reviewCount=entries.length;reviewsReady=true;}
  list.replaceChildren();
  if(!entries.length){const p=document.createElement('p');p.textContent=isPhoto?'Aucune photo publiée.':'Aucun avis publié.';list.append(p);}
  for(const [id,v] of entries){makeRow(list,isPhoto?v.title:v.name,isPhoto?'':v.rating+'/5 — '+v.text,()=>db.ref(type).child(id).remove(),isPhoto?v.image:null);}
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
    for(const d of dates)makeRow(list,d,'',()=>db.ref('calendar/dates').child(d).remove());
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
  await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
  $('login-form').addEventListener('submit',async e=>{
    e.preventDefault();const b=$('login-button');b.disabled=true;status('Connexion…');
    try{await auth.signInWithEmailAndPassword($('email').value.trim(),$('password').value);$('password').value='';}
    catch(err){status('Connexion refusée. Vérifiez votre adresse e-mail et votre mot de passe.');}
    finally{b.disabled=false;}
  });
  $('logout').addEventListener('click',async()=>{try{await auth.signOut();status('Vous êtes déconnecté.');}catch(e){showError(e);}});
  auth.onAuthStateChanged(async user=>{
    const generation=++sessionGeneration;detach();
    if(!user)return;
    try{
      const s=await db.ref('adminUid').once('value');
      if(generation!==sessionGeneration)return;
      if(s.val()!==user.uid)throw Error('Not administrator');
      authorized=true;$('login').hidden=true;$('dashboard').hidden=false;status('Connexion administrateur réussie.');
      listen(db.ref('.info/connected'),s=>{connectionReady=s.val()===true;if(!connectionReady)status('Connexion interrompue. Les modifications sont indisponibles.');});
      listen(db.ref('photos'),s=>publishList('photos',s));
      listen(db.ref('reviews'),s=>publishList('reviews',s));
      listen(db.ref('calendar'),s=>{calendar=s.val();renderCalendar();});
      try{
        const legacy=(firebase.apps.find(a=>a.name==='legacy')||firebase.initializeApp({databaseURL:window.djiceLegacyURL},'legacy')).database();
        const snap=await legacy.ref('bookedDates').once('value');
        if(generation===sessionGeneration){oldDates=[...new Set(Object.values(snap.val()||{}).filter(x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)))];renderCalendar();}
      }catch{if(generation===sessionGeneration){oldDates=null;renderCalendar();}}
    }catch(err){if(generation!==sessionGeneration)return;status('Accès refusé : ce compte n’est pas administrateur ou les règles Firebase ne sont pas prêtes.');await auth.signOut().catch(()=>{});}
  });
  bindForm('photo-form',async()=>{
    if(!photosReady)throw Error('Not loaded');
    if(photoCount>=30){status('Maximum de 30 photos. Supprimez une photo pour en ajouter une autre.');return;}
    const file=$('photo').files[0],title=$('title').value.trim();if(!file||!title)return;
    let image;try{image=await resize(file);}catch(e){status(e.message);return;}
    requireAdmin();await db.ref('photos').push({title,image,createdAt:firebase.database.ServerValue.TIMESTAMP});$('photo-form').reset();status('Photo publiée et synchronisée.');
  });
  bindForm('review-form',async()=>{
    if(!reviewsReady)throw Error('Not loaded');
    if(reviewCount>=100){status('Maximum de 100 avis.');return;}
    const name=$('name').value.trim(),text=$('review').value.trim(),rating=Number($('rating').value);
    if(!name||!text||!Number.isInteger(rating)||rating<1||rating>5){status('Renseignez un avis complet et une note valide.');return;}
    await db.ref('reviews').push({name,text,rating,createdAt:firebase.database.ServerValue.TIMESTAMP});$('review-form').reset();status('Avis publié et synchronisé.');
  });
  $('import-calendar').addEventListener('click',()=>initializeCalendar(true));$('new-calendar').addEventListener('click',()=>initializeCalendar(false));
  bindForm('calendar-form',async()=>{const date=$('date').value;if(calendar?.initialized!==true||!/^\d{4}-\d{2}-\d{2}$/.test(date))return;await db.ref('calendar/dates').child(date).set(true);$('calendar-form').reset();status('Date réservée, calendrier synchronisé.');});
}
start().catch(showError);
