'use strict';
(()=>{
  const form=document.querySelector('.contact-form');
  const notice=document.getElementById('quote-submit-status');
  const planning=document.getElementById('quote-planning-link');
  const fallback=document.getElementById('quote-email-fallback');
  if(!form||!notice||!fallback)return;
  const submit=form.querySelector('button[type="submit"]');
  let busy=false;
  const tell=(text)=>{notice.hidden=false;notice.textContent=text;};
  const get=(name)=>String(new FormData(form).get(name)||'').trim();
  const timeout=(promise,ms)=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('timeout')),ms);
    Promise.resolve(promise).then(value=>{clearTimeout(timer);resolve(value);},err=>{clearTimeout(timer);reject(err);});
  });
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(busy)return;
    const payload={name:get('Nom et Prénom'),phone:get('Téléphone'),email:get('Email'),eventType:get("Type d'événement"),formula:get('Formule'),date:get("Date de l'événement"),place:get('Lieu de la salle'),billingAddress:get('Adresse de facturation'),start:get('Heure de début'),end:get('Heure de fin'),guests:get('Nombre d’invités'),message:get('Message et précisions')};
    if(!payload.name||!payload.phone||!payload.email||!payload.date||!payload.formula){tell('Complétez les informations obligatoires.');return;}
    busy=true;submit.disabled=true;fallback.hidden=true;if(planning)planning.hidden=true;tell('Envoi sécurisé de votre demande…');
    let waitingTimer=null;
    try{
      if(!window.djiceConfigured?.()||typeof firebase==='undefined')throw Error('configuration');
      const app=firebase.apps.find(a=>a.name==='djice-quotes')||firebase.initializeApp(window.DJICE_FIREBASE,'djice-quotes');
      const auth=app.auth();
      await timeout(auth.setPersistence(firebase.auth.Auth.Persistence.NONE),12000);
      let user=auth.currentUser;
      if(!user?.isAnonymous)user=(await timeout(auth.signInAnonymously(),15000)).user;
      const requestRef=app.database().ref('quoteRequests').child(user.uid);
      waitingTimer=setTimeout(()=>tell('Envoi toujours en cours. Gardez cette page ouverte jusqu’à la confirmation.'),20000);
      await requestRef.set({...payload,ownerUid:user.uid,status:'nouveau',createdAt:firebase.database.ServerValue.TIMESTAMP});
      clearTimeout(waitingTimer);
      form.reset();
      tell('Votre demande a bien été transmise à DJ ICE. Vous serez contacté pour préparer votre devis.');
      if(planning)planning.hidden=false;
      await auth.signOut().catch(()=>{});
    }catch(error){
      tell('L’envoi direct n’a pas abouti. Réessayez ou utilisez l’envoi de secours par e-mail.');
      fallback.hidden=false;
    }finally{clearTimeout(waitingTimer);busy=false;submit.disabled=false;}
  });
  fallback.addEventListener('click',()=>{
    if(busy||!form.reportValidity())return;
    if(confirm('Envoyer la demande par e-mail via le service de secours ?'))HTMLFormElement.prototype.submit.call(form);
  });
})();
