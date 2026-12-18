import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';

const $ = (s) => document.querySelector(s);
const cfg = window.STOCK_FIREBASE_CONFIG;
const isOfflineApk = Boolean(window.AndroidBridge);

let app = null;
let auth = null;
let db = null;
let currentUser = null;
let unsubProducts = null;
let unsubTaxonomy = null;

function setCloudBadge(state, label) {
  const dot = $('#cloud-dot');
  const lbl = $('#cloud-lbl');
  const tag = $('#cloud-state-tag');
  if (dot) dot.className = 'cloud-dot' + (state ? ' ' + state : '');
  if (lbl) lbl.textContent = label;
  if (tag) {
    tag.textContent = label;
    tag.className = 'tag ' + (state === 'ok' ? 'tag-stock' : state === 'warn' ? 'tag-zero' : '');
  }
}

function getCloudinaryConfig() {
  const s = window.StockApp?.getSettings?.() || {};
  const cloud = String(s.cldCloud || '').trim();
  const preset = String(s.cldPreset || '').trim();
  return (cloud && preset) ? { cloud, preset } : null;
}

function updateStorageNote() {
  const el = $('#cloud-storage-note');
  if (!el) return;
  const cld = getCloudinaryConfig();
  if (cld) {
    el.innerHTML = `Full-resolution photos upload free to <strong>Cloudinary (${cld.cloud})</strong> with direct HTTPS URLs for WooCommerce CSV. All products &amp; categories sync live via Firestore.`;
  } else {
    el.innerHTML = 'Full photos sync <strong>100% free</strong> inside Firebase Firestore (~5,000 photos on Spark free tier — no credit card needed). <strong>Note:</strong> Firestore photos do not have public HTTPS URLs for WooCommerce CSV — add a free Cloudinary preset in <strong>Settings</strong> to generate automatic HTTPS image URLs.';
  }
}

function cleanCode(s) {
  return String(s || '').trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
}

async function encodeImageDataUrl(blob, maxDim = 1200, quality = 0.80) {
  const bm = await createImageBitmap(blob);
  const scale = Math.min(1, maxDim / Math.max(bm.width, bm.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bm.width * scale));
  c.height = Math.max(1, Math.round(bm.height * scale));
  c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
  if (bm.close) bm.close();

  // Ensure dataUrl stays safely under Firestore 1 MiB doc limit (target <= 750 KB)
  let q = quality;
  let out = c.toDataURL('image/jpeg', q);
  while (out.length > 750000 && q > 0.4) {
    q -= 0.12;
    out = c.toDataURL('image/jpeg', q);
  }
  return out;
}

async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl);
  return res.blob();
}

