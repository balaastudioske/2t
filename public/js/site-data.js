import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getFirestore, doc, getDoc, collection, addDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { firebaseConfig, firebaseEnabled } from './firebase-config.js';

window.siteDataReady = (async () => {
  if (!firebaseEnabled) return null;
  try {
    const db = getFirestore(initializeApp(firebaseConfig));
    const snapshot = await getDoc(doc(db, 'siteContent', 'public'));
    window.submitSiteLead = async (type, payload) => addDoc(collection(db, 'leads'), { type, ...payload, createdAt: serverTimestamp() });
    return snapshot.exists() ? snapshot.data() : null;
  } catch (error) {
    console.warn('Using published fallback content while Firebase is unavailable.', error);
    return null;
  }
})();
