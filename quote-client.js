'use strict';
(()=>{
  const form=document.querySelector('.contact-form');
  const notice=document.getElementById('quote-submit-status');
  const planning=document.getElementById('quote-planning-link');
  const submit=form?.querySelector('button[type="submit"]');
  if(!form||!notice||!submit)return;
  let busy=false, pending=null;
  const tell=(text)=>{notice.hidden=false;notice.textContent=text;};
  const get=(data,name)=>String(data.get(name)||'').trim();
  const fail=(code)=>Object.assign(new Error(code),{code});
  const config=window.DJICE_FIREBASE;
  async function request(url,options,ms=20000){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),ms);
    try{return await fetch(url,{...options,signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});}
    finally{clearTimeout(timer);}
  }
  async function authenticate(){
    const response=await request('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key='+encodeURIComponent(config.apiKey),{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({returnSecureToken:true})
    });
    const data=await response.json();
    if(!response.ok||!data.localId||!data.idToken)throw fail('auth-'+(data.error?.message?.split(' ')[0]||response.status));
    return {uid:data.localId,token:data.idToken};
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(busy||!form.reportValidity())return;
    if(!window.djiceConfigured?.()){tell('Le service de devis est indisponible. Rechargez la page puis réessayez.');return;}
    const data=new FormData(form);
    const payload={name:get(data,'Nom et Prénom'),phone:get(data,'Téléphone'),email:get(data,'Email'),eventType:get(data,"Type d'événement"),formula:get(data,'Formule'),date:get(data,"Date de l'événement"),place:get(data,'Lieu de la salle'),billingAddress:get(data,'Adresse de facturation'),start:get(data,'Heure de début'),end:get(data,'Heure de fin'),guests:get(data,'Nombre d’invités'),message:get(data,'Message et précisions')};
    if(!payload.name||!payload.phone||!payload.email||!payload.date||!payload.formula||!payload.eventType){tell('Complétez les informations obligatoires.');return;}
    busy=true;submit.disabled=true;if(planning)planning.hidden=true;
    tell('Envoi sécurisé de votre demande…');
    let writing=false;
    try{
      // Keep the same request ID when retrying an unconfirmed write, rather than creating duplicate quotes.
      if(!pending)pending={...await authenticate(),uncertain:false};
      const url=config.databaseURL.replace(/\/$/,'')+'/quoteRequests/'+encodeURIComponent(pending.uid)+'.json?auth='+encodeURIComponent(pending.token);
      writing=true;
      const response=await request(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,ownerUid:pending.uid,status:'nouveau',createdAt:{'.sv':'timestamp'}})},30000);
      writing=false;
      if(!response.ok){
        if(pending.uncertain&&(response.status===401||response.status===403)){
          tell('L’envoi précédent n’a pas pu être confirmé. Il a peut-être déjà été reçu : contactez DJ ICE avant de soumettre une nouvelle demande.');
          return;
        }
        throw fail('database-'+response.status);
      }
      pending=null;
      form.reset();
      tell('Votre demande a bien été enregistrée dans l’espace privé de DJ ICE. Vous serez contacté pour préparer votre devis.');
      if(planning)planning.hidden=false;
    }catch(error){
      if(writing&&pending)pending.uncertain=true;
      else if(!pending?.uncertain)pending=null;
      const code=error.code||'connexion';
      console.warn('DJ ICE – devis :',code);
      if(pending?.uncertain)tell('La confirmation de l’envoi n’a pas été reçue. Vérifiez Internet et réessayez sans quitter cette page.');
      else tell('Votre demande n’a pas été envoyée. Vos informations restent dans le formulaire. Vérifiez Internet et réessayez. Si cela persiste, contactez DJ ICE. (Code : '+code+')');
    }finally{busy=false;submit.disabled=false;}
  });
  if(window.djiceConfigured?.()){notice.hidden=true;submit.disabled=false;}
  else tell('Le service de devis est indisponible. Rechargez la page pour réessayer.');
})();
