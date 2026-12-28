/* Configuration PUBLIQUE de l'application Web Firebase (pas un mot de passe). */
window.DJICE_FIREBASE = {
  apiKey: "AIzaSyAoSpsjInElaYfM1KN22c_8KsZxIuRL-nA",
  authDomain: "dj-ice-e1ca9.firebaseapp.com",
  databaseURL: "https://dj-ice-e1ca9-default-rtdb.firebaseio.com",
  projectId: "dj-ice-e1ca9",
  storageBucket: "dj-ice-e1ca9.firebasestorage.app",
  messagingSenderId: "925031627613",
  appId: "1:925031627613:web:31fb4aba9dcd76e17006b4"
};
window.djiceConfigured = () => {
  const c = window.DJICE_FIREBASE;
  return !!c && ['apiKey','authDomain','databaseURL','projectId','appId'].every(k => typeof c[k] === 'string' && c[k] && !c[k].includes('REMPLACER')) && c.databaseURL.startsWith('https://');
};
window.djiceLegacyURL = window.DJICE_FIREBASE.databaseURL;
