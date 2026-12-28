/* Configuration PUBLIQUE de l'application Web Firebase (pas un mot de passe).
   Remplacer les valeurs ci-dessous par celles du nouveau projet Firebase. */
window.DJICE_FIREBASE = {
  apiKey: "REMPLACER_API_KEY",
  authDomain: "REMPLACER.firebaseapp.com",
  databaseURL: "REMPLACER_URL_REALTIME_DATABASE",
  projectId: "REMPLACER_PROJECT_ID",
  appId: "REMPLACER_APP_ID"
};
window.djiceConfigured = () => {
  const c = window.DJICE_FIREBASE;
  return !!c && ['apiKey','authDomain','databaseURL','projectId','appId'].every(k => typeof c[k] === 'string' && c[k] && !c[k].includes('REMPLACER')) && c.databaseURL.startsWith('https://');
};
window.djiceLegacyURL = "https://dj-ice-e1ca9-default-rtdb.firebaseio.com";
