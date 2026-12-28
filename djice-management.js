/* Public offers management and reservation date range helper. */
window.DJICE_MANAGEMENT=(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const defs={offers:{path:'offers',title:'title',fields:['title','price','details'],limit:30}};
  let api=null,items={},ready={},editing={},generation=0;
  function reset(type){
    editing[type]=null;
    $(type+'-form').reset();
    document.querySelector('[data-cancel="'+type+'"]').hidden=true;
    $(type+'-form').querySelector('button[type=submit]').textContent='Publier la formule';
  }
  function range(start,end){
    end=end||start;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end))return null;
    const a=Date.parse(start+'T00:00:00Z'),b=Date.parse(end+'T00:00:00Z');
    if(!Number.isFinite(a)||!Number.isFinite(b)||new Date(a).toISOString().slice(0,10)!==start||new Date(b).toISOString().slice(0,10)!==end||b<a||b-a>30*86400000)return null;
    return Array.from({length:1+(b-a)/86400000},(_,i)=>new Date(a+i*86400000).toISOString().slice(0,10));
  }
  function describe(type,v){return DJICE_SITE.formatPrice(v.price)+'\n'+v.details;}
  function render(type){
    const list=$(type+'-list');list.replaceChildren();
    if(!ready[type])return;
    const search=($(type+'-search')?.value||'').trim().toLocaleLowerCase('fr');
    const filtered=items[type].filter(([,v])=>!search||(v[defs[type].title]+' '+describe(type,v)).toLocaleLowerCase('fr').includes(search));
    if(!filtered.length){const p=document.createElement('p');p.textContent=search?'Aucun résultat.':'Aucun élément enregistré.';list.append(p);}
    for(const [id,v] of filtered){
      const row=document.createElement('div');row.className='item';
      const copy=document.createElement('div');copy.className='copy';
      const title=document.createElement('strong');title.textContent=v[defs[type].title];
      const details=document.createElement('p');details.textContent=describe(type,v);copy.append(title,details);
      const modify=document.createElement('button');modify.type='button';modify.className='secondary';modify.textContent='Modifier';
      modify.onclick=()=>{if(!api)return;editing[type]=id;for(const f of defs[type].fields)$(type+'-form').elements[f].value=v[f]??'';document.querySelector('[data-cancel="'+type+'"]').hidden=false;$(type+'-form').querySelector('button[type=submit]').textContent='Enregistrer la modification';$(type+'-form').elements[defs[type].title].focus();};
      const del=document.createElement('button');del.type='button';del.className='danger';del.textContent='Supprimer';
      del.onclick=async()=>{if(!api||!confirm('Supprimer définitivement cet élément ?'))return;const local=api,session=generation;del.disabled=true;try{local.requireAdmin();await local.db.ref(defs[type].path).child(id).remove();if(session===generation){if(editing[type]===id)reset(type);local.status('Suppression synchronisée.');}}catch(e){if(session===generation)local.showError(e);}finally{del.disabled=false;}};
      row.append(copy,modify,del);list.append(row);
    }
  }
  function detach(){
    generation++;api=null;items={};ready={};
    for(const type of Object.keys(defs)){reset(type);$(type+'-list').replaceChildren();$(type+'-fields').disabled=true;$(type+'-info').textContent='Chargement…';if($(type+'-search'))$(type+'-search').value='';}
  }
  function connect(hooks){
    api=hooks;const session=generation;
    for(const [type,def] of Object.entries(defs)){
      hooks.listen(hooks.db.ref(def.path),snap=>{if(session!==generation)return;items[type]=hooks.sorted(snap.val());ready[type]=true;$(type+'-fields').disabled=false;$(type+'-info').textContent=items[type].length+' élément(s) synchronisé(s).';render(type);},()=>{if(session!==generation)return;ready[type]=false;items[type]=[];reset(type);$(type+'-fields').disabled=true;$(type+'-info').textContent='Accès indisponible : vérifiez la connexion et les règles Firebase.';render(type);});
    }
  }
  function bind(bindForm,selectPanel){
    document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>selectPanel(b.dataset.open));
    for(const [type,def] of Object.entries(defs)){
      document.querySelector('[data-cancel="'+type+'"]').onclick=()=>reset(type);
      $(type+'-search')?.addEventListener('input',()=>render(type));
      bindForm(type+'-form',async()=>{
        if(!api||!ready[type])throw Error('Not ready');
        const local=api,session=generation,form=$(type+'-form'),id=editing[type],old=items[type].find(([k])=>k===id)?.[1];
        if(id&&!old){local.status('Cet élément a été supprimé. Annulez puis recommencez.');return;}
        if(!id&&items[type].length>=def.limit){local.status('Limite de '+def.limit+' éléments atteinte.');return;}
        const data={};
        for(const f of def.fields){const field=form.elements[f];data[f]=field.type==='number'?Number(field.value):field.value.trim();}
        if(!data[def.title]||(!data.details)){local.status('Vérifiez les champs renseignés.');return;}
        data.createdAt=old?.createdAt??firebase.database.ServerValue.TIMESTAMP;
        local.requireAdmin();
        const ref=local.db.ref(def.path);
        if(id)await ref.child(id).set(data);else await ref.push(data);
        if(session===generation){reset(type);local.status('Formule publiée et synchronisée.');}
      });
    }
  }
  return {bind,connect,detach,range};
})();
