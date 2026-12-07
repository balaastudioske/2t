import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, collection, getDocs, query, orderBy, limit } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js';
import { firebaseConfig, firebaseEnabled } from './firebase-config.js';

const message = (id, text) => document.getElementById(id).textContent = text;
const fallback = async () => ({ catalog: await fetch('/data/catalog.json').then(r => r.json()), profile: { whatsapp: '+250 788 519 849', support: { paypal: '', mtnMoMo: '', safaricom: '' } } });
if (!firebaseEnabled) message('loginMessage', 'Firebase is not configured yet. Add the project Web App values in public/js/firebase-config.js.');
const app = firebaseEnabled ? initializeApp(firebaseConfig) : null;
const auth = app && getAuth(app), db = app && getFirestore(app), storage = app && getStorage(app);
let isAdmin = false;

async function loadContent() { const snap = await getDoc(doc(db, 'siteContent', 'public')); document.getElementById('contentJson').value = JSON.stringify(snap.exists() ? snap.data() : await fallback(), null, 2); }
async function loadLeads() { const list = document.getElementById('leadList'); list.textContent = 'Loading…'; const snap = await getDocs(query(collection(db, 'leads'), orderBy('createdAt', 'desc'), limit(30))); list.innerHTML = snap.docs.map(d => { const v = d.data(); return `<article class="lead"><strong>${escapeHtml(v.type || 'Request')}</strong><p>${escapeHtml(v.name || '')} · ${escapeHtml(v.contact || '')}</p><p>${escapeHtml(v.message || '')}</p></article>`; }).join('') || 'No requests yet.'; }
function escapeHtml(v) { return String(v || '').replace(/[&<>'"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;' }[c])); }
async function openDashboard(user) { const token = await user.getIdTokenResult(true); isAdmin = token.claims.admin === true; if (!isAdmin) { await signOut(auth); message('loginMessage', 'This account is signed in but is not approved as the site administrator.'); return; } document.getElementById('login').hidden = true; document.getElementById('dashboard').hidden = false; document.getElementById('signOut').hidden = false; await loadContent(); }

document.getElementById('loginForm').addEventListener('submit', async event => { event.preventDefault(); if (!auth) return; const form = new FormData(event.currentTarget); try { await signInWithEmailAndPassword(auth, form.get('email'), form.get('password')); } catch (error) { message('loginMessage', error.message); } });
document.getElementById('signOut').onclick = () => signOut(auth);
document.getElementById('saveContent').onclick = async () => { try { const data = JSON.parse(document.getElementById('contentJson').value); await setDoc(doc(db, 'siteContent', 'public'), data); message('contentMessage', 'Published. Refresh the public site to confirm the live content.'); } catch (error) { message('contentMessage', `Not published: ${error.message}`); } };
document.getElementById('loadFallback').onclick = async () => { document.getElementById('contentJson').value = JSON.stringify(await fallback(), null, 2); message('contentMessage', 'Starter content loaded locally. Publish it to make it live.'); };
document.getElementById('uploadMedia').onclick = async () => { const file = document.getElementById('mediaFile').files[0]; if (!file) return message('contentMessage', 'Choose an image or video first.'); try { const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-'); const fileRef = ref(storage, `site-media/${Date.now()}-${safeName}`); await uploadBytes(fileRef, file); document.getElementById('mediaUrl').value = await getDownloadURL(fileRef); message('contentMessage', 'Uploaded. Copy the URL into the relevant image or video field, then publish.'); } catch (error) { message('contentMessage', `Upload failed: ${error.message}`); } };
document.getElementById('copyUrl').onclick = () => navigator.clipboard.writeText(document.getElementById('mediaUrl').value);
document.getElementById('refreshLeads').onclick = loadLeads;
if (auth) onAuthStateChanged(auth, user => { if (user) openDashboard(user); });
