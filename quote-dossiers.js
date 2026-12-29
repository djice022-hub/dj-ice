'use strict';
window.DJICE_DOSSIERS=(()=>{
  const checks={contrat:'Contrat vérifié / signé',acompte:'Acompte vérifié',materiel:'Matériel préparé',son:'Sonorisation testée',lumieres:'Éclairage testé',photobooth:'Photobooth prêt (si prévu)',musique:'Playlist et consignes vérifiées',horaires:'Horaires confirmés avec le client',transport:'Transport et installation organisés'};
  const slots={devis:'Devis PDF',contrat:'Contrat PDF',acompte:'Justificatif / acompte PDF',autre:'Autre document PDF'};
  const MAX=2097152;
  let hooks=null,ready=false,records={},mounted=null,epoch=0,busy=false;
  const drafts=new Map(),opened=new Map();
  const text=(tag,value,cls)=>{const n=document.createElement(tag);n.textContent=String(value??'');if(cls)n.className=cls;return n;};
  const button=(label,css,fn)=>{const b=text('button',label,css);b.type='button';b.onclick=fn;return b;};
  const tell=message=>hooks?.status(message);
  const timestamp=()=>firebase.database.ServerValue.TIMESTAMP;
  function historyPatch(id,action,update){
    if(!hooks||!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw Error('Dossier indisponible');
    const key=hooks.db.ref('quoteDossiers').child(id).child('history').push().key;
    if(!key)throw Error('Historique indisponible');
    update['quoteDossiers/'+id+'/history/'+key]={action:String(action).slice(0,120),at:timestamp()};
    return update;
  }
  function draftFor(id){
    if(drafts.has(id))return drafts.get(id);
    const stored=records[id]||{};
    const value={notes:typeof stored.notes==='string'?stored.notes:'',checklist:Object.fromEntries(Object.keys(checks).map(key=>[key,stored.checklist?.[key]===true])),dirty:false};
    drafts.set(id,value);return value;
  }
  function setOpen(id,key,value){const state=opened.get(id)||{};state[key]=value;opened.set(id,state);}
  function section(id,key,title,openByDefault=false){
    const d=text('details','','dossier-section'),s=text('summary',title);
    d.open=opened.get(id)?.[key]??openByDefault;d.append(s);d.addEventListener('toggle',()=>setOpen(id,key,d.open));return d;
  }
  function refresh(){if(mounted?.node?.isConnected!==false&&mounted?.node)paint(mounted.id,mounted.node);}
  function saveFile(blob,name){
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  function safeName(name){return String(name||'document.pdf').replace(/[\\/\u0000-\u001f\u007f]/g,'_').slice(0,146).replace(/\.pdf$/i,'')+'.pdf';}
  function isPDF(bytes){return bytes.length>5&&bytes[0]===37&&bytes[1]===80&&bytes[2]===68&&bytes[3]===70&&bytes[4]===45;}
  function encode(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);}
  function decode(value){const s=atob(value),bytes=new Uint8Array(s.length);for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);return bytes;}
  async function savePreparation(id){
    const token=epoch,h=hooks,d=draftFor(id);
    if(busy||!ready||!d.dirty)return;
    const notes=d.notes.slice(0,5000),checklist={...d.checklist};busy=true;
    try{h.requireAdmin();const update={['quoteDossiers/'+id+'/notes']:notes,['quoteDossiers/'+id+'/checklist']:checklist};historyPatch(id,'Checklist et notes de préparation enregistrées',update);await h.db.ref().update(update);
      if(token===epoch){const latest=drafts.get(id);if(latest&&latest.notes===notes&&JSON.stringify(latest.checklist)===JSON.stringify(checklist))drafts.delete(id);tell('Préparation enregistrée.');refresh();}
    }catch(e){if(token===epoch)h.showError(e);}finally{busy=false;}
  }
  async function upload(id,slot,file){
    if(busy||!ready||!file||!Object.hasOwn(slots,slot))return;
    if(!/\.pdf$/i.test(file.name)||file.size<=0||file.size>MAX){tell('Choisissez un PDF de 2 Mo maximum.');return;}
    if(records[id]?.documents?.[slot]&&!confirm('Remplacer définitivement ce document PDF ?'))return;
    const token=epoch,h=hooks;busy=true;
    try{h.requireAdmin();const bytes=new Uint8Array(await file.arrayBuffer());if(!isPDF(bytes)||bytes.length>MAX){tell('Ce fichier ne possède pas un en-tête PDF valide.');return;}if(token!==epoch)return;
      const update={['quoteFiles/'+id+'/'+slot]:encode(bytes),['quoteDossiers/'+id+'/documents/'+slot]:{name:safeName(file.name),size:bytes.length,at:timestamp()}};
      historyPatch(id,slots[slot]+' ajouté / remplacé',update);h.requireAdmin();await h.db.ref().update(update);if(token===epoch)tell('Document PDF enregistré dans le dossier privé.');
    }catch(e){if(token===epoch)h.showError(e);}finally{busy=false;}
  }
  async function download(id,slot){
    if(busy||!ready)return;const token=epoch,h=hooks,meta=records[id]?.documents?.[slot];if(!meta)return;
    busy=true;try{h.requireAdmin();const data=(await h.db.ref('quoteFiles').child(id).child(slot).once('value')).val();if(token!==epoch)return;if(typeof data!=='string')throw Error('Fichier absent');
      const bytes=decode(data);if(!isPDF(bytes)||bytes.length!==meta.size||bytes.length>MAX)throw Error('Document invalide');saveFile(new Blob([bytes],{type:'application/pdf'}),safeName(meta.name));tell('Document téléchargé.');
    }catch(e){if(token===epoch)h.showError(e);}finally{busy=false;}
  }
  async function remove(id,slot){
    if(busy||!ready||!confirm('Supprimer définitivement ce PDF du dossier ?'))return;
    const token=epoch,h=hooks;busy=true;
    try{h.requireAdmin();const update={['quoteFiles/'+id+'/'+slot]:null,['quoteDossiers/'+id+'/documents/'+slot]:null};historyPatch(id,slots[slot]+' supprimé',update);await h.db.ref().update(update);if(token===epoch)tell('Document supprimé.');}
    catch(e){if(token===epoch)h.showError(e);}finally{busy=false;}
  }
  function paint(id,container){
    container.replaceChildren();container.append(text('h3','Dossier événement'));
    if(!ready){container.append(text('p','Dossier privé indisponible ou en cours de chargement.'));return;}
    const stored=records[id]||{},draft=draftFor(id);
    // Keep unsaved notes and checklist state if another part of the dossier refreshes.
    if(!draft.dirty){draft.notes=typeof stored.notes==='string'?stored.notes:'';draft.checklist=Object.fromEntries(Object.keys(checks).map(key=>[key,stored.checklist?.[key]===true]));}
    const docs=section(id,'documents','Documents PDF',true);
    docs.append(text('p','Un fichier par catégorie, 2 Mo maximum. Les PDF sont réservés à l’administration.','small'));
    for(const [slot,label] of Object.entries(slots)){
      const row=text('div','','dossier-file'),meta=stored.documents?.[slot],heading=text('div','','dossier-file-head');heading.append(text('strong',label),text('small',meta?meta.name+' · '+Math.ceil(meta.size/1024)+' Ko':'Aucun document'));row.append(heading);
      if(meta){const actions=text('div','','form-actions');actions.append(button('Télécharger','secondary',()=>download(id,slot)),button('Supprimer','danger',()=>remove(id,slot)));row.append(actions);}
      const file=document.createElement('input');file.type='file';file.accept='application/pdf,.pdf';file.setAttribute('aria-label','Choisir '+label);
      const uploadButton=button(meta?'Remplacer':'Ajouter','secondary',()=>upload(id,slot,file.files?.[0]));uploadButton.disabled=true;file.onchange=()=>{uploadButton.disabled=!file.files?.length;};
      const controls=text('div','','dossier-upload');controls.append(file,uploadButton);row.append(controls);docs.append(row);
    }
    const prep=section(id,'prep','Checklist et notes privées',true),progress=text('p','','dossier-progress'),grid=text('div','','dossier-checklist');
    const count=()=>{const n=Object.values(draft.checklist).filter(Boolean).length;progress.textContent=n+' / '+Object.keys(checks).length+' points préparés';};
    count();prep.append(progress);
    const save=button('Enregistrer la préparation','secondary',()=>savePreparation(id));save.disabled=!draft.dirty;
    const change=()=>{draft.dirty=true;save.disabled=false;count();};
    for(const [key,label] of Object.entries(checks)){const lab=text('label','','dossier-check'),input=document.createElement('input');input.type='checkbox';input.checked=draft.checklist[key];input.onchange=()=>{draft.checklist[key]=input.checked;change();};lab.append(input,text('span',label));grid.append(lab);}
    prep.append(grid);const notesLabel=text('label','Notes privées DJ');const notes=document.createElement('textarea');notes.rows=4;notes.maxLength=5000;notes.placeholder='Matériel, préparation, contacts professionnels, consignes…';notes.value=draft.notes;notes.oninput=()=>{draft.notes=notes.value;change();};notesLabel.append(notes);prep.append(notesLabel,save);
    const history=section(id,'history','Historique des actions'),entries=Object.entries(stored.history||{}).sort((a,b)=>(b[1]?.at||0)-(a[1]?.at||0));
    if(!entries.length)history.append(text('p','Les nouvelles actions seront affichées ici.','small'));
    else for(const [,e] of entries.slice(0,100)){const r=text('div','','dossier-history-row');r.append(text('strong',e.action),text('small',Number.isFinite(e.at)?new Date(e.at).toLocaleString('fr-FR'):'En cours de synchronisation'));history.append(r);}
    if(entries.length>100)history.append(text('p','Les 100 dernières actions sont affichées. L’ensemble est inclus dans la sauvegarde.','small'));
    container.append(docs,prep,history);
  }
  function render(id){const container=text('section','','quote-subpanel dossier');mounted={id,node:container};paint(id,container);return container;}
  function detach(){epoch++;hooks=null;records={};ready=false;mounted=null;drafts.clear();opened.clear();busy=false;}
  function connect(h){hooks=h;const token=++epoch;ready=false;h.listen(h.db.ref('quoteDossiers'),snap=>{if(token!==epoch)return;records=snap.val()||{};ready=true;refresh();},()=>{if(token!==epoch)return;records={};ready=false;refresh();});}
  return {connect,detach,render,historyPatch,ready:()=>ready};
})();
