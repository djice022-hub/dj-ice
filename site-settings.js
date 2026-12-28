/* Public business data only. Passwords and administrator identifiers never belong here. */
(() => {
  'use strict';
  const sections=Object.freeze({"prestations": "Formules", "about-section": "Présentation", "materiel": "Matériel", "galerie": "Galerie", "disponibilites": "Disponibilités", "styles": "Styles musicaux", "avis": "Avis clients", "reservation": "Déroulement de la réservation", "secteur": "Zone d’intervention", "contrat": "Contrat et planning", "faq": "Questions fréquentes", "contact": "Contact"});
  const defaults = Object.freeze({
    heroEyebrow: "DJ & animation événementielle · Douai",
    servicesTitle: "Une soirée à votre image.",
    aboutTitle: "À propos de DJ ICE.",
    equipmentTitle: "Son, lumière & souvenirs.",
    galleryTitle: "Dans l'univers DJ ICE.",
    calendarTitle: "Votre date est-elle disponible ?",
    stylesTitle: "Toutes les générations.",
    reviewsTitle: "Les mots de nos clients.",
    stepsTitle: "Votre soirée, en trois étapes.",
    contractTitle: "Contrat & planning.",
    faqTitle: "Tout savoir avant votre soirée.",
    contactTitle: "Faisons de votre événement un souvenir inoubliable.",
    formTitle: "Demande de devis",
    quoteButton: "Demander un devis",
    servicesButton: "Découvrir les formules",
    planButton: "Demander cette formule",
    dateButton: "Demander un devis pour cette date",
    pdfButton: "Voir le contrat PDF",
    planningButton: "Préparer mon planning",
    promoButton: "En savoir plus",
    submitButton: "Envoyer ma demande de devis",
    navServices: "Prestations",
    navGallery: "Galerie",
    navCalendar: "Disponibilités",
    navReviews: "Avis",
    navContact: "Contact",
    sectionOrder: "prestations,about-section,materiel,galerie,disponibilites,styles,avis,reservation,secteur,contrat,faq,contact",
    headline: 'La bande-son de', headlineAccent: 'vos plus beaux moments.',
    subtitle: 'Mariage, anniversaire ou soirée privée : une ambiance musicale pensée autour de vous et de vos invités.',
    intro: "Des grands classiques des années 80, 90 et 2000 aux hits d’aujourd’hui, DJ ICE vous accompagne pour créer une soirée qui vous ressemble, avec une playlist personnalisée et une animation adaptée à votre événement.",
    name1: 'Formule 1 jour', name2: 'Formule 2 jours', price1: 400, price2: 800,
    details1: "Prestation complète sur 1 jour\nSonorisation, éclairage & photobooth\nAnimation musicale sur mesure\nSoirée dansante jusqu’à la fin\nPlaylists personnalisées",
    details2: "Prestation complète sur 2 jours\nSonorisation, éclairage & photobooth\nAnimation musicale sur mesure\nSoirée dansante jusqu’à la fin\nPlaylists personnalisées",
    zoneTitle: 'DJ à Douai et aux alentours.',
    zoneDescription: "Je me déplace directement sur le lieu de votre événement avec le matériel de sonorisation et d'éclairage nécessaire.",
    zoneCities: 'Courchelettes\nFérin\nDouai\nCorbehem\nLambres-lez-Douai\nVitry-en-Artois\nBiache-Saint-Vaast\nPelves\nRœux',
    phone: '', email: '', promotion: '', showGallery:true, showReviews:true,
    showEquipment:true, showStyles:true, showCalendar:true, hideBase1:false, hideBase2:false, showFaq:true, theme:"gold", aboutText:"", whatsapp:"", googleProfile:"", legalText:"", privacyText:""
  });
  const limits = {heroEyebrow:100,servicesTitle:100,aboutTitle:100,equipmentTitle:100,galleryTitle:100,calendarTitle:100,stylesTitle:100,reviewsTitle:100,stepsTitle:100,contractTitle:100,faqTitle:100,contactTitle:100,formTitle:100,quoteButton:50,servicesButton:50,planButton:50,dateButton:50,pdfButton:50,planningButton:50,promoButton:50,submitButton:50,navServices:24,navGallery:24,navCalendar:24,navReviews:24,navContact:24,sectionOrder:180,headline:70,headlineAccent:90,subtitle:220,intro:600,name1:60,name2:60,details1:600,details2:600,phone:35,email:120,promotion:220,zoneTitle:100,zoneDescription:600,zoneCities:1600,theme:10,aboutText:1200,whatsapp:15,googleProfile:500,legalText:5000,privacyText:5000};
  const optional = new Set(['phone','email','promotion','zoneCities','aboutText','whatsapp','googleProfile','legalText','privacyText']);
  function valid(key,value){
    if (typeof defaults[key]==='boolean') return typeof value==='boolean';
    if (typeof defaults[key]==='number') return typeof value==='number' && Number.isFinite(value) && value>=0 && value<=100000 && Math.abs(value*100-Math.round(value*100))<1e-6;
    if (typeof value!=='string'||value.length>limits[key]||(!optional.has(key)&&!value.trim())) return false;
    if(key==='sectionOrder'){
      const list=value.split(','),keys=Object.keys(sections);
      if(list.length!==keys.length||new Set(list).size!==keys.length||list.some(k=>!Object.prototype.hasOwnProperty.call(sections,k)))return false;
    }
    if(key==='theme'&&!['gold','violet','ice'].includes(value))return false;
    if(key==='whatsapp'&&value&&!/^[1-9][0-9]{6,14}$/.test(value))return false;
    if(key==='googleProfile'&&value){try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||!['maps.app.goo.gl','g.page','google.com','www.google.com','maps.google.com','google.fr','www.google.fr','maps.google.fr','share.google'].includes(u.hostname))return false;}catch{return false;}}
    if(key==='zoneCities'&&(value.split(/\r?\n/).filter(s=>s.trim()).length>40||value.split(/\r?\n/).some(s=>s.trim().length>80)))return false;
    if(key==='email'&&value&&!/^[A-Za-z0-9.!#$%&'*+/=^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value))return false;
    if(key==='phone'&&value&&!/^[+0-9(). -]{5,35}$/.test(value))return false;
    return true;
  }
  function normalize(raw){
    const data={...defaults};
    for(const key of Object.keys(defaults))if(valid(key,raw?.[key]))data[key]=raw[key];
    return data;
  }
  function formatPrice(price){return new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:Number.isInteger(price)?0:2,minimumFractionDigits:0}).format(price);}
  function videoId(value){
    const s=String(value||'').trim();
    if(/^[A-Za-z0-9_-]{11}$/.test(s))return s;
    try{
      const u=new URL(s);
      if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
      const path=u.pathname.split('/').filter(Boolean);
      let id=null;
      if(u.hostname==='youtu.be'&&path.length===1) id=path[0];
      if(['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname)){
        if(u.pathname==='/watch')id=u.searchParams.get('v');
        else if(['shorts','embed','live'].includes(path[0])&&path.length===2)id=path[1];
      }
      return /^[A-Za-z0-9_-]{11}$/.test(id||'')?id:null;
    }catch{return null;}
  }
  function heroImages(raw){
    return ['1','2','3'].map(slot=>({slot,...raw?.[slot]})).filter(v=>typeof v.title==='string'&&v.title.length>0&&v.title.length<=100&&typeof v.image==='string'&&v.image.length<=220000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.image));
  }
  window.DJICE_SITE={defaults,limits,valid,normalize,formatPrice,videoId,sections,heroImages};
})();

