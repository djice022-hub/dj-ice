'use strict';
window.DJICE_QUOTES=(()=>{
  const $=id=>document.getElementById(id);
  const statuses={nouveau:'Nouvelle',en_cours:'En cours',envoye:'Devis envoyé',accepte:'Acceptée',refuse:'Refusée'};
  let hooks=null,items=[],selected='',ready=false,epoch=0;
  const text=(tag,value,cls)=>{const n=document.createElement(tag);n.textContent=String(value??'');if(cls)n.className=cls;return n;};
  const button=(label,cls,fn)=>{const b=text('button',label,cls);b.type='button';b.onclick=fn;return b;};
  const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value.split('-').reverse().join('/'):'—';
  const dateReceived=value=>Number.isFinite(value)?new Date(value).toLocaleString('fr-FR'):'—';
  const normalized=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function render(){
    const list=$('quote-list'),detail=$('quote-detail');
    list.replaceChildren();detail.replaceChildren();
    $('quote-tab-count').textContent=ready&&items.filter(([,v])=>v.status==='nouveau').length?' · '+items.filter(([,v])=>v.status==='nouveau').length:'';
    for(const s of ['nouveau','en_cours','envoye','accepte','refuse'])$('quote-count-'+s).textContent=ready?items.filter(([,v])=>v.status===s).length:'—';
    if(!ready){detail.append(text('p','Les demandes apparaîtront après connexion.'));return;}
    const filter=$('quote-filter').value,q=normalized($('quote-search').value.trim());
    const visible=items.filter(([,v])=>(!filter||v.status===filter)&&(!q||normalized([v.name,v.phone,v.email,v.date,date(v.date),v.place,v.formula,v.eventType].join(' ')).includes(q)));
    if(!visible.length)list.append(text('p',items.length?'Aucune demande correspondante.':'Aucune demande reçue.','quote-empty'));
    for(const [id,v] of visible){
      const b=button('', 'quote-row'+(selected===id?' active':''),()=>{selected=id;render();});
      const a=text('div','');a.append(text('strong',v.name||'Demande'),text('small',date(v.date)+' · '+(v.eventType||'Événement')),text('small',v.place||'Lieu non précisé'));
      b.append(a,text('span',statuses[v.status]||'Nouvelle','quote-pill'));list.append(b);
    }
    const record=visible.find(([id])=>id===selected);
    if(!record){detail.append(text('h3','Détail de la demande'),text('p','Sélectionnez une demande pour préparer votre devis.'));return;}
    const [id,v]=record;
    detail.append(text('h3',v.name||'Demande de devis'),text('p','Reçue le '+dateReceived(v.createdAt)));
    const fields=[['Nom et prénom',v.name],['Téléphone',v.phone],['Adresse e-mail',v.email],['Type d’événement',v.eventType],['Formule souhaitée',v.formula],['Date de l’événement',date(v.date)],['Ville / lieu',v.place],['Adresse de facturation',v.billingAddress],['Heure de début',v.start],['Heure de fin',v.end],['Nombre d’invités',v.guests],['Précisions / demandes particulières',v.message]];
    const dl=text('dl','','quote-fields');for(const [label,value] of fields)dl.append(text('dt',label),text('dd',value||'Non renseigné'));detail.append(dl);
    const label=text('label','Statut');const select=document.createElement('select');
    for(const [value,title] of Object.entries(statuses)){const o=text('option',title);o.value=value;select.append(o);}select.value=v.status||'nouveau';label.append(select);detail.append(label);
    const actions=text('div','','form-actions');
    const change=button('Enregistrer le statut','',async()=>{const token=epoch;change.disabled=true;try{hooks.requireAdmin();await hooks.db.ref('quoteRequests').child(id).child('status').set(select.value);if(token===epoch)hooks.status('Statut de la demande enregistré.');}catch(e){if(token===epoch)hooks?.showError(e);}finally{change.disabled=false;}});
    actions.append(change);
    if(typeof v.phone==='string'&&/^[+0-9 .()/-]{3,35}$/.test(v.phone)){const a=text('a','Appeler','action-link');a.href='tel:'+v.phone.replace(/[^+0-9]/g,'');actions.append(a);}
    if(typeof v.email==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)){const a=text('a','Répondre par e-mail','action-link');a.href='mailto:'+encodeURIComponent(v.email)+'?subject='+encodeURIComponent('Votre demande de devis DJ ICE');actions.append(a);}
    const copy=button('Copier les informations','secondary',async()=>{try{await navigator.clipboard.writeText(fields.map(([k,val])=>k+' : '+(val||'Non renseigné')).join('\n'));hooks?.status('Informations copiées.');}catch{hooks?.status('Copie impossible dans ce navigateur.');}});actions.append(copy);
    const del=button('Supprimer définitivement','danger',async()=>{if(!confirm('Supprimer définitivement cette demande de devis ? Cette action est irréversible.'))return;const token=epoch;del.disabled=true;try{hooks.requireAdmin();await hooks.db.ref('quoteRequests').child(id).remove();if(token===epoch){selected='';hooks.status('Demande supprimée.');}}catch(e){if(token===epoch)hooks?.showError(e);}finally{del.disabled=false;}});
    actions.append(del);detail.append(actions);
  }
  function bind(){ $('quote-search').addEventListener('input',render);$('quote-filter').addEventListener('change',render); }
  function detach(){epoch++;hooks=null;items=[];selected='';ready=false;$('quote-search').value='';$('quote-filter').value='';$('quote-info').textContent='Connexion requise.';render();}
  function connect(h){hooks=h;const token=++epoch;ready=false;$('quote-info').textContent='Chargement des demandes…';render();
    h.listen(h.db.ref('quoteRequests'),snap=>{if(token!==epoch)return;items=Object.entries(snap.val()||{}).filter(([,v])=>v&&typeof v==='object'&&typeof v.name==='string').sort((a,b)=>(b[1].createdAt||0)-(a[1].createdAt||0));ready=true;$('quote-info').textContent=items.length+' demande(s) reçue(s) en ligne.';render();},()=>{if(token!==epoch)return;ready=false;items=[];selected='';$('quote-info').textContent='Demandes indisponibles : vérifiez la connexion et les règles Firebase.';render();});
  }
  return {bind,detach,connect};
})();
