'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const dialog=$('notify-dialog'), status=$('notify-status'), form=$('notify-login');
  const mobile=window.DJICE_NOTIFICATIONS_ONLY===true;
  let settings=null;
  if(mobile){
    const panel=$('notify-panel'), controls=$('notify-controls');
    $('mobile-notification-panel').append(panel);
    settings=document.createElement('details');settings.className='notification-settings';settings.id='notification-settings';
    const summary=document.createElement('summary');summary.textContent='Connexion et notifications';
    settings.append(summary,controls);panel.append(settings);
    settings.open=true;
  }
  const activate=$('notify-enable'), disable=$('notify-disable'), test=$('notify-test');
  const config=window.DJICE_FIREBASE;
  const vapid='BLjMPecNCfr7YlKRXoL9GafOWa7n213fcw5Lmh0oXGMrnjYILWRCd7x-M9Bp8rLah7PPkL7Buwth4n27fbTV-fA';
  const sdk='https://www.gstatic.com/firebasejs/13.5.1/';
  let api, loading, authorized=false, device=null, busy=false, subscribed=false;
  const key='djice-launcher:notification-device';
  const readId=()=>{try{return localStorage.getItem(key)}catch{return null}};
  const setId=id=>{try{localStorage.setItem(key,id);return localStorage.getItem(key)===id}catch{return false}};
  const tell=(text)=>{status.textContent=text};
  window.DJICE_INBOX_SESSION={get:()=>authorized?api:null,notifyPlanning:async()=>{if(mobile&&authorized&&subscribed&&api?.reg&&typeof Notification!=='undefined'&&Notification.permission==='granted')await show(api.reg,'planning');}};
  function render(){
    form.hidden=authorized;$('notify-logout').hidden=!authorized;activate.hidden=!authorized;disable.hidden=!authorized;test.hidden=!authorized;
    activate.disabled=busy||!api?.messaging;disable.disabled=busy||!device;test.disabled=busy||!device||typeof Notification==='undefined'||Notification.permission!=='granted';
    $('notify-signin').disabled=busy;
    if(mobile)window.dispatchEvent(new Event('djice:admin-session'));
  }
  async function load(){
    if(loading)return loading;
    if(api)return api;
    if(!loading)loading=(async()=>{
      const [a,u,d]=await Promise.all(['firebase-app.js','firebase-auth.js','firebase-database.js'].map(x=>import(sdk+x)));
      const app=a.initializeApp(config,'launcher-notifications');
      const auth=u.initializeAuth(app,{persistence:mobile?[u.browserLocalPersistence,u.inMemoryPersistence]:u.inMemoryPersistence});
      const db=d.getDatabase(app);
      api={...u,...d,auth,db,messaging:null,reg:null};
      await auth.authStateReady();
      if(mobile&&auth.currentUser){try{const admin=(await d.get(d.ref(db,'adminUid'))).val();if(admin!==auth.currentUser.uid)throw Error('Accès administrateur requis.');authorized=true;if(settings)settings.open=false;}catch{await u.signOut(auth).catch(()=>{});authorized=false;}}
      try{if('serviceWorker'in navigator&&'Notification'in window&&'PushManager'in window){const m=await import(sdk+'firebase-messaging.js');if(await m.isSupported()){const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./'});if(!reg.active)await navigator.serviceWorker.ready;const messaging=m.getMessaging(app);Object.assign(api,m,{messaging,reg});m.onMessage(messaging,p=>{const type=p.data?.kind;if(['quote','planning','test'].includes(type))show(reg,type).catch(()=>{});});}}}catch{}
      u.onAuthStateChanged(auth,user=>{if(authorized&&!user){authorized=false;device=null;render();}});
      render();if(authorized)refresh().catch(error);return api;
    })().catch(e=>{loading=null;throw e;});
    return loading;
  }
  function show(reg,type){
    const labels={quote:['Nouvelle demande de devis','Un client vient de t’envoyer une demande de devis.'],planning:['Nouveau planning reçu','Un client vient de transmettre son planning de soirée.'],test:['DJ ICE — Notification de test','Les notifications DJ ICE fonctionnent sur cet appareil.']};
    const [title,body]=labels[type];return reg.showNotification(title,{body,icon:'./icon-192.png',badge:'./notification-badge.png',tag:'djice-'+type,data:{kind:type}});
  }
  function deviceRef(a){const id=readId();return id?a.ref(a.db,'launcherNotifications/devices/'+id):null;}
  async function refresh(){
    if(!authorized)return;const a=await load(),ref=deviceRef(a);
    device=ref?(await a.get(ref)).val():null;
    const service=(await a.get(a.ref(a.db,'launcherNotifications/service'))).val();
    const online=service&&Date.now()-service.lastCheck<20*60*1000;
    subscribed=!!device&&typeof Notification!=='undefined'&&Notification.permission==='granted';
    tell((subscribed?'Cet appareil est inscrit aux notifications.':device?'Notifications bloquées par le navigateur.':'Aucune notification activée sur cet appareil.')+' '+(online?'Service de suivi opérationnel lors de sa dernière vérification.':'Service de suivi non vérifié ou en attente de configuration.'));
    render();
  }
  function error(e){tell(e?.code==='auth/invalid-credential'||e?.code==='auth/wrong-password'?'Adresse e-mail ou mot de passe incorrect.':e?.code==='PERMISSION_DENIED'||e?.code==='permission-denied'?'Accès réservé à l’administrateur DJ ICE. Si ton compte est correct, vérifie les règles Firebase.':'Impossible de terminer l’action. '+(String(e?.message||'').includes('Notifications')?' '+e.message:'Vérifie Internet, les autorisations du navigateur et la configuration Firebase.'));}
  async function operation(fn){if(busy)return;busy=true;render();try{await fn()}catch(e){error(e)}finally{busy=false;render();}}
  $('notify-open').addEventListener('click',()=>{dialog.showModal();if(authorized)operation(refresh);else tell('Connecte-toi avec le compte de l’Administration DJ ICE.');});
  $('notify-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  form.addEventListener('submit',e=>{e.preventDefault();operation(async()=>{
    tell('Connexion sécurisée…');const a=await load();
    if(mobile)await a.setPersistence(a.auth,$('notify-remember').checked?a.browserLocalPersistence:a.inMemoryPersistence);
    const user=(await a.signInWithEmailAndPassword(a.auth,$('notify-email').value.trim(),$('notify-password').value)).user;
    $('notify-password').value='';
    try{const admin=(await a.get(a.ref(a.db,'adminUid'))).val();if(admin!==user.uid)throw Error('Accès administrateur requis.');}
    catch(e){await a.signOut(a.auth);throw e;}
    authorized=true;render();await refresh();
  }).finally(()=>{$('notify-password').value='';});});
  activate.addEventListener('click',()=>operation(async()=>{
    if(!authorized)throw Error('Connexion requise.');
    if(!api?.messaging)throw Error('Notifications indisponibles sur ce navigateur.');
    if(Notification.permission!=='granted'){
      const permission=await Notification.requestPermission();
      if(permission!=='granted'){tell('Autorisation refusée. Active les notifications de DJ ICE dans les réglages de Chrome ou Android, puis réessaie.');return;}
    }
    tell('Inscription de cet appareil…');const a=await load();
    let id=readId();if(!id){id=crypto.randomUUID();if(!setId(id))throw Error('Le stockage local est indisponible.');}
    const token=await a.getToken(a.messaging,{vapidKey:vapid,serviceWorkerRegistration:a.reg});
    if(!token)throw Error('Aucun jeton de notification.');
    await a.set(a.ref(a.db,'launcherNotifications/devices/'+id),{token,updatedAt:a.serverTimestamp()});
    await refresh();
  }));
  disable.addEventListener('click',()=>operation(async()=>{
    if(!authorized)return;const a=await load(),ref=deviceRef(a);
    if(ref)await a.remove(ref);
    try{await a.deleteToken(a.messaging);}catch{}
    device=null;subscribed=false;await refresh();tell('Notifications désactivées pour cet appareil.');
  }));
  test.addEventListener('click',()=>operation(async()=>{
    if(!authorized||!device)return;const a=await load();await a.update(deviceRef(a),{testRequestedAt:a.serverTimestamp()});
    tell('Test demandé. Le serveur l’enverra à sa prochaine vérification (environ cinq minutes), s’il est actif.');
  }));
  $('notify-logout').addEventListener('click',()=>operation(async()=>{
    authorized=false;device=null;render();if(api)await api.signOut(api.auth);tell('Déconnecté. Les notifications déjà activées restent actives sur cet appareil.');
  }));
  // A phone already registered keeps receiving alerts after the admin session closes.
  // Local permission is not a claim that the remote registration has been verified.
  async function mobileStatus(){
    if(!mobile||authorized)return;
    const permission=typeof Notification==='undefined'?'unsupported':Notification.permission;
    if(permission==='unsupported'){tell('Ce navigateur ne prend pas en charge les notifications.');return;}
    if(permission==='denied'){tell('Notifications bloquées. Autorise-les dans les réglages Android ou Chrome.');return;}
    if(permission==='granted'&&readId()){
      try{
        const reg=await navigator.serviceWorker.getRegistration('./');
        const push=reg&&await reg.pushManager.getSubscription();
        if(push){
          tell('Notifications autorisées sur cet appareil. Tu peux fermer l’application et continuer à recevoir les alertes.');
          settings.open=false;
        }else tell('Autorisation accordée. Connecte-toi pour vérifier ou réactiver cet appareil.');
      }catch{tell('Connecte-toi pour vérifier ton inscription.');}
    }else tell('Connecte-toi une première fois pour activer les notifications.');
  }
  // Load the foreground message handler even without an admin login on the phone.
  // The token and subscription are left untouched.
  if(mobile){
    mobileStatus();
    const start=()=>{if(navigator.onLine)load().catch(()=>{});};
    start();window.addEventListener('online',start);
  }
  render();
})();