async function uploadToCloudinary(blob, productType, sku, slotId) {
  const cld = getCloudinaryConfig();
  if (!cld || !blob) return null;
  try {
    const fd = new FormData();
    fd.append('file', blob, `${cleanCode(sku)}_${cleanCode(slotId)}.jpg`);
    fd.append('upload_preset', cld.preset);
    fd.append('folder', `stock-studio/${cleanCode(productType || 'items')}`);
    const resp = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cld.cloud)}/image/upload`, {
      method: 'POST',
      body: fd
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.secure_url) {
      console.warn('Cloudinary upload failed:', data.error?.message || resp.status);
      return null;
    }
    return data.secure_url;
  } catch (err) {
    console.warn('Cloudinary upload error:', err);
    return null;
  }
}

async function savePhotoDoc(uid, sku, variantIdx, slotId, blob) {
  const photoId = `v${variantIdx}_${cleanCode(slotId)}`.slice(0, 120);
  const dataUrl = await encodeImageDataUrl(blob, 1200, 0.80);
  await setDoc(doc(db, 'stores', uid, 'products', sku, 'photos', photoId), {
    id: photoId,
    slot: String(slotId).slice(0, 60),
    variantIdx,
    dataUrl,
    ts: Date.now(),
    updatedBy: uid
  });
  return photoId;
}

async function serializeForFirestore(rec, uid) {
  const cld = getCloudinaryConfig();
  const variants = [];
  const activePhotoDocIds = new Set();

  for (let i = 0; i < (rec.variants || []).length; i++) {
    const v = rec.variants[i];
    const photoUrls = { ...(v.photoUrls || {}) };
    const photoDocIds = { ...(v.photoDocIds || {}) };
    let thumbDataUrl = v.thumbDataUrl || '';

    const photoEntries = Object.entries(v.photos || {});
    for (const [slotId, blob] of photoEntries) {
      if (!blob) continue;

      if (!thumbDataUrl) {
        try {
          const small = await encodeImageDataUrl(blob, 300, 0.65);
          if (small.length < 48000) thumbDataUrl = small;
        } catch (e) {}
      }

      // 1. Prefer Cloudinary if configured (free 25 GB + direct WooCommerce URLs)
      if (cld && !photoUrls[slotId]) {
        const url = await uploadToCloudinary(blob, rec.type, rec.sku, slotId);
        if (url) {
          photoUrls[slotId] = url;
          delete photoDocIds[slotId];
        }
      }

      // 2. Built-in free Firestore photo subcollection whenever no external URL exists
      if (!photoUrls[slotId]) {
        const expectedId = `v${i}_${cleanCode(slotId)}`.slice(0, 120);
        if (photoDocIds[slotId] !== expectedId) {
          try {
            photoDocIds[slotId] = await savePhotoDoc(uid, rec.sku, i, slotId, blob);
          } catch (err) {
            console.warn('Firestore photo doc save failed:', err);
          }
        }
        if (photoDocIds[slotId]) activePhotoDocIds.add(photoDocIds[slotId]);
      }
    }

    // Remove stale refs for deleted slots
    for (const key of Object.keys(photoUrls)) {
      if (!v.photos || !v.photos[key]) delete photoUrls[key];
    }
    for (const key of Object.keys(photoDocIds)) {
      if (!v.photos || !v.photos[key]) {
        const oldId = photoDocIds[key];
        delete photoDocIds[key];
        if (oldId && !activePhotoDocIds.has(oldId)) {
          deleteDoc(doc(db, 'stores', uid, 'products', rec.sku, 'photos', oldId)).catch(() => {});
        }
      }
    }

    variants.push({
      color: String(v.color || '').slice(0, 80),
      location: String(v.location || '').slice(0, 120),
      qty: Math.max(0, Math.floor(Number(v.qty) || 0)),
      sizes: Array.isArray(v.sizes) ? v.sizes.map((s) => ({
        size: String(s.size).slice(0, 32),
        qty: Math.max(0, Math.floor(Number(s.qty) || 0)),
        location: String(s.location || '').slice(0, 120)
      })) : [],
      aiSlots: Array.isArray(v.aiSlots) ? v.aiSlots.slice(0, 20) : [],
      photoUrls,
      photoDocIds,
      thumbDataUrl
    });
  }

  return {
    sku: String(rec.sku).slice(0, 120),
    ts: Number(rec.ts) || Date.now(),
    type: String(rec.type || 'accessories').slice(0, 40),
    sizeMode: rec.sizeMode === 'sized' ? 'sized' : 'onesize',
    name: String(rec.name || rec.sku).slice(0, 200),
    category: String(rec.category || '').slice(0, 120),
    brand: String(rec.brand || '').slice(0, 120),
    price: String(rec.price || '').slice(0, 32),
    costPrice: String(rec.costPrice || '').slice(0, 32),
    location: String(rec.location || '').slice(0, 120),
    store: String(rec.store || '').slice(0, 64),
    barcode: String(rec.barcode || '').slice(0, 120),
    gender: String(rec.gender || '').slice(0, 32),
    material: String(rec.material || '').slice(0, 120),
    condition: String(rec.condition || '').slice(0, 64),
    notes: String(rec.notes || '').slice(0, 4000),
    variants: variants.slice(0, 40),
    updatedBy: uid
  };
}

async function hydrateRemoteProduct(remoteDoc, localRec, uid) {
  const variants = [];
  for (let i = 0; i < (remoteDoc.variants || []).length; i++) {
    const rv = remoteDoc.variants[i];
    const lv = localRec && localRec.variants && localRec.variants[i];
    const photos = {};
    const photoUrls = { ...(rv.photoUrls || {}) };
    const photoDocIds = { ...(rv.photoDocIds || {}) };

    // 1. Hydrate from Cloudinary / HTTPS URLs
    for (const [slotId, url] of Object.entries(photoUrls)) {
      if (lv && lv.photos && lv.photos[slotId] && lv.photoUrls && lv.photoUrls[slotId] === url) {
        photos[slotId] = lv.photos[slotId];
      } else {
        try {
          const resp = await fetch(url);
          if (resp.ok) photos[slotId] = await resp.blob();
        } catch (e) {}
      }
    }

    // 2. Hydrate from Built-in Free Firestore photo subcollection
    for (const [slotId, photoId] of Object.entries(photoDocIds)) {
      if (photos[slotId]) continue;
      if (lv && lv.photos && lv.photos[slotId] && lv.photoDocIds && lv.photoDocIds[slotId] === photoId) {
        photos[slotId] = lv.photos[slotId];
      } else {
        try {
          const pSnap = await getDoc(doc(db, 'stores', uid, 'products', remoteDoc.sku, 'photos', photoId));
          if (pSnap.exists() && pSnap.data().dataUrl) {
            photos[slotId] = await dataUrlToBlob(pSnap.data().dataUrl);
          }
        } catch (e) {}
      }
    }

    // 3. Preserve any existing local real photo slot that could not be fetched while offline
    //    (skip the low-res 'cover' fallback slot if full-res slots are now present!)
    const hasRealRemote = Object.keys(photos).length > 0;
    if (lv && lv.photos) {
      for (const [slotId, blob] of Object.entries(lv.photos)) {
        if (hasRealRemote && slotId === 'cover') continue;
        if (blob && !photos[slotId] && (photoUrls[slotId] || photoDocIds[slotId] || !hasRealRemote)) {
          photos[slotId] = blob;
        }
      }
    }
    if (!Object.keys(photos).length && rv.thumbDataUrl) {
      try { photos.cover = await dataUrlToBlob(rv.thumbDataUrl); } catch (e) {}
    }

    variants.push({
      color: rv.color || '',
      location: rv.location || '',
      qty: rv.qty != null ? Number(rv.qty) : 0,
      sizes: Array.isArray(rv.sizes) ? rv.sizes : [],
      aiSlots: Array.isArray(rv.aiSlots) ? rv.aiSlots : [],
      photoUrls,
      photoDocIds,
      thumbDataUrl: rv.thumbDataUrl || '',
      photos
    });
  }

  return { ...remoteDoc, variants };
}

async function syncProductToCloud(rec) {
  if (!currentUser || !db) return;
  try {
    setCloudBadge('busy', 'Syncing…');
    const payload = await serializeForFirestore(rec, currentUser.uid);
    for (let i = 0; i < (rec.variants || []).length; i++) {
      if (payload.variants[i]) {
        rec.variants[i].photoUrls = payload.variants[i].photoUrls;
        rec.variants[i].photoDocIds = payload.variants[i].photoDocIds;
        rec.variants[i].thumbDataUrl = payload.variants[i].thumbDataUrl;
      }
    }
    await setDoc(doc(db, 'stores', currentUser.uid, 'products', rec.sku), payload);
    rec._pendingSync = false;
    await window.StockApp?.saveLocalMeta?.(rec);
    setCloudBadge('ok', 'Synced');
  } catch (err) {
    console.error('Firebase syncProduct error:', err);
    setCloudBadge('warn', navigator.onLine ? 'Sync err' : 'Offline');
  }
}

async function deleteProductFromCloud(sku) {
  if (!currentUser || !db || !sku) return;
  try {
    setCloudBadge('busy', 'Syncing…');
    // Clean up child photo docs to keep free Spark quota tidy
    const photosSnap = await getDocs(collection(db, 'stores', currentUser.uid, 'products', sku, 'photos'));
    for (const d of photosSnap.docs) {
      await deleteDoc(d.ref).catch(() => {});
    }
    await deleteDoc(doc(db, 'stores', currentUser.uid, 'products', sku));
    setCloudBadge('ok', 'Synced');
  } catch (err) {
    console.error('Firebase deleteProduct error:', err);
    setCloudBadge('warn', navigator.onLine ? 'Sync err' : 'Offline');
  }
}

async function syncTaxonomyToCloud(taxonomy) {
  if (!currentUser || !db) return;
  try {
    await setDoc(doc(db, 'stores', currentUser.uid, 'meta', 'taxonomy'), {
      types: Array.isArray(taxonomy.types) ? taxonomy.types.slice(0, 40) : [],
      cats: taxonomy.cats && typeof taxonomy.cats === 'object' ? taxonomy.cats : {},
      updatedAt: Date.now(),
      updatedBy: currentUser.uid
    });
  } catch (err) {
    console.error('Firebase syncTaxonomy error:', err);
  }
}

function needsPhotoUpload(p) {
  const cld = getCloudinaryConfig();
  for (const v of (p.variants || [])) {
    for (const [slotId, blob] of Object.entries(v.photos || {})) {
      if (!blob || slotId === 'cover') continue;
      const hasUrl = Boolean(v.photoUrls && v.photoUrls[slotId]);
      const hasDoc = Boolean(v.photoDocIds && v.photoDocIds[slotId]);
      if (cld ? !hasUrl : (!hasUrl && !hasDoc)) return true;
    }
  }
  return false;
}

async function pushAllLocalToCloud() {
  if (!currentUser || !db || !window.StockApp) return;
  const localProducts = window.StockApp.getAllProducts();
  setCloudBadge('busy', `Syncing ${localProducts.length}…`);
  for (const p of localProducts) {
    if (needsPhotoUpload(p)) p.ts = Date.now();
    await syncProductToCloud(p);
  }
  await syncTaxonomyToCloud(window.StockApp.getTaxonomy());
  setCloudBadge('ok', 'Synced');
}

async function flushPendingSync() {
  if (!currentUser || !db || !window.StockApp) return;
  const pending = window.StockApp.getAllProducts().filter((p) => p._pendingSync || needsPhotoUpload(p));
  if (!pending.length) return;
  setCloudBadge('busy', `Syncing ${pending.length}…`);
  for (const p of pending) {
    if (needsPhotoUpload(p)) p.ts = Date.now();
    await syncProductToCloud(p);
  }
}

async function startListeners(uid) {
  stopListeners();
  setCloudBadge('busy', 'Syncing…');
  if (window.StockApp && window.StockApp.ready) {
    await window.StockApp.ready;
  }

  let firstProductsSnap = true;
  unsubProducts = onSnapshot(collection(db, 'stores', uid, 'products'), async (snap) => {
    if (!window.StockApp) return;
    const remoteSkus = new Set();

    for (const change of snap.docChanges()) {
      const sku = change.doc.id;
      if (change.type === 'removed') {
        await window.StockApp.applyRemoteDelete(sku);
        continue;
      }
      const rdata = change.doc.data();
      remoteSkus.add(sku);
      const local = window.StockApp.getProduct(sku);
      // If this device holds real full-res photos that haven't been uploaded to Cloudinary/Firestore yet,
      // do NOT overwrite them with a thumbnail-only remote doc — push them up instead!
      const localHasBetterPhotos = local && needsPhotoUpload(local) && !(rdata.variants || []).some((v) => Object.keys(v.photoUrls || {}).length || Object.keys(v.photoDocIds || {}).length);
      if (!localHasBetterPhotos && (!local || (rdata.ts || 0) > (local.ts || 0) || (!local._pendingSync && (rdata.ts || 0) >= (local.ts || 0)))) {
        const hydrated = await hydrateRemoteProduct(rdata, local, uid);
        hydrated._pendingSync = false;
        await window.StockApp.applyRemotePut(hydrated);
      }
    }

    if (firstProductsSnap) {
      firstProductsSnap = false;
      const locals = window.StockApp.getAllProducts();
      const toPush = locals.filter((p) => !remoteSkus.has(p.sku) || p._pendingSync || needsPhotoUpload(p));
      for (const p of toPush) {
        if (needsPhotoUpload(p)) p.ts = Date.now();
        await syncProductToCloud(p);
      }
    }

    setCloudBadge(navigator.onLine ? 'ok' : 'warn', navigator.onLine ? 'Synced' : 'Offline');
  }, (err) => {
    console.error('Firestore products listener error:', err);
    setCloudBadge('warn', 'Sync err');
  });

  unsubTaxonomy = onSnapshot(doc(db, 'stores', uid, 'meta', 'taxonomy'), (docSnap) => {
    if (!window.StockApp) return;
    if (docSnap.exists()) {
      const d = docSnap.data();
      window.StockApp.applyRemoteTaxonomy({ types: d.types || [], cats: d.cats || {} });
    } else {
      const localTax = window.StockApp.getTaxonomy();
      if ((localTax.types && localTax.types.length) || Object.keys(localTax.cats || {}).length) {
        syncTaxonomyToCloud(localTax);
      }
    }
  });
}

function stopListeners() {
  if (unsubProducts) { unsubProducts(); unsubProducts = null; }
  if (unsubTaxonomy) { unsubTaxonomy(); unsubTaxonomy = null; }
}

function showAuthError(msg) {
  const el = $('#auth-error');
  if (!el) return;
  if (!msg) { el.hidden = true; el.textContent = ''; return; }
  el.textContent = msg;
  el.hidden = false;
}

function friendlyAuthError(err) {
  const code = (err && err.code) || '';
  if (code === 'auth/popup-closed-by-user') return 'Sign-in window was closed.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') return 'Wrong email or password.';
  if (code === 'auth/email-already-in-use') return 'An account with that email already exists — tap Sign In.';
  if (code === 'auth/weak-password') return 'Password must be at least 6 characters.';
  if (code === 'auth/unauthorized-domain') return 'This domain is not authorized for Google Sign-In yet. Open https://stock-studio-monarch.web.app.';
  return (err && err.message) || 'Authentication failed.';
}

function bindCloudUI() {
  const dlg = $('#dlg-cloud');
  $('#btn-cloud')?.addEventListener('click', () => {
    showAuthError('');
    updateStorageNote();
    if (isOfflineApk) $('#cloud-offline-note').hidden = false;
    dlg.showModal();
  });
  $('#btn-cloud-close')?.addEventListener('click', () => dlg.close());

  $('#btn-google-signin')?.addEventListener('click', async () => {
    if (!auth) return showAuthError('Firebase is unavailable offline.');
    showAuthError('');
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      dlg.close();
      window.StockApp?.toast('Signed in with Google — syncing inventory!');
    } catch (err) {
      if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment')) {
        try { await signInWithRedirect(auth, provider); return; } catch (e2) { showAuthError(friendlyAuthError(e2)); }
      } else {
        showAuthError(friendlyAuthError(err));
      }
    }
  });

  $('#form-email-auth')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!auth) return showAuthError('Firebase is unavailable offline.');
    showAuthError('');
    const email = $('#auth-email').value.trim();
    const pass = $('#auth-pass').value;
    try {
      await signInWithEmailAndPassword(auth, email, pass);
      dlg.close();
      window.StockApp?.toast('Signed in — syncing inventory!');
    } catch (err) {
      showAuthError(friendlyAuthError(err));
    }
  });

  $('#btn-email-signup')?.addEventListener('click', async () => {
    if (!auth) return showAuthError('Firebase is unavailable offline.');
    showAuthError('');
    const email = $('#auth-email').value.trim();
    const pass = $('#auth-pass').value;
    if (!email || pass.length < 6) return showAuthError('Enter your email and a password of at least 6 characters.');
    try {
      await createUserWithEmailAndPassword(auth, email, pass);
      dlg.close();
      window.StockApp?.toast('Account created — syncing inventory!');
    } catch (err) {
      showAuthError(friendlyAuthError(err));
    }
  });

  $('#btn-sync-now')?.addEventListener('click', async () => {
    if (!currentUser) return;
    await pushAllLocalToCloud();
    window.StockApp?.toast('All local products & photos synced!');
  });

  $('#btn-sign-out')?.addEventListener('click', async () => {
    if (!auth) return;
    stopListeners();
    await signOut(auth);
    dlg.close();
    window.StockApp?.toast('Signed out. Local copy remains on this device.');
  });

  window.addEventListener('online', () => {
    if (currentUser) {
      setCloudBadge('ok', 'Synced');
      flushPendingSync();
    }
  });
  window.addEventListener('offline', () => { if (currentUser) setCloudBadge('warn', 'Offline'); });
}

function initCloud() {
  bindCloudUI();
  if (isOfflineApk || !cfg || !cfg.apiKey) {
    setCloudBadge('', 'Local');
    return;
  }

  try {
    app = initializeApp(cfg);
    auth = getAuth(app);
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
      });
    } catch (e) {
      db = getFirestore(app);
    }

    getRedirectResult(auth).catch(() => {});

    onAuthStateChanged(auth, (user) => {
      currentUser = user || null;
      const outBox = $('#cloud-signed-out');
      const inBox = $('#cloud-signed-in');
      if (user) {
        outBox.hidden = true;
        inBox.hidden = false;
        $('#cloud-user-name').textContent = user.displayName || 'Store Account';
        $('#cloud-user-email').textContent = user.email || user.uid;
        updateStorageNote();
        startListeners(user.uid);
      } else {
        stopListeners();
        outBox.hidden = false;
        inBox.hidden = true;
        setCloudBadge('', 'Sign in');
      }
    });
  } catch (err) {
    console.error('Firebase init failed:', err);
    setCloudBadge('warn', 'Local');
  }
}

window.StockCloud = {
  isSignedIn: () => Boolean(currentUser),
  syncProduct: syncProductToCloud,
  deleteProduct: deleteProductFromCloud,
  syncTaxonomy: syncTaxonomyToCloud,
  syncPending: flushPendingSync,
  refreshStorageNote: updateStorageNote
};

initCloud();
