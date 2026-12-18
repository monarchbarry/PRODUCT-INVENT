(() => {
  'use strict';

  /* ==================== PRODUCT TYPE PROFILES ==================== */
  const TYPES = {
    shoes: {
      id: 'shoes', label: 'Shoes', icon: '👟', prefix: 'SH', folder: 'Shoes',
      unit: 'pair', units: 'pairs', defaultMode: 'sized', defaultPreset: 'eu',
      cats: ['Sneakers', 'Loafers', 'Dress Shoes', 'Boots', 'Sandals', 'Heels', 'Flats', 'Slippers', 'Sports', 'Kids Shoes'],
      slots: [
        { id: 'side', label: 'Side' },
        { id: 'top', label: 'Top' },
        { id: 'sole', label: 'Sole' },
        { id: 'pair', label: 'Pair' }
      ]
    },
    ties: {
      id: 'ties', label: 'Ties', icon: '👔', prefix: 'TI', folder: 'Ties',
      unit: 'pc', units: 'pcs', defaultMode: 'onesize', defaultPreset: 'alpha',
      cats: ['Necktie', 'Bow Tie', 'Pocket Square', 'Tie Set', 'Tie Clip', 'Ascot'],
      slots: [
        { id: 'full', label: 'Full View' },
        { id: 'pattern', label: 'Pattern / Knot' },
        { id: 'label', label: 'Back / Label' },
        { id: 'box', label: 'Box / Set' }
      ]
    },
    belts: {
      id: 'belts', label: 'Belts', icon: '🪢', prefix: 'BL', folder: 'Belts',
      unit: 'pc', units: 'pcs', defaultMode: 'sized', defaultPreset: 'belt_cm',
      cats: ['Leather Belt', 'Dress Belt', 'Casual Belt', 'Braided Belt', 'Reversible Belt', 'Suspenders'],
      slots: [
        { id: 'buckle', label: 'Buckle' },
        { id: 'full', label: 'Full Belt' },
        { id: 'strap', label: 'Strap Detail' },
        { id: 'stamp', label: 'Size Stamp' }
      ]
    },
    jewelry: {
      id: 'jewelry', label: 'Bracelets', icon: '⌚', prefix: 'JW', folder: 'Bracelets-Jewelry',
      unit: 'pc', units: 'pcs', defaultMode: 'onesize', defaultPreset: 'bracelet_cm',
      cats: ['Bracelet', 'Watch', 'Cufflinks', 'Ring', 'Necklace', 'Earrings', 'Lapel Pin'],
      slots: [
        { id: 'front', label: 'Front' },
        { id: 'clasp', label: 'Clasp / Back' },
        { id: 'detail', label: 'Close-up' },
        { id: 'box', label: 'Box / Worn' }
      ]
    },
    bags: {
      id: 'bags', label: 'Bags', icon: '👜', prefix: 'BG', folder: 'Bags-Wallets',
      unit: 'pc', units: 'pcs', defaultMode: 'onesize', defaultPreset: 'alpha',
      cats: ['Wallet', 'Cardholder', 'Handbag', 'Crossbody', 'Briefcase', 'Backpack', 'Clutch', 'Luggage'],
      slots: [
        { id: 'front', label: 'Front' },
        { id: 'inside', label: 'Inside' },
        { id: 'back', label: 'Side / Back' },
        { id: 'logo', label: 'Logo / Tag' }
      ]
    },
    accessories: {
      id: 'accessories', label: 'Other', icon: '🕶️', prefix: 'AC', folder: 'Accessories',
      unit: 'pc', units: 'pcs', defaultMode: 'onesize', defaultPreset: 'alpha',
      cats: ['Sunglasses', 'Hat / Cap', 'Scarf', 'Gloves', 'Socks', 'Umbrella', 'Keychain', 'Gift Set', 'Other'],
      slots: [
        { id: 'front', label: 'Front' },
        { id: 'back', label: 'Back' },
        { id: 'detail', label: 'Detail' },
        { id: 'tag', label: 'Tag / Box' }
      ]
    }
  };

  const BUILTIN_TYPE_ORDER = ['shoes', 'ties', 'belts', 'jewelry', 'bags', 'accessories'];
  const TYPE_ORDER = [...BUILTIN_TYPE_ORDER];
  const BUILTIN_TYPES = new Set(BUILTIN_TYPE_ORDER);
  const TYPE_ICONS = ['👕', '🧥', '👖', '🧦', '🧢', '🕶️', '🧴', '💍', '⌚', '🎒', '🧤', '🧣', '👠', '👞', '📦', '✨'];

  // User-defined taxonomy (persisted in localStorage + exported in backup.json)
  let customTaxonomy = { types: [], cats: {} };

  function loadTaxonomy() {
    try {
      const raw = localStorage.getItem('stockstudio_taxonomy');
      if (raw) {
        const parsed = JSON.parse(raw);
        customTaxonomy = {
          types: Array.isArray(parsed.types) ? parsed.types : [],
          cats: parsed.cats && typeof parsed.cats === 'object' ? parsed.cats : {}
        };
      }
    } catch (e) { }
    applyTaxonomy();
  }

  function saveTaxonomy(fromRemote = false) {
    try { localStorage.setItem('stockstudio_taxonomy', JSON.stringify(customTaxonomy)); } catch (e) { }
    applyTaxonomy();
    if (!fromRemote && window.StockCloud && window.StockCloud.syncTaxonomy) {
      window.StockCloud.syncTaxonomy(customTaxonomy);
    }
  }

  function applyTaxonomy() {
    // Reset dynamic entries while preserving built-ins
    for (const k of Object.keys(TYPES)) {
      if (!BUILTIN_TYPES.has(k)) delete TYPES[k];
    }
    TYPE_ORDER.length = 0;
    TYPE_ORDER.push(...BUILTIN_TYPE_ORDER);

    for (const ct of customTaxonomy.types) {
      if (!ct || !ct.id || BUILTIN_TYPES.has(ct.id)) continue;
      TYPES[ct.id] = {
        id: ct.id,
        label: ct.label || ct.id,
        icon: ct.icon || '📦',
        prefix: ct.prefix || 'IT',
        folder: ct.folder || cleanCode(ct.label || ct.id) || 'Custom',
        unit: ct.unit === 'pair' ? 'pair' : 'pc',
        units: ct.unit === 'pair' ? 'pairs' : 'pcs',
        defaultMode: ct.defaultMode === 'sized' ? 'sized' : 'onesize',
        defaultPreset: SIZE_PRESETS[ct.defaultPreset] ? ct.defaultPreset : 'alpha',
        cats: Array.isArray(ct.cats) ? [...ct.cats] : [],
        slots: Array.isArray(ct.slots) && ct.slots.length
          ? ct.slots
          : [{ id: 'front', label: 'Front' }, { id: 'back', label: 'Back' }, { id: 'detail', label: 'Detail' }, { id: 'tag', label: 'Tag / Box' }],
        custom: true
      };
      TYPE_ORDER.push(ct.id);
    }
  }

  function categoriesForType(typeId) {
    const t = typeOf(typeId);
    const saved = customTaxonomy.cats[typeId] || [];
    const fromProducts = [...mem.values()].filter((p) => p.type === typeId).map((p) => p.category);
    return uniq([...t.cats, ...saved, ...fromProducts]);
  }

  function addCustomCategory(typeId, name) {
    const clean = String(name || '').trim();
    if (!clean) return false;
    const existing = categoriesForType(typeId);
    if (existing.some((c) => c.toLowerCase() === clean.toLowerCase())) return false;
    if (!Array.isArray(customTaxonomy.cats[typeId])) customTaxonomy.cats[typeId] = [];
    customTaxonomy.cats[typeId].push(clean);
    saveTaxonomy();
    return true;
  }

  function removeCustomCategory(typeId, name) {
    const list = customTaxonomy.cats[typeId];
    if (!Array.isArray(list)) return;
    customTaxonomy.cats[typeId] = list.filter((c) => c.toLowerCase() !== name.toLowerCase());
    if (!customTaxonomy.cats[typeId].length) delete customTaxonomy.cats[typeId];
    saveTaxonomy();
  }

  function removeCustomType(typeId) {
    customTaxonomy.types = customTaxonomy.types.filter((t) => t.id !== typeId);
    delete customTaxonomy.cats[typeId];
    if (cur.type === typeId) cur.type = 'accessories';
    if (invTypeFilter === typeId) invTypeFilter = '';
    saveTaxonomy();
  }

  const SIZE_PRESETS = {
    eu: { label: 'EU Shoes', sizes: ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46'] },
    us: { label: 'US Shoes', sizes: ['6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '12', '13'] },
    uk: { label: 'UK Shoes', sizes: ['4', '5', '6', '7', '8', '9', '10', '11', '12'] },
    belt_cm: { label: 'Belt cm', sizes: ['80', '85', '90', '95', '100', '105', '110', '115', '120'] },
    belt_in: { label: 'Belt in', sizes: ['30', '32', '34', '36', '38', '40', '42', '44'] },
    bracelet_cm: { label: 'Wrist cm', sizes: ['16cm', '17cm', '18cm', '19cm', '20cm', '21cm', '22cm'] },
    alpha: { label: 'S–XXL', sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] }
  };

  const GENDERS = ['Unisex', 'Men', 'Women', 'Kids'];
  const STORE_SHELVES = [
    'Entrance 1', 'Entrance 2',
    'Left 1', 'Mini L1-L2', 'Left 2',
    'Right 1', 'Mini R1-R2', 'Right 2', 'Mini R2-Ent',
    'Center 1', 'Center 2'
  ];
  const STORE_ROWS = ['R1', 'R2', 'R3', 'R4', 'R5', 'Top', 'Floor Front', 'Floor Mid', 'Floor Back'];
  const FLOOR_SPOTS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15'];
  const DEFAULT_MATERIALS = [
    'Leather', 'Suede', 'Silk', 'Cotton', 'Wool', 'Linen', 'Polyester',
    'Stainless Steel', 'Gold-Plated', 'Silver', 'Beaded', 'Canvas', 'Mesh', 'Rubber', 'Synthetic'
  ];
  const DEFAULT_COLORS = [
    'Black', 'Brown', 'Dark Brown', 'Tan', 'Navy Blue', 'Blue',
    'White', 'Grey', 'Burgundy', 'Red', 'Green', 'Multi'
  ];

  const DEFAULT_STORES = ['Surulere', 'Lekki'];
  const TEXT_FIELDS = ['name', 'sku', 'category', 'brand', 'price', 'costPrice', 'location', 'store', 'barcode', 'material', 'condition', 'notes'];

  /* ==================== HELPERS ==================== */
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cleanCode = (s) => String(s || '').trim().replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '');
  const uniq = (a) => [...new Map(a.filter(Boolean).map((x) => [x.toLowerCase(), x])).values()];
  const num = (v) => { const n = parseFloat(String(v || '').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : NaN; };
  const stamp = () => new Date().toISOString().slice(0, 10);
  const typeOf = (id) => TYPES[id] || TYPES.accessories;
  const storeOf = (p) => (p && p.store ? String(p.store).trim() : '') || 'Surulere';
  const activeStoreList = () => {
    const all = [...mem.values()];
    if (!settings.activeStore || settings.activeStore === 'ALL') return all;
    return all.filter((p) => storeOf(p).toLowerCase() === settings.activeStore.toLowerCase());
  };

  function mkVariant(color = '', location = '') {
    return { color, location, qty: 1, sizes: [], photos: {}, aiSlots: [] };
  }

  function blankDraft(typeId = 'shoes') {
    const t = typeOf(typeId);
    const defStore = (settings.activeStore && settings.activeStore !== 'ALL') ? settings.activeStore : 'Surulere';
    return {
      type: t.id,
      sizeMode: t.defaultMode,
      preset: t.defaultPreset,
      name: '', sku: '', skuManual: false,
      category: '', brand: '', price: '', costPrice: '',
      location: '', store: defStore, barcode: '', gender: '', material: '', condition: '', notes: '',
      variants: [mkVariant('')],
      vi: 0,
      orig: null
    };
  }

  function nextAutoSku(typeId, excludeSku = null, productName = '', storeName = '') {
    const used = new Set([...mem.keys()].filter((k) => k !== excludeSku).map((k) => k.toLowerCase()));
    const st = (storeName || (settings.activeStore !== 'ALL' ? settings.activeStore : 'Surulere') || 'Surulere').trim();
    const tag = st.toLowerCase() !== 'surulere' ? cleanCode(st).slice(0, 3).toUpperCase() : '';
    const fromName = cleanCode(productName);
    if (fromName) {
      const base = (tag && used.has(fromName.toLowerCase())) ? `${fromName}-${tag}` : fromName;
      if (!used.has(base.toLowerCase())) return base;
      let n = 2;
      while (used.has(`${base}-${n}`.toLowerCase())) n++;
      return `${base}-${n}`;
    }
    const prefix = typeOf(typeId).prefix;
    let n = 1;
    while (used.has(`${prefix}-${String(n).padStart(3, '0')}`.toLowerCase())) n++;
    return `${prefix}-${String(n).padStart(3, '0')}`;
  }

  function variantUnits(v, sizeMode) {
    if (sizeMode === 'onesize') return Math.max(0, Math.floor(Number(v.qty) || 0));
    return (v.sizes || []).reduce((acc, s) => acc + Math.max(0, Math.floor(Number(s.qty) || 0)), 0);
  }

  function productUnits(p) {
    return (p.variants || []).reduce((acc, v) => acc + variantUnits(v, p.sizeMode || 'sized'), 0);
  }

  function allPhotosOf(p) {
    const out = [];
    for (const v of p.variants || []) {
      for (const [slot, blob] of Object.entries(v.photos || {})) {
        if (blob) out.push({ variant: v, slot, blob });
      }
    }
    return out;
  }

  function slotOrderFor(p, v) {
    const base = typeOf(p.type).slots.map((s) => s.id);
    const extras = Object.keys(v.photos || {}).filter((k) => !base.includes(k)).sort();
    return [...base, ...extras];
  }

  function slotLabel(typeId, slotId) {
    const found = typeOf(typeId).slots.find((s) => s.id === slotId);
    if (found) return found.label;
    if (slotId.startsWith('extra-')) return 'Extra ' + slotId.slice(6);
    return slotId.charAt(0).toUpperCase() + slotId.slice(1);
  }

  function normalizeRecord(raw) {
    const p = { ...raw };
    if (!p.name) { p.name = p.sku || 'Untitled'; }
    if (!p.type || !TYPES[p.type]) {
      p.type = inferTypeFromCategory(p.category) || 'shoes';
    }
    for (const k of TEXT_FIELDS) p[k] = p[k] != null ? String(p[k]) : '';
    p.gender = p.gender || '';
    if (!Array.isArray(p.variants) || !p.variants.length) {
      p.variants = [{ color: '', location: '', qty: 1, sizes: p.sizes || [], photos: p.photos || {}, aiSlots: [] }];
    } else {
      p.variants = p.variants.map((v) => ({
        color: v.color || '',
        location: v.location != null ? String(v.location) : '',
        qty: v.qty != null ? Number(v.qty) : ((v.sizes && v.sizes.length) ? v.sizes.reduce((a, s) => a + (Number(s.qty) || 0), 0) : 1),
        sizes: Array.isArray(v.sizes) ? v.sizes.map((s) => ({
          size: String(s.size),
          qty: Math.max(0, Number(s.qty) || 0),
          location: s.location != null ? String(s.location) : ''
        })) : [],
        photos: v.photos && typeof v.photos === 'object' ? { ...v.photos } : {},
        photoUrls: v.photoUrls && typeof v.photoUrls === 'object' ? { ...v.photoUrls } : {},
        photoDocIds: v.photoDocIds && typeof v.photoDocIds === 'object' ? { ...v.photoDocIds } : {},
        thumbDataUrl: v.thumbDataUrl || '',
        aiSlots: Array.isArray(v.aiSlots) ? [...v.aiSlots] : []
      }));
    }
    if (!p.sizeMode) {
      const hasSized = p.variants.some((v) => v.sizes.length > 0 && !(v.sizes.length === 1 && v.sizes[0].size.toLowerCase() === 'one size'));
      p.sizeMode = hasSized ? 'sized' : typeOf(p.type).defaultMode;
    }
    p.ts = p.ts || Date.now();
    return p;
  }

  function inferTypeFromCategory(cat) {
    const c = String(cat || '').toLowerCase();
    if (!c) return null;
    for (const id of TYPE_ORDER) {
      if (TYPES[id].cats.some((x) => x.toLowerCase() === c)) return id;
    }
    if (/tie|bow|pocket|cravat|ascot/.test(c)) return 'ties';
    if (/belt|suspend/.test(c)) return 'belts';
    if (/brace|watch|ring|cuff|neck|ear|jewel|chain/.test(c)) return 'jewelry';
    if (/bag|wallet|clutch|card|brief|back|luggage/.test(c)) return 'bags';
    if (/shoe|sneak|boot|sandal|heel|flat|loafer|slipper/.test(c)) return 'shoes';
    return 'accessories';
  }

  function hasDraftData(c) {
    const anyText = ['name', 'category', 'brand', 'price', 'costPrice', 'location', 'barcode', 'material', 'condition', 'notes'].some((k) => String(c[k] || '').trim());
    if (anyText || c.gender || c.skuManual) return true;
    if (c.variants.length > 1) return true;
    return c.variants.some((v) => v.color.trim() || v.sizes.length > 0 || Object.keys(v.photos).length > 0);
  }

  function sortSizes(arr) {
    const alphaRank = { XXS: 1, XS: 2, S: 3, M: 4, L: 5, XL: 6, XXL: 7, XXXL: 8, OS: 9 };
    arr.sort((a, b) => {
      const ra = alphaRank[a.size.toUpperCase()], rb = alphaRank[b.size.toUpperCase()];
      if (ra && rb && ra !== rb) return ra - rb;
      const na = parseFloat(a.size), nb = parseFloat(b.size);
      if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
      const cmp = a.size.localeCompare(b.size, undefined, { numeric: true });
      if (cmp !== 0) return cmp;
      return String(a.location || '').localeCompare(String(b.location || ''), undefined, { numeric: true, sensitivity: 'base' });
    });
  }

  /* ==================== SETTINGS ==================== */
  const DEFAULT_SETTINGS = {
    currency: '',
    photoQuality: '1600:0.85',
    photoFolders: 'by-type',
    wooBaseUrl: '',
    aiKey: '',
    aiModel: 'gemini-nano-banana-2.1',
    aiStyle: 'white',
    cldCloud: 'qgzcnhlv',
    cldPreset: 'stock_studio',
    activeStore: 'Surulere',
    stores: ['Surulere', 'Lekki']
  };
  let settings = { ...DEFAULT_SETTINGS };

  function loadSettings() {
    try {
      const raw = localStorage.getItem('stockstudio_settings');
      if (raw) {
        const parsed = JSON.parse(raw);
        settings = { ...DEFAULT_SETTINGS, ...parsed };
        if (!Array.isArray(settings.stores) || !settings.stores.length) settings.stores = [...DEFAULT_STORES];
        for (const ds of DEFAULT_STORES) {
          if (!settings.stores.some((s) => s.toLowerCase() === ds.toLowerCase())) settings.stores.push(ds);
        }
        if (!settings.activeStore) settings.activeStore = 'Surulere';
        // Ensure pre-configured Cloudinary defaults are not wiped by older empty saved values
        if (!settings.cldCloud) settings.cldCloud = DEFAULT_SETTINGS.cldCloud;
        if (!settings.cldPreset) settings.cldPreset = DEFAULT_SETTINGS.cldPreset;
      }
    } catch (e) { }
  }

  function saveSettings() {
    try { localStorage.setItem('stockstudio_settings', JSON.stringify(settings)); } catch (e) { }
  }

  function formatMoney(v) {
    if (v === '' || v == null) return '';
    return settings.currency ? `${settings.currency}${v}` : String(v);
  }

  /* ==================== THEME (3-STATE, META COLOR-SCHEME) ==================== */
  function getStoredTheme() {
    try {
      const v = localStorage.getItem('color-scheme');
      return (v === 'light' || v === 'dark') ? v : 'system';
    } catch (e) { return 'system'; }
  }

  function applyTheme(mode, persist = true) {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = mode === 'system' ? 'light dark' : mode;
    if (persist) {
      try {
        if (mode === 'system') localStorage.removeItem('color-scheme');
        else localStorage.setItem('color-scheme', mode);
      } catch (e) { }
    }
    renderThemeButtons();
  }

  function renderThemeButtons() {
    const mode = getStoredTheme();
    const sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.querySelectorAll('#theme-seg [data-theme]').forEach((btn) => {
      const t = btn.dataset.theme;
      btn.classList.toggle('on', t === mode);
      btn.setAttribute('aria-checked', String(t === mode));
      if (t === 'system') {
        btn.textContent = `System (${sysDark ? 'Dark' : 'Light'})`;
      }
    });
  }

  window.addEventListener('storage', (e) => {
    if (e.key === 'color-scheme') applyTheme(getStoredTheme(), false);
  });

  /* ==================== STATE & STORAGE (INDEXEDDB) ==================== */
  let idb = null;
  let resolveReady;
  const appReady = new Promise((r) => { resolveReady = r; });
  const mem = new Map();
  let cur = blankDraft('shoes');
  let activeTab = 'capture';
  let captureStep = 1;
  let invTypeFilter = '';
  let matchTypeFilter = '';
  let blitzState = { on: false, shelf: '', row: '', spot: '' };
  let slotUrls = [];
  let previewUrls = [];
  let previewPhotos = [];
  let previewIndex = 0;
  let previewFromInventory = false;
  let previewSku = null;
  let fullImgIndex = 0;
  let pendingImport = null;
  let impPreviewUrls = [];
  const imgSigCache = new WeakMap();
  let dismissedDupPairs = new Set();

  function loadDismissedDups() {
    try {
      const raw = localStorage.getItem('stockstudio_dismissed_dups');
      if (raw) dismissedDupPairs = new Set(JSON.parse(raw));
    } catch (e) {}
  }

  function saveDismissedDups() {
    try { localStorage.setItem('stockstudio_dismissed_dups', JSON.stringify([...dismissedDupPairs])); } catch (e) {}
  }

  function pairKey(a, b) {
    return a < b ? `${a}||${b}` : `${b}||${a}`;
  }

  function loadBlitzState() {
    try {
      const raw = localStorage.getItem('stockstudio_blitz');
      if (raw) blitzState = { on: false, shelf: '', row: '', spot: '', ...JSON.parse(raw) };
    } catch (e) { }
  }

  function saveBlitzState() {
    try { localStorage.setItem('stockstudio_blitz', JSON.stringify(blitzState)); } catch (e) { }
  }

  function isFloorRow(r) {
    return String(r || '').startsWith('Floor');
  }

  function activeShelfLabel() {
    if (!blitzState.shelf) return '';
    if (!blitzState.row) return blitzState.shelf;
    if (isFloorRow(blitzState.row) && blitzState.spot) {
      return `${blitzState.shelf} · ${blitzState.row} #${blitzState.spot}`;
    }
    return `${blitzState.shelf} · ${blitzState.row}`;
  }

  function countItemsAtLocation(locLabel) {
    const target = String(locLabel || '').trim().toLowerCase();
    if (!target) return 0;
    let count = 0;
    for (const p of mem.values()) {
      const pLoc = String(p.location || '').trim().toLowerCase();
      const vMatch = (p.variants || []).some((v) => {
        if (String(v.location || p.location || '').trim().toLowerCase() === target) return true;
        return (v.sizes || []).some((s) => String(s.location || '').trim().toLowerCase() === target);
      });
      if (pLoc === target || vMatch) count++;
    }
    return count;
  }
  const thumbCache = new Map();
  let draftTimer = null;
  let storageWarned = false;
  let lightboxState = null; // { slotId, url }

  const V = () => cur.variants[cur.vi];

  function openDB() {
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open('shoestock', 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains('p')) {
            req.result.createObjectStore('p', { keyPath: 'sku' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  }

  function idbTx(mode, fn) {
    return new Promise((res, rej) => {
      const tx = idb.transaction('p', mode);
      const r = fn(tx.objectStore('p'));
      tx.oncomplete = () => res(r && r.result);
      tx.onerror = tx.onabort = () => rej(tx.error);
    });
  }

  function dropThumb(sku) {
    const c = thumbCache.get(sku);
    if (c) { URL.revokeObjectURL(c.url); thumbCache.delete(sku); }
  }

  function warnStorage() {
    if (!storageWarned) {
      storageWarned = true;
      showToast('Device storage is full or unavailable. Export a ZIP backup now.');
    }
  }

  async function dbPut(record, fromRemote = false) {
    if (!fromRemote) record._pendingSync = true;
    mem.set(record.sku, record);
    if (idb) {
      try { await idbTx('readwrite', (s) => s.put(record)); } catch (e) { warnStorage(); }
    }
    if (!fromRemote && window.StockCloud && window.StockCloud.syncProduct) {
      window.StockCloud.syncProduct(record);
    }
  }

  async function dbSaveLocalOnly(record) {
    mem.set(record.sku, record);
    if (idb) {
      try { await idbTx('readwrite', (s) => s.put(record)); } catch (e) { }
    }
  }

  async function dbDelete(sku, fromRemote = false) {
    mem.delete(sku);
    dropThumb(sku);
    if (idb) {
      try { await idbTx('readwrite', (s) => s.delete(sku)); } catch (e) { warnStorage(); }
    }
    if (!fromRemote && window.StockCloud && window.StockCloud.deleteProduct) {
      window.StockCloud.deleteProduct(sku);
    }
  }

  async function saveDraft() {
    if (!idb) return;
    try {
      if (hasDraftData(cur)) {
        await idbTx('readwrite', (s) => s.put({ sku: '__draft__', cur }));
      } else {
        await idbTx('readwrite', (s) => s.delete('__draft__'));
      }
    } catch (e) { warnStorage(); }
  }

  function markDirty() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(saveDraft, 250);
  }

  function flushDraft() {
    clearTimeout(draftTimer);
    saveDraft();
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) flushDraft(); });
  window.addEventListener('pagehide', flushDraft);
  window.addEventListener('beforeunload', (e) => {
    if (!idb && hasDraftData(cur)) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ==================== TOASTS (POPOVER MANUAL + SR FALLBACK) ==================== */
  const hasPopover = 'popover' in HTMLElement.prototype;

  function showToast(text, duration = 3600) {
    const region = $('#toast-region');
    // Remove previous toast to keep mobile screen clean
    region.querySelectorAll('.toast').forEach((el) => dismissToast(el));

    const el = document.createElement('div');
    el.className = 'toast';
    if (hasPopover) el.setAttribute('popover', 'manual');
    const span = document.createElement('span');
    span.textContent = text;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => dismissToast(el));
    el.append(span, closeBtn);
    region.appendChild(el);

    if (hasPopover) {
      try { el.showPopover(); } catch (e) { }
    }

    if (typeof document.ariaNotify === 'function') {
      try { document.ariaNotify(text); } catch (e) { }
    } else {
      const sr = $('#sr-announce');
      sr.textContent = '';
      setTimeout(() => { sr.textContent = text; }, 30);
    }

    let timer = null;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (el.contains(document.activeElement)) return;
        dismissToast(el);
      }, duration);
    };
    el.addEventListener('focusin', () => clearTimeout(timer));
    el.addEventListener('focusout', arm);
    arm();
  }

  function dismissToast(el) {
    if (!el || !el.isConnected) return;
    if (hasPopover) {
      try { el.hidePopover(); } catch (e) { }
    }
    el.remove();
  }

  /* ==================== NATIVE <dialog> HELPERS ==================== */
  function confirmDialog(message, { title = 'Confirm', okText = 'OK', danger = false } = {}) {
    return new Promise((resolve) => {
      const dlg = $('#dlg-confirm');
      $('#dlg-confirm-title').textContent = title;
      $('#dlg-confirm-msg').textContent = message;
      const okBtn = $('#dlg-confirm-ok');
      okBtn.textContent = okText;
      okBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';
      const onClose = () => {
        const val = dlg.returnValue;
        dlg.returnValue = '';
        resolve(val === 'ok');
      };
      dlg.addEventListener('close', onClose, { once: true });
      dlg.showModal();
    });
  }

  // Progressive enhancement fallback for dialog[closedby="any"] where unsupported
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e, dlg) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach((dlg) => {
      let pressedOut = false;
      dlg.addEventListener('pointerdown', (e) => { pressedOut = isOutside(e, dlg); });
      dlg.addEventListener('pointerup', (e) => { if (pressedOut && isOutside(e, dlg)) dlg.close(); });
    });
  }

  /* ==================== IMAGE COMPRESSION & BARCODE ==================== */
  async function readFileBytesSafe(file) {
    // On Android WebView, a freshly captured camera content:// URI can occasionally need a brief moment to flush
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const buf = await file.arrayBuffer();
        if (buf && buf.byteLength > 0) return new Blob([buf], { type: file.type || 'image/jpeg' });
      } catch (e) {}
      await new Promise((r) => setTimeout(r, 180));
    }
    if (file.size > 0) return file;
    throw new Error('Empty camera file');
  }

  function loadImageViaTag(blob) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); res(img); };
      img.onerror = (err) => { URL.revokeObjectURL(url); rej(err || new Error('Image decode failed')); };
      img.src = url;
    });
  }

  async function shrinkPhoto(file) {
    const [maxDimStr, qualStr] = (settings.photoQuality || '1600:0.85').split(':');
    const maxDim = parseInt(maxDimStr, 10) || 1600;
    const quality = parseFloat(qualStr) || 0.85;
    const rawBlob = await readFileBytesSafe(file);

    // Tier 1: createImageBitmap (fast)
    try {
      const bm = await createImageBitmap(rawBlob);
      const scale = Math.min(1, maxDim / Math.max(bm.width, bm.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bm.width * scale));
      c.height = Math.max(1, Math.round(bm.height * scale));
      c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
      if (bm.close) bm.close();
      const out = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/jpeg', quality));
      if (out && out.size > 0) return out;
    } catch (e1) {
      // Tier 2: <img> tag decode fallback (handles huge/oddly-encoded Android camera JPEGs)
      try {
        const img = await loadImageViaTag(rawBlob);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const scale = Math.min(1, maxDim / Math.max(w, h));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * scale));
        c.height = Math.max(1, Math.round(h * scale));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const out = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/jpeg', quality));
        if (out && out.size > 0) return out;
      } catch (e2) {
        // Tier 3: Never drop the user's photo — keep raw JPEG blob directly
        return rawBlob;
      }
    }
    return rawBlob;
  }

  function normCode(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function codesMatchExact(a, b) {
    const ca = normCode(a), cb = normCode(b);
    if (!ca || !cb) return false;
    if (ca === cb) return true;
    if (/^\d+$/.test(ca) && /^\d+$/.test(cb)) {
      const sa = ca.replace(/^0+/, ''), sb = cb.replace(/^0+/, '');
      return Boolean(sa && sa === sb);
    }
    return false;
  }

  async function decodeBarcodeFromFile(file) {
    let safeBlob = file;
    try { safeBlob = await readFileBytesSafe(file); } catch (e) {}
    // 1. Try native BarcodeDetector first if available (instant)
    if ('BarcodeDetector' in window) {
      try {
        const bm = await createImageBitmap(safeBlob);
        const res = await new BarcodeDetector().detect(bm);
        if (bm.close) bm.close();
        if (res && res[0] && res[0].rawValue) return res[0].rawValue.trim();
      } catch (e) { }
    }
    // 2. Offline ZXing fallback (bundled locally in APK + PWA)
    if (window.ZXing) {
      let url;
      try {
        const Z = window.ZXing;
        const hints = new Map();
        hints.set(Z.DecodeHintType.TRY_HARDER, true);
        hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [
          Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8,
          Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E,
          Z.BarcodeFormat.CODE_128, Z.BarcodeFormat.CODE_39,
          Z.BarcodeFormat.QR_CODE
        ]);
        url = URL.createObjectURL(await shrinkPhoto(safeBlob));
        const result = await new Z.BrowserMultiFormatReader(hints).decodeFromImageUrl(url);
        return result && result.getText ? result.getText().trim() : null;
      } catch (e) {
        return null;
      } finally {
        if (url) URL.revokeObjectURL(url);
      }
    }
    return null;
  }

  /* ==================== RENDERING ==================== */
  function setTab(tab) {
    activeTab = tab;
    const isCap = tab === 'capture';
    $('#view-capture').hidden = !isCap;
    $('#view-inventory').hidden = isCap;
    $('#tab-capture').classList.toggle('active', isCap);
    $('#tab-inventory').classList.toggle('active', !isCap);
    $('#tab-capture').setAttribute('aria-current', isCap ? 'page' : 'false');
    $('#tab-inventory').setAttribute('aria-current', !isCap ? 'page' : 'false');
    if (!isCap) renderInventory();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function allKnownStores() {
    const fromProds = [...mem.values()].map((p) => (p.store || '').trim()).filter(Boolean);
    return uniq([...DEFAULT_STORES, ...(settings.stores || []), ...fromProds]);
  }

  function renderStoreSelects() {
    const stores = allKnownStores();
    const top = $('#sel-store');
    if (top) {
      top.innerHTML = stores.map((s) => `<option value="${esc(s)}">🏬 ${esc(s)}</option>`).join('') +
        `<option value="ALL">🏬 All Stores</option>`;
      top.value = (settings.activeStore === 'ALL' || stores.includes(settings.activeStore)) ? settings.activeStore : 'Surulere';
      top.classList.toggle('is-lekki', top.value.toLowerCase() === 'lekki');
      top.classList.toggle('is-all', top.value === 'ALL');
    }
    const fStore = $('#f-store');
    if (fStore) {
      fStore.innerHTML = stores.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
      const want = (cur.store && stores.includes(cur.store)) ? cur.store : (settings.activeStore !== 'ALL' ? settings.activeStore : 'Surulere');
      cur.store = want;
      fStore.value = want;
    }
  }

  function renderHeaderStats() {
    renderStoreSelects();
    const all = activeStoreList();
    const totalUnits = all.reduce((a, p) => a + productUnits(p), 0);
    const stLbl = (!settings.activeStore || settings.activeStore === 'ALL') ? '' : `${settings.activeStore} · `;
    $('#hdr-stats').textContent = `${stLbl}${all.length} product${all.length === 1 ? '' : 's'} · ${totalUnits} in stock`;
    $('#tab-count').textContent = all.length;
  }

  function findDuplicateBySku(sku, excludeSku = null) {
    const target = cleanCode(sku).toLowerCase();
    if (!target) return null;
    for (const p of mem.values()) {
      if (p.sku === excludeSku) continue;
      if (String(p.sku || '').toLowerCase() === target) return p;
    }
    return null;
  }

  function renderSkuDuplicateWarning() {
    const box = $('#sku-dup-warn');
    const dup = findDuplicateBySku(cur.sku, cur.orig);
    if (!dup) {
      box.hidden = true;
      box.dataset.dupSku = '';
      return;
    }
    const t = typeOf(dup.type);
    const qty = productUnits(dup);
    const dupStore = storeOf(dup);
    const info = [dupStore, dup.name, dup.brand, `${qty} ${qty === 1 ? t.unit : t.units}`].filter(Boolean).join(' · ');
    $('#sku-dup-text').textContent = `⚠ SKU "${dup.sku}" already exists (${info})`;
    const openDupBtn = $('#btn-open-dup');
    if (openDupBtn) {
      const activeSt = settings.activeStore && settings.activeStore !== 'ALL' ? settings.activeStore : '';
      openDupBtn.textContent = (activeSt && dupStore !== activeSt) ? `Copy to ${activeSt}` : 'Open existing';
    }
    box.dataset.dupSku = dup.sku;
    box.hidden = false;
  }

  function renderMargin() {
    const pill = $('#margin-pill');
    const p = num(cur.price), c = num(cur.costPrice);
    if (!Number.isNaN(p) && !Number.isNaN(c) && p > 0) {
      const profit = p - c;
      const pct = Math.round((profit / p) * 100);
      pill.hidden = false;
      pill.classList.toggle('neg', profit < 0);
      pill.textContent = `Profit: ${profit >= 0 ? '+' : ''}${formatMoney(profit.toFixed(2))} (${pct}% margin)`;
    } else {
      pill.hidden = true;
    }
  }

  function renderBlitzBar() {
    const loc = activeShelfLabel();
    $('#view-capture').classList.toggle('blitz-on', Boolean(blitzState.on));
    const tBtn = $('#btn-blitz-toggle');
    tBtn.classList.toggle('on', Boolean(blitzState.on));
    tBtn.setAttribute('aria-pressed', String(Boolean(blitzState.on)));
    tBtn.textContent = blitzState.on ? '⚡ Blitz ON' : '⚡ Blitz';

    $('#lbl-name').innerHTML = 'Product name <span class="req">*</span>';

    const badge = $('#active-loc-badge');
    if (loc) {
      const rowCount = countItemsAtLocation(loc);
      badge.hidden = false;
      badge.textContent = `📍 ${loc} · ${rowCount} saved`;
    } else {
      badge.hidden = true;
    }

    $('#blitz-hint').textContent = blitzState.on
      ? (loc ? `Blitz locked on ${loc}: enter Name → snap 1 photo → tap sizes → Save.` : 'Blitz ON: tap a shelf & row above, then enter Name → snap 1 photo → tap sizes → Save.')
      : 'Tap a shelf & row — it stays locked after Save & Next so you don\'t retype it.';

    $('#btn-match-photo').textContent = `🖼️ Match (${mem.size})`;

    $('#store-shelf-chips').innerHTML = STORE_SHELVES.map((s) =>
      `<button type="button" class="chip ${blitzState.shelf === s ? 'on' : ''}" data-bshelf="${esc(s)}">${esc(s)}</button>`
    ).join('');

    $('#store-row-chips').innerHTML = `<button type="button" class="chip ${!blitzState.row ? 'on' : ''}" data-brow="">No row</button>` +
      STORE_ROWS.map((r) =>
        `<button type="button" class="chip ${blitzState.row === r ? 'on' : ''}" data-brow="${esc(r)}">${esc(r)}</button>`
      ).join('');

    const spotBar = $('#store-spot-chips');
    if (blitzState.shelf && isFloorRow(blitzState.row)) {
      spotBar.hidden = false;
      spotBar.innerHTML = `<button type="button" class="chip ${!blitzState.spot ? 'on' : ''}" data-bspot="">All #</button>` +
        FLOOR_SPOTS.map((n) => {
          const fullLoc = `${blitzState.shelf} · ${blitzState.row} #${n}`;
          const cnt = countItemsAtLocation(fullLoc);
          return `<button type="button" class="chip ${blitzState.spot === n ? 'on' : ''}" data-bspot="${n}">#${n}${cnt ? ' ✓' : ''}</button>`;
        }).join('');
    } else {
      spotBar.hidden = true;
    }
  }

  function renderMatchGrid() {
    const all = [...mem.values()].sort((a, b) => (b.ts || 0) - (a.ts || 0));
    const q = ($('#match-search').value || '').trim().toLowerCase();

    const pills = [`<button type="button" class="chip ${matchTypeFilter === '' ? 'on' : ''}" data-mtype="">All (${all.length})</button>`];
    for (const id of TYPE_ORDER) {
      const c = all.filter((p) => p.type === id).length;
      if (c > 0 || matchTypeFilter === id) {
        pills.push(`<button type="button" class="chip ${matchTypeFilter === id ? 'on' : ''}" data-mtype="${esc(id)}">${TYPES[id].icon} ${esc(TYPES[id].label)} (${c})</button>`);
      }
    }
    $('#match-type-chips').innerHTML = pills.join('');

    const filtered = all.filter((p) => {
      if (matchTypeFilter && p.type !== matchTypeFilter) return false;
      if (!q) return true;
      return [p.name, p.sku, p.barcode, p.location, p.brand, ...(p.variants || []).map((v) => v.color + ' ' + (v.location || ''))].join(' ').toLowerCase().includes(q);
    });

    if (!filtered.length) {
      $('#match-grid').innerHTML = `<p class="mut" style="grid-column:1/-1;text-align:center;padding:18px 8px">${all.length ? 'No matching items found — this looks like a new item!' : 'No items captured yet.'}</p>`;
      return;
    }

    $('#match-grid').innerHTML = filtered.map((p) => {
      const u = thumbFor(p);
      const t = typeOf(p.type);
      const qty = productUnits(p);
      const loc = p.location || ((p.variants || []).find((v) => v.location)?.location) || '';
      return `<button type="button" class="match-card" data-match-sku="${esc(p.sku)}">
        <div class="match-img">${u ? `<img class="match-img" src="${u}" alt="" loading="lazy">` : t.icon}</div>
        <div class="match-meta">
          <strong>${esc(p.name)}</strong>
          <span>${p.barcode ? `🏷️ ${esc(p.barcode)} · ` : ''}${qty} ${qty === 1 ? t.unit : t.units}${loc ? ' · ' + esc(loc) : ''}</span>
        </div>
      </button>`;
    }).join('');
  }

  function setCaptureStep(step, { focus = false } = {}) {
    const target = Math.max(1, Math.min(4, Number(step) || 1));
    if (target > 1 && !cur.name.trim() && !cur.orig) {
      captureStep = 1;
      renderStepBar();
      $('#f-name').focus();
      showToast('Enter the product name first.');
      return false;
    }
    captureStep = target;
    cur._step = captureStep;
    renderStepBar();
    markDirty();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (focus && target === 1) setTimeout(() => $('#f-name')?.focus(), 60);
    return true;
  }

  function renderStepBar() {
    document.querySelectorAll('.wizard-pane[data-pane]').forEach((pane) => {
      pane.hidden = Number(pane.dataset.pane) !== captureStep;
    });
    document.querySelectorAll('#wizard-steps [data-wstep]').forEach((pill) => {
      const n = Number(pill.dataset.wstep);
      pill.classList.toggle('on', n === captureStep);
      pill.classList.toggle('done', n < captureStep && (n > 1 || Boolean(cur.name.trim())));
      pill.setAttribute('aria-current', n === captureStep ? 'step' : 'false');
    });
  }

  function renderMatchCardHtml(p, { codeMatched = false, exactCode = false } = {}) {
    const u = thumbFor(p);
    const t = typeOf(p.type);
    const qty = productUnits(p);
    const phCount = allPhotosOf(p).length;
    const loc = p.location || ((p.variants || []).find((v) => v.location)?.location) || '';
    const pStore = storeOf(p);
    const otherStore = settings.activeStore && settings.activeStore !== 'ALL' && pStore !== settings.activeStore;
    const storeTag = otherStore ? `🏬 ${esc(pStore)} (tap to copy) · ` : '';
    return `<button type="button" class="match-card" data-prev-sku="${esc(p.sku)}">
      <div class="match-img">${u ? `<img class="match-img" src="${u}" alt="" loading="lazy">` : t.icon}</div>
      <div class="match-meta">
        ${codeMatched ? `<span class="match-code-badge">${exactCode ? '🎯 Exact' : '🎯 Code'}: ${esc(p.barcode || p.sku)}</span>` : ''}
        <strong>${esc(p.name)}</strong>
        <span>${storeTag}${!codeMatched && p.barcode ? `🏷️ ${esc(p.barcode)} · ` : ''}${qty} ${qty === 1 ? t.unit : t.units} · 📷${phCount}${loc ? ' · ' + esc(loc) : ''}</span>
      </div>
    </button>`;
  }

  function renderNameMatches() {
    const codeBox = $('#code-match-box');
    const codeGrid = $('#code-match-grid');
    const codeTitle = $('#code-match-title');
    const box = $('#name-match-box');
    const emptyHint = $('#name-match-empty');

    const codeRaw = (cur.barcode || '').trim();
    const codeQ = codeRaw.toLowerCase();
    const codeNorm = normCode(codeRaw);
    const nameRaw = (cur.name || '').trim();
    const nameQ = nameRaw.toLowerCase();
    const nameTokens = nameQ.split(/\s+/).filter((t) => t.length >= 2);
    const hasCode = codeQ.length >= 1;
    const hasName = nameTokens.length > 0;

    // 1. Live Code/Barcode matches right under #f-barcode (always visible above mobile keyboard!)
    const codeMatches = [];
    if (hasCode) {
      for (const p of mem.values()) {
        if (p.sku === cur.orig) continue;
        const pCodeRaw = (p.barcode || '').trim();
        const pCode = pCodeRaw.toLowerCase();
        const pCodeNorm = normCode(pCodeRaw);
        const pSku = (p.sku || '').trim().toLowerCase();
        const pSkuNorm = normCode(p.sku);
        const exact = (pCodeRaw && codesMatchExact(pCodeRaw, codeRaw)) || codesMatchExact(p.sku, codeRaw);
        if (exact) {
          codeMatches.push({ p, score: 100, exact: true });
        } else if (codeNorm.length >= 2 && (
          (pCode && pCode.includes(codeQ)) ||
          (pCodeNorm && pCodeNorm.includes(codeNorm)) ||
          pSku.includes(codeQ) ||
          (pSkuNorm && pSkuNorm.includes(codeNorm))
        )) {
          codeMatches.push({ p, score: 75, exact: false });
        } else if (codeQ.length >= 2 && (p.name || '').toLowerCase().includes(codeQ)) {
          codeMatches.push({ p, score: 50, exact: false });
        }
      }
      const activeSt = settings.activeStore && settings.activeStore !== 'ALL' ? settings.activeStore : '';
      codeMatches.sort((a, b) => {
        const aSame = activeSt ? (storeOf(a.p) === activeSt ? 1 : 0) : 0;
        const bSame = activeSt ? (storeOf(b.p) === activeSt ? 1 : 0) : 0;
        return (bSame - aSame) || (b.score - a.score) || ((b.p.ts || 0) - (a.p.ts || 0));
      });
    }

    if (codeMatches.length) {
      const shownCode = codeMatches.slice(0, 8);
      const exactCnt = shownCode.filter((m) => m.exact).length;
      codeBox.hidden = false;
      codeTitle.textContent = exactCnt
        ? `🎯 Exact code match (${exactCnt}) — tap photo to check`
        : `🎯 ${shownCode.length} code match${shownCode.length === 1 ? '' : 'es'} — tap photo to check`;
      codeGrid.innerHTML = shownCode.map((m) => renderMatchCardHtml(m.p, { codeMatched: true, exactCode: m.exact })).join('');
    } else {
      codeBox.hidden = true;
      codeGrid.innerHTML = '';
    }

    // 2. Live Name matches below #f-name
    if (!hasName) {
      box.hidden = true;
      if (codeMatches.length) {
        emptyHint.hidden = true;
      } else {
        emptyHint.hidden = false;
        if (codeRaw.length >= 2) {
          emptyHint.textContent = `✓ No existing products match code "${codeRaw}" — type the product name above to continue!`;
        } else {
          emptyHint.textContent = mem.size
            ? `Enter a product code/barcode (optional) or product name above — I'll check your ${mem.size} saved item${mem.size === 1 ? '' : 's'} & show photos before you create a duplicate.`
            : 'Enter an optional product code, type the product name above, and tap Continue to Details.';
        }
      }
      return;
    }

    const codeMatchSkus = new Set(codeMatches.map((m) => m.p.sku));
    const nameMatches = [];
    for (const p of mem.values()) {
      if (p.sku === cur.orig || codeMatchSkus.has(p.sku)) continue;
      const hay = [p.name, p.brand, p.sku, p.barcode, p.category].join(' ').toLowerCase();
      let score = 0;
      if (p.name.trim().toLowerCase() === nameQ) score = 60;
      else if (nameTokens.every((tk) => hay.includes(tk)) || hay.includes(nameQ)) score = 40;
      if (score > 0) nameMatches.push({ p, score });
    }
    const activeStName = settings.activeStore && settings.activeStore !== 'ALL' ? settings.activeStore : '';
    nameMatches.sort((a, b) => {
      const aSame = activeStName ? (storeOf(a.p) === activeStName ? 1 : 0) : 0;
      const bSame = activeStName ? (storeOf(b.p) === activeStName ? 1 : 0) : 0;
      return (bSame - aSame) || (b.score - a.score) || ((b.p.ts || 0) - (a.p.ts || 0));
    });
    const shownName = nameMatches.slice(0, 12);

    if (!shownName.length) {
      box.hidden = true;
      if (codeMatches.length) {
        emptyHint.hidden = true;
      } else {
        emptyHint.hidden = false;
        const what = [codeRaw ? `code "${codeRaw}"` : '', nameRaw ? `"${nameRaw}"` : ''].filter(Boolean).join(' / ');
        emptyHint.textContent = `✓ No existing products match ${what} — safe to continue as a new product!`;
      }
      return;
    }

    emptyHint.hidden = true;
    box.hidden = false;
    $('#name-match-title').textContent = `⚠ ${shownName.length} similar name match${shownName.length === 1 ? '' : 'es'} — tap a photo to check`;
    $('#name-match-grid').innerHTML = shownName.map(({ p }) => renderMatchCardHtml(p, { codeMatched: false })).join('');
  }

  function scrollTrackTo(trackEl, idx, instant = false) {
    if (!trackEl) return;
    const slides = trackEl.children;
    if (!slides || !slides[idx]) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    trackEl.scrollTo({
      left: slides[idx].offsetLeft,
      behavior: (instant || reduce) ? 'instant' : 'smooth'
    });
  }

  function updatePreviewSlideUI(idx, { announce = false } = {}) {
    const total = previewPhotos.length;
    const cap = $('#prev-slide-caption');
    const prevBtn = $('#btn-prev-slide');
    const nextBtn = $('#btn-next-slide');
    const controls = $('#prev-carousel-controls');
    const zoomBtn = $('#btn-prev-zoom');
    const thumbsNav = $('#prev-thumbs');
    if (!total) {
      previewIndex = 0;
      if (cap) cap.textContent = 'No photos';
      if (controls) controls.hidden = true;
      if (zoomBtn) zoomBtn.hidden = true;
      if (thumbsNav) thumbsNav.hidden = true;
      return;
    }
    const clamped = Math.max(0, Math.min(total - 1, idx));
    const changed = clamped !== previewIndex;
    previewIndex = clamped;
    const ph = previewPhotos[clamped];
    if (cap) cap.textContent = `${clamped + 1} / ${total}${ph.label ? ' · ' + ph.label : ''}`;
    if (controls) controls.hidden = total <= 1;
    if (zoomBtn) zoomBtn.hidden = false;
    if (thumbsNav) thumbsNav.hidden = total <= 1;

    if (prevBtn && nextBtn) {
      const prevWasFocused = document.activeElement === prevBtn;
      const nextWasFocused = document.activeElement === nextBtn;
      prevBtn.disabled = clamped <= 0;
      nextBtn.disabled = clamped >= total - 1;
      if (prevWasFocused && prevBtn.disabled && !nextBtn.disabled) nextBtn.focus();
      if (nextWasFocused && nextBtn.disabled && !prevBtn.disabled) prevBtn.focus();
    }

    if (thumbsNav) {
      thumbsNav.querySelectorAll('[data-thumb-idx]').forEach((btn) => {
        const isCur = Number(btn.dataset.thumbIdx) === clamped;
        btn.setAttribute('aria-current', isCur ? 'true' : 'false');
        if (isCur) {
          try { btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); } catch (e) {}
        }
      });
    }

    const urlBar = $('#prev-url-bar');
    if (urlBar) {
      if (ph && ph.httpsUrl) {
        urlBar.hidden = false;
        urlBar.innerHTML = `<span style="color:var(--ok);font-weight:600">🔗 HTTPS URL ready</span><code style="flex:1;min-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(ph.httpsUrl)}</code><button type="button" class="btn btn-sm" data-copy-url="${esc(ph.httpsUrl)}">Copy URL</button>`;
      } else if (total > 0) {
        urlBar.hidden = false;
        urlBar.innerHTML = `<span>📁 Synced in Firestore/device only (no public HTTPS URL yet — add free Cloudinary in Settings for WooCommerce CSV URLs)</span>`;
      } else {
        urlBar.hidden = true;
        urlBar.innerHTML = '';
      }
    }

    if (announce && changed) {
      const st = $('#prev-slide-status');
      if (st) st.textContent = `Photo ${clamped + 1} of ${total}${ph.label ? ': ' + ph.label : ''}`;
    }
  }

  function updateFullImgUI(idx, { announce = false } = {}) {
    const total = previewPhotos.length;
    if (!total) return;
    const clamped = Math.max(0, Math.min(total - 1, idx));
    const changed = clamped !== fullImgIndex;
    fullImgIndex = clamped;
    const ph = previewPhotos[clamped];
    $('#fullimg-caption').textContent = `${clamped + 1} / ${total}${ph.label ? ' · ' + ph.label : ''}`;
    const prevBtn = $('#btn-full-prev');
    const nextBtn = $('#btn-full-next');
    const controls = $('#fullimg-controls');
    if (controls) controls.hidden = total <= 1;
    if (prevBtn && nextBtn) {
      const pFoc = document.activeElement === prevBtn;
      const nFoc = document.activeElement === nextBtn;
      prevBtn.disabled = clamped <= 0;
      nextBtn.disabled = clamped >= total - 1;
      if (pFoc && prevBtn.disabled && !nextBtn.disabled) nextBtn.focus();
      if (nFoc && nextBtn.disabled && !prevBtn.disabled) prevBtn.focus();
    }
    $('#fullimg-hint').textContent = total > 1
      ? 'Swipe left or right to inspect every photo clearly'
      : 'Pinch to zoom or tap ✕ to close';
    if (announce && changed) {
      const st = $('#fullimg-status');
      if (st) st.textContent = `Photo ${clamped + 1} of ${total}${ph.label ? ': ' + ph.label : ''}`;
    }
  }

  function openFullImgViewer(startIdx = 0) {
    if (!previewPhotos.length) return;
    const track = $('#fullimg-track');
    track.innerHTML = previewPhotos.map((ph, i) => `
      <div class="fullimg-slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${previewPhotos.length}">
        <img src="${ph.url}" alt="${esc(ph.label)}" decoding="async">
      </div>`).join('');
    fullImgIndex = Math.max(0, Math.min(previewPhotos.length - 1, startIdx));
    updateFullImgUI(fullImgIndex, { announce: false });
    const dlg = $('#dlg-full-img');
    if (!dlg.open) dlg.showModal();
    requestAnimationFrame(() => scrollTrackTo(track, fullImgIndex, true));
  }

  function openProductPreview(sku, { fromInventory = false } = {}) {
    const p = mem.get(sku);
    if (!p) return;
    previewUrls.forEach((u) => URL.revokeObjectURL(u));
    previewUrls = [];
    previewPhotos = [];
    previewIndex = 0;
    previewFromInventory = fromInventory;
    previewSku = sku;

    const t = typeOf(p.type);
    const qty = productUnits(p);
    $('#dlg-prev-title').textContent = p.name;
    const meta = [p.barcode ? `Code ${p.barcode}` : '', p.sku, p.category || t.label, p.brand, p.price ? formatMoney(p.price) : ''].filter(Boolean).join(' · ');
    $('#dlg-prev-meta').textContent = meta;

    for (const v of (p.variants || [])) {
      for (const slotId of slotOrderFor(p, v)) {
        const httpsUrl = (v.photoUrls && v.photoUrls[slotId]) || '';
        const hasBlob = Boolean(v.photos && v.photos[slotId]);
        if (hasBlob || httpsUrl) {
          const u = hasBlob ? URL.createObjectURL(v.photos[slotId]) : httpsUrl;
          if (hasBlob) previewUrls.push(u);
          const lbl = [v.color, slotLabel(p.type, slotId)].filter(Boolean).join(' · ');
          previewPhotos.push({ url: u, label: lbl, httpsUrl });
        }
      }
    }

    const gal = $('#prev-gallery');
    const thumbs = $('#prev-thumbs');
    if (previewPhotos.length) {
      gal.innerHTML = previewPhotos.map((ph, i) => `
        <div class="prev-slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${previewPhotos.length}" data-slide-idx="${i}" title="Tap to view full screen">
          <img src="${ph.url}" alt="${esc(ph.label)}" decoding="async">
        </div>`).join('');
      thumbs.innerHTML = previewPhotos.map((ph, i) => `
        <button type="button" class="prev-thumb-btn" data-thumb-idx="${i}" aria-label="View photo ${i + 1}: ${esc(ph.label)}" aria-current="${i === 0 ? 'true' : 'false'}">
          <img src="${ph.url}" alt="">
        </button>`).join('');
    } else {
      gal.innerHTML = `<div class="prev-empty-slide">No photos saved for this product yet.</div>`;
      thumbs.innerHTML = '';
    }
    updatePreviewSlideUI(0, { announce: false });

    const lines = (p.variants || []).map((v) => {
      const vName = v.color || 'Default';
      if (p.sizeMode === 'onesize') {
        const loc = v.location || p.location || '';
        return `<strong>${esc(vName)}:</strong> ${variantUnits(v, 'onesize')} ${t.units}${loc ? ` (📍 ${esc(loc)})` : ''}`;
      }
      const szText = (v.sizes || []).map((s) => `${esc(s.size)}×${s.qty}${s.location ? ` [${esc(s.location)}]` : ''}`).join(', ') || 'No sizes';
      const baseLoc = v.location || p.location || '';
      return `<strong>${esc(vName)}:</strong> ${szText}${baseLoc ? ` · 📍 ${esc(baseLoc)}` : ''}`;
    });
    $('#prev-stock').innerHTML = `<div><strong>Total:</strong> ${qty} ${qty === 1 ? t.unit : t.units}</div>` + lines.map((l) => `<div>${l}</div>`).join('');

    const pStore = storeOf(p);
    const targetStore = settings.activeStore && settings.activeStore !== 'ALL' ? settings.activeStore : '';
    const isCrossStore = Boolean(targetStore && pStore !== targetStore);
    const copyStoreBtn = $('#btn-prev-copy-store');
    const openBtn = $('#btn-prev-open');
    if (copyStoreBtn) {
      copyStoreBtn.hidden = !isCrossStore;
      if (isCrossStore) {
        const phTotal = allPhotosOf(p).length;
        copyStoreBtn.textContent = phTotal
          ? `🏬 Copy to ${targetStore} (Reuse ${phTotal} Photo${phTotal === 1 ? '' : 's'})`
          : `🏬 Copy to ${targetStore} (Same Details)`;
      }
    }
    if (openBtn) {
      openBtn.hidden = isCrossStore;
      openBtn.className = 'btn btn-primary btn-full';
      openBtn.textContent = fromInventory
        ? '✎ Edit / Update Stock'
        : '✓ Yes, Same Product — Add Stock / Edit';
    }
    $('#btn-prev-dup').hidden = isCrossStore && !fromInventory;
    $('#btn-prev-dup').textContent = fromInventory
      ? '⧉ Duplicate as New Product'
      : '⧉ Not Same — Duplicate Details as New';
    $('#btn-prev-close').textContent = fromInventory
      ? 'Close'
      : '✕ Different Product — Continue Blank';

    $('#dlg-prod-preview').showModal();
    requestAnimationFrame(() => scrollTrackTo(gal, 0, true));
  }

  /* ==================== COMPARE & MERGE EXISTING PRODUCTS ==================== */
  function nameSimilarity(a, b) {
    const clean = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
    const ca = clean(a), cb = clean(b);
    if (!ca || !cb) return 0;
    if (ca === cb) return 1;
    if (ca.includes(cb) || cb.includes(ca)) {
      const ratio = Math.min(ca.length, cb.length) / Math.max(ca.length, cb.length);
      if (ratio >= 0.45) return 0.72 + ratio * 0.25;
    }
    const ta = new Set(ca.split(/\s+/).filter((w) => w.length >= 2));
    const tb = new Set(cb.split(/\s+/).filter((w) => w.length >= 2));
    if (!ta.size || !tb.size) return 0;
    let inter = 0;
    for (const w of ta) if (tb.has(w)) inter++;
    return inter / (ta.size + tb.size - inter);
  }

  async function computePhotoSig(blob) {
    if (!blob) return null;
    if (imgSigCache.has(blob)) return imgSigCache.get(blob);
    try {
      const bm = await createImageBitmap(blob);
      // 1. 9x8 grayscale dHash (64 bits)
      const c1 = document.createElement('canvas');
      c1.width = 9; c1.height = 8;
      const g1 = c1.getContext('2d', { willReadFrequently: true });
      g1.drawImage(bm, 0, 0, 9, 8);
      const d1 = g1.getImageData(0, 0, 9, 8).data;
      const bits = new Uint8Array(64);
      let bi = 0;
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const iL = (y * 9 + x) * 4, iR = (y * 9 + x + 1) * 4;
          const lumL = d1[iL] * 0.299 + d1[iL + 1] * 0.587 + d1[iL + 2] * 0.114;
          const lumR = d1[iR] * 0.299 + d1[iR + 1] * 0.587 + d1[iR + 2] * 0.114;
          bits[bi++] = lumL > lumR ? 1 : 0;
        }
      }

      // 2. 16x16 center-cropped RGB colour histogram (4x4x4 = 64 bins)
      const c2 = document.createElement('canvas');
      c2.width = 16; c2.height = 16;
      const g2 = c2.getContext('2d', { willReadFrequently: true });
      const sx = bm.width * 0.12, sy = bm.height * 0.12, sw = bm.width * 0.76, sh = bm.height * 0.76;
      g2.drawImage(bm, sx, sy, sw, sh, 0, 0, 16, 16);
      if (bm.close) bm.close();
      const d2 = g2.getImageData(0, 0, 16, 16).data;
      const hist = new Float32Array(64);
      for (let i = 0; i < d2.length; i += 4) {
        const bin = ((d2[i] >> 6) << 4) | ((d2[i + 1] >> 6) << 2) | (d2[i + 2] >> 6);
        hist[bin] += 1;
      }
      let norm = 0;
      for (let i = 0; i < 64; i++) norm += hist[i] * hist[i];
      norm = Math.sqrt(norm) || 1;
      for (let i = 0; i < 64; i++) hist[i] /= norm;

      const sig = { bits, hist };
      imgSigCache.set(blob, sig);
      return sig;
    } catch (e) {
      return null;
    }
  }

  function photoSimilarity(sigA, sigB) {
    if (!sigA || !sigB) return 0;
    let sameBits = 0;
    for (let i = 0; i < 64; i++) if (sigA.bits[i] === sigB.bits[i]) sameBits++;
    const hashSim = sameBits / 64;
    let dot = 0;
    for (let i = 0; i < 64; i++) dot += sigA.hist[i] * sigB.hist[i];
    return hashSim * 0.55 + dot * 0.45;
  }

  async function findCandidateMatches() {
    const all = activeStoreList();
    const sigs = new Map();
    for (const p of all) {
      const first = allPhotosOf(p)[0];
      if (first) sigs.set(p.sku, await computePhotoSig(first.blob));
    }

    const pairs = [];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        if (storeOf(a).toLowerCase() !== storeOf(b).toLowerCase()) continue;
        if (dismissedDupPairs.has(pairKey(a.sku, b.sku))) continue;

        const reasons = [];
        let score = 0;

        if (a.barcode && b.barcode && codesMatchExact(a.barcode, b.barcode)) {
          reasons.push('Same Barcode');
          score = Math.max(score, 1.0);
        }

        const sameType = a.type === b.type;
        const nSim = nameSimilarity(a.name, b.name);
        if (nSim >= 0.52) {
          reasons.push(`Name ${Math.round(nSim * 100)}%`);
          score = Math.max(score, nSim);
        }

        if (sameType) {
          const pSim = photoSimilarity(sigs.get(a.sku), sigs.get(b.sku));
          if (pSim >= 0.80 || (pSim >= 0.72 && (nSim >= 0.30 || (a.brand && a.brand.toLowerCase() === b.brand.toLowerCase())))) {
            reasons.push(`Photo ${Math.round(pSim * 100)}%`);
            score = Math.max(score, pSim);
          }
        }

        if (reasons.length) {
          pairs.push({ a, b, score, reasons });
        }
      }
    }

    pairs.sort((x, y) => y.score - x.score);
    return pairs.slice(0, 30);
  }

  async function mergeProducts(keepSku, dropSku) {
    const keep = mem.get(keepSku);
    const drop = mem.get(dropSku);
    if (!keep || !drop || keepSku === dropSku) return;

    const merged = {
      ...keep,
      ts: Date.now(),
      category: keep.category || drop.category,
      brand: keep.brand || drop.brand,
      price: keep.price || drop.price,
      costPrice: keep.costPrice || drop.costPrice,
      location: keep.location || drop.location,
      barcode: keep.barcode || drop.barcode,
      gender: keep.gender || drop.gender,
      material: keep.material || drop.material,
      condition: keep.condition || drop.condition,
      notes: keep.notes && drop.notes && keep.notes !== drop.notes
        ? `${keep.notes} | ${drop.notes}`
        : (keep.notes || drop.notes),
      variants: keep.variants.map((v) => ({
        ...v,
        sizes: (v.sizes || []).map((s) => ({ ...s })),
        photos: { ...(v.photos || {}) },
        photoUrls: { ...(v.photoUrls || {}) },
        photoDocIds: { ...(v.photoDocIds || {}) },
        aiSlots: Array.isArray(v.aiSlots) ? [...v.aiSlots] : []
      }))
    };

    const keepBaseLoc = (keep.location || '').trim();
    const dropBaseLoc = (drop.location || '').trim();

    for (const dv of (drop.variants || [])) {
      const dColor = (dv.color || '').trim();
      const dLoc = (dv.location || dropBaseLoc || '').trim();
      const matchVar = merged.variants.find((kv) => (kv.color || '').trim().toLowerCase() === dColor.toLowerCase());

      if (matchVar) {
        const kvBaseLoc = (matchVar.location || keepBaseLoc || '').trim();
        if (merged.sizeMode === 'onesize' && drop.sizeMode === 'onesize') {
          matchVar.qty = (Number(matchVar.qty) || 0) + (Number(dv.qty) || 0);
          if (dLoc && kvBaseLoc && dLoc.toLowerCase() !== kvBaseLoc.toLowerCase() && !kvBaseLoc.toLowerCase().includes(dLoc.toLowerCase())) {
            matchVar.location = `${kvBaseLoc}, ${dLoc}`;
          } else if (!kvBaseLoc && dLoc) {
            matchVar.location = dLoc;
          }
        } else {
          // Promote to sized mode if either has sizes
          if (merged.sizeMode !== 'sized') {
            merged.sizeMode = 'sized';
            if (matchVar.qty > 0 && !matchVar.sizes.length) {
              matchVar.sizes.push({ size: 'One Size', qty: matchVar.qty, location: kvBaseLoc });
            }
          }
          const dSizes = (dv.sizes && dv.sizes.length)
            ? dv.sizes
            : (dv.qty > 0 ? [{ size: 'One Size', qty: dv.qty, location: dLoc }] : []);
          for (const ds of dSizes) {
            const sLoc = (ds.location || dLoc || '').trim();
            const ex = matchVar.sizes.find((ks) =>
              ks.size.toLowerCase() === ds.size.toLowerCase() &&
              (ks.location || kvBaseLoc || '').trim().toLowerCase() === sLoc.toLowerCase()
            );
            if (ex) {
              ex.qty += (Number(ds.qty) || 0);
              if (!ex.location && sLoc) ex.location = sLoc;
            } else {
              matchVar.sizes.push({ size: ds.size, qty: Number(ds.qty) || 0, location: sLoc });
            }
          }
          sortSizes(matchVar.sizes);
          matchVar.qty = matchVar.sizes.reduce((acc, s) => acc + s.qty, 0);
        }

        // Preserve any photos from drop that keep doesn't have (or store as extra-N)
        for (const [slotId, blob] of Object.entries(dv.photos || {})) {
          if (!blob || slotId === 'cover') continue;
          const targetSlot = !matchVar.photos[slotId] ? slotId : nextExtraSlotId(matchVar);
          matchVar.photos[targetSlot] = blob;
          if (dv.photoUrls && dv.photoUrls[slotId]) matchVar.photoUrls[targetSlot] = dv.photoUrls[slotId];
        }
      } else {
        // Append distinct colour variant with its exact shelf & photos
        merged.variants.push({
          color: dColor || 'Variant',
          location: dLoc,
          qty: dv.qty != null ? Number(dv.qty) : 0,
          sizes: (dv.sizes || []).map((s) => ({ size: s.size, qty: Number(s.qty) || 0, location: (s.location || '').trim() })),
          photos: { ...(dv.photos || {}) },
          photoUrls: { ...(dv.photoUrls || {}) },
          photoDocIds: {},
          thumbDataUrl: dv.thumbDataUrl || '',
          aiSlots: Array.isArray(dv.aiSlots) ? [...dv.aiSlots] : []
        });
      }
    }

    // Write merged record FIRST before deleting dropped duplicate (crash-safe)
    await dbPut(merged);
    await dbDelete(dropSku);
    renderInventory();
    renderCapture();
    showToast(`Merged "${drop.name}" into "${merged.name}"!`);
  }

  function renderDupSideHtml(p, tagLabel) {
    const t = typeOf(p.type);
    const u = thumbFor(p);
    const qty = productUnits(p);
    const ph = allPhotosOf(p).length;
    const locs = uniq([
      ...(p.variants || []).flatMap((v) => (v.sizes || []).map((s) => (s.location || '').trim())),
      ...(p.variants || []).map((v) => (v.location || p.location || '').trim()),
      (p.location || '').trim()
    ]).join(', ');
    return `<div class="dup-side">
      <div class="dup-side-img" data-prev-sku="${esc(p.sku)}" title="Tap to preview all photos">${u ? `<img class="dup-side-img" src="${u}" alt="">` : t.icon}</div>
      <div class="dup-side-info">
        <strong>${esc(tagLabel)}: ${esc(p.name)}</strong>
        <div class="mut">${esc(p.sku)} · ${qty} ${qty === 1 ? t.unit : t.units} · 📷${ph}</div>
        ${locs ? `<div class="mut">📍 ${esc(locs)}</div>` : ''}
      </div>
    </div>`;
  }

  function renderManualMergePicker() {
    const all = [...mem.values()].sort((a, b) => a.name.localeCompare(b.name));
    const opts = '<option value="">Select product…</option>' + all.map((p) =>
      `<option value="${esc(p.sku)}">${esc(p.name)} (${esc(p.sku)} · ${productUnits(p)} in stock)</option>`
    ).join('');
    const sA = $('#mm-keep'), sB = $('#mm-drop');
    const kA = sA.value, kB = sB.value;
    sA.innerHTML = opts;
    sB.innerHTML = opts;
    if (mem.has(kA)) sA.value = kA;
    if (mem.has(kB)) sB.value = kB;
    updateManualMergePreview();
  }

  function updateManualMergePreview() {
    const a = mem.get($('#mm-keep').value);
    const b = mem.get($('#mm-drop').value);
    const box = $('#mm-preview');
    if (a && b && a.sku !== b.sku) {
      box.hidden = false;
      box.innerHTML = renderDupSideHtml(a, 'Keep A') + renderDupSideHtml(b, 'Merge B');
    } else {
      box.hidden = true;
      box.innerHTML = '';
    }
  }

  async function openCompareDuplicatesModal() {
    const dlg = $('#dlg-dups');
    $('#dups-summary').textContent = `Comparing ${mem.size} saved products (names, barcodes & photos)…`;
    $('#dups-list').innerHTML = '<p class="mut" style="text-align:center;padding:16px">Scanning…</p>';
    renderManualMergePicker();
    if (!dlg.open) dlg.showModal();

    const pairs = await findCandidateMatches();
    if (!pairs.length) {
      $('#dups-summary').textContent = `Scanned ${mem.size} products — no automatic duplicates found!`;
      $('#dups-list').innerHTML = '<p class="mut" style="text-align:center;padding:14px">No matching duplicates detected. You can still pick any 2 items below under Manual Compare &amp; Merge.</p>';
      return;
    }

    $('#dups-summary').textContent = `Found ${pairs.length} possible match${pairs.length === 1 ? '' : 'es'} — tap any photo to inspect all angles before merging.`;
    $('#dups-list').innerHTML = pairs.map(({ a, b, reasons }) => `
      <div class="dup-card">
        <div class="dup-card-head">
          <span class="tag tag-zero">${esc(reasons.join(' · '))}</span>
          <span class="mut">${esc(typeOf(a.type).icon)} ${esc(typeOf(a.type).label)}</span>
        </div>
        <div class="dup-pair">
          ${renderDupSideHtml(a, 'A')}
          ${renderDupSideHtml(b, 'B')}
        </div>
        <div class="dup-actions">
          <button type="button" class="btn-sm btn-primary" data-merge-keep="${esc(a.sku)}" data-merge-drop="${esc(b.sku)}">Keep A (+B)</button>
          <button type="button" class="btn-sm" data-merge-keep="${esc(b.sku)}" data-merge-drop="${esc(a.sku)}">Keep B (+A)</button>
          <button type="button" class="btn-sm" data-dup-skip="${esc(pairKey(a.sku, b.sku))}" title="Not the same product">✕ Same? No</button>
        </div>
      </div>`).join('');
  }

  function renderCapture() {
    renderBlitzBar();
    renderStepBar();
    const t = typeOf(cur.type);
    const v = V();

    // Edit banner
    const eb = $('#edit-banner');
    if (cur.orig) {
      eb.hidden = false;
      $('#edit-banner-title').textContent = `Editing: ${cur.name || cur.orig}`;
      $('#edit-banner-sku').textContent = `SKU ${cur.orig}`;
      $('#btn-save').textContent = 'Update Product';
      $('#btn-clear').textContent = 'Cancel';
    } else {
      eb.hidden = true;
      $('#btn-save').textContent = (pendingImport && cur._zipItemId != null)
        ? 'Save & Next ZIP Item'
        : 'Save & Next Product';
      $('#btn-clear').textContent = 'Clear';
    }
    renderZipReviewBanner();

    // Type selector pills (+ Add Type card)
    $('#type-grid').innerHTML = TYPE_ORDER.map((id) => {
      const item = TYPES[id];
      const on = cur.type === id;
      return `<button type="button" class="type-pill ${on ? 'on' : ''}" role="radio" aria-checked="${on}" data-type="${esc(id)}">
        <span class="t-ico" aria-hidden="true">${esc(item.icon)}</span>
        <span class="t-lbl">${esc(item.label)}</span>
      </button>`;
    }).join('') + `<button type="button" class="type-pill type-pill-add" id="btn-grid-add-type" aria-label="Add new product type">
      <span class="t-ico" aria-hidden="true">＋</span>
      <span class="t-lbl">Add Type</span>
    </button>`;

    // Form fields (auto-form SKU from product name unless manually entered)
    if (!cur.skuManual && !cur.orig) {
      cur.sku = cur.name.trim() ? nextAutoSku(cur.type, null, cur.name, cur.store) : '';
    }
    $('#f-name').value = cur.name;
    $('#f-sku').value = cur.sku;
    $('#f-category').value = cur.category;
    $('#f-category').placeholder = (categoriesForType(cur.type)[0] || 'Category') + '…';
    $('#f-brand').value = cur.brand;
    $('#f-price').value = cur.price;
    $('#f-cost').value = cur.costPrice;
    $('#f-location').value = cur.location;
    renderStoreSelects();
    $('#f-barcode').value = cur.barcode;
    $('#f-material').value = cur.material;
    $('#f-condition').value = cur.condition;
    $('#f-notes').value = cur.notes;
    renderNameMatches();
    renderSkuDuplicateWarning();
    renderMargin();

    // Quick-tap category chips for current type
    const typeCats = categoriesForType(cur.type);
    $('#cat-chips').innerHTML = typeCats.map((c) => {
      const on = cur.category.trim().toLowerCase() === c.toLowerCase();
      return `<button type="button" class="chip ${on ? 'on' : ''}" data-pick-cat="${esc(c)}">${esc(c)}</button>`;
    }).join('');

    // Gender chips
    $('#gender-chips').innerHTML = GENDERS.map((g) =>
      `<button type="button" class="chip ${cur.gender === g ? 'on' : ''}" data-gender="${esc(g)}">${esc(g)}</button>`
    ).join('');

    // Datalists
    const P = [...mem.values()];
    $('#dl-cats').innerHTML = typeCats.map((c) => `<option value="${esc(c)}">`).join('');
    $('#dl-brands').innerHTML = uniq(P.map((p) => p.brand)).map((b) => `<option value="${esc(b)}">`).join('');
    const storeCombos = STORE_SHELVES.flatMap((sh) => STORE_ROWS.map((rw) => `${sh} · ${rw}`));
    $('#dl-locs').innerHTML = uniq([
      activeShelfLabel(),
      ...P.map((p) => p.location),
      ...P.flatMap((p) => (p.variants || []).map((vr) => vr.location)),
      ...P.flatMap((p) => (p.variants || []).flatMap((vr) => (vr.sizes || []).map((s) => s.location))),
      ...storeCombos
    ]).map((l) => `<option value="${esc(l)}">`).join('');
    $('#dl-materials').innerHTML = uniq([...DEFAULT_MATERIALS, ...P.map((p) => p.material)]).map((m) => `<option value="${esc(m)}">`).join('');

    // Variants
    const varHtml = cur.variants.map((vr, i) => {
      const cnt = variantUnits(vr, cur.sizeMode);
      const label = vr.color.trim() || (cur.variants.length === 1 ? 'Default' : `Variant ${i + 1}`);
      const vloc = (vr.location || '').trim();
      return `<button type="button" class="chip ${i === cur.vi ? 'on' : ''}" data-vi="${i}">${esc(label)} · ${cnt}${vloc ? ` · 📍${esc(vloc)}` : ''}</button>`;
    }).join('');
    $('#var-chips').innerHTML = varHtml;
    const s3Chips = $('#step3-var-chips');
    if (s3Chips) {
      s3Chips.hidden = cur.variants.length <= 1;
      s3Chips.innerHTML = cur.variants.length > 1 ? varHtml : '';
    }
    $('#f-color').value = v.color;
    const curColLow = v.color.trim().toLowerCase();
    const colorChipsEl = $('#color-quick-chips');
    if (colorChipsEl) {
      colorChipsEl.innerHTML = DEFAULT_COLORS.map((c) => `<button type="button" class="chip ${curColLow === c.toLowerCase() ? 'on' : ''}" data-color="${esc(c)}">${esc(c)}</button>`).join('');
    }
    $('#f-var-location').value = v.location || '';
    $('#f-var-location').placeholder = cur.location.trim()
      ? `Inherits "${cur.location.trim()}" — or set another shelf`
      : 'Same as product shelf, or e.g. Rack B4';
    $('#btn-rm-var').hidden = cur.variants.length <= 1;

    const tagName = v.color.trim() ? `— ${v.color.trim()}` : '';
    $('#lbl-stock-for').textContent = tagName;
    $('#lbl-photo-for').textContent = tagName;

    // Sizing Mode
    const isOne = cur.sizeMode === 'onesize';
    $('#mode-onesize').classList.toggle('on', isOne);
    $('#mode-sized').classList.toggle('on', !isOne);
    $('#box-onesize').hidden = !isOne;
    $('#box-sized').hidden = isOne;

    if (isOne) {
      $('#os-qty').value = Math.max(0, Math.floor(Number(v.qty) || 0));
      $('#onesize-unit-hint').textContent = `Counted in ${t.units} (no size breakdown needed)`;
    } else {
      renderSizedPanel(t, v);
    }

    renderPhotoGrid(t, v);
    renderHeaderStats();
  }

  function renderSizedPanel(t, v) {
    // Preset tabs
    const presetOrder = cur.type === 'belts'
      ? ['belt_cm', 'belt_in', 'alpha']
      : cur.type === 'jewelry'
        ? ['bracelet_cm', 'alpha']
        : cur.type === 'shoes'
          ? ['eu', 'us', 'uk']
          : uniq([t.defaultPreset, 'alpha', 'eu', 'belt_cm', 'belt_in', 'bracelet_cm']);
    if (!SIZE_PRESETS[cur.preset]) cur.preset = presetOrder[0];

    $('#preset-tabs').innerHTML = presetOrder.map((pid) =>
      `<button type="button" class="chip ${cur.preset === pid ? 'on' : ''}" data-preset="${pid}">${esc(SIZE_PRESETS[pid].label)}</button>`
    ).join('');

    const qtyMap = new Map();
    for (const s of v.sizes) {
      const k = s.size.toLowerCase();
      qtyMap.set(k, (qtyMap.get(k) || 0) + (Number(s.qty) || 0));
    }
    $('#size-grid').innerHTML = SIZE_PRESETS[cur.preset].sizes.map((sz) => {
      const q = qtyMap.get(sz.toLowerCase()) || 0;
      return `<button type="button" class="sz-pill ${q > 0 ? 'has' : ''}" data-qsize="${esc(sz)}">
        ${esc(sz)}${q > 0 ? `<span class="sz-badge">${q}</span>` : ''}
      </button>`;
    }).join('');

    const total = v.sizes.reduce((a, s) => a + s.qty, 0);
    const activeLoc = activeShelfLabel();
    const defaultLocHint = (activeLoc || v.location || cur.location || '').trim();
    const hintEl = $('#size-shelf-hint');
    if (hintEl) {
      hintEl.innerHTML = activeLoc
        ? `Tap a size to add +1 on <strong>📍 ${esc(activeLoc)}</strong>. Change the shelf/row above or tap <strong>＋ Shelf</strong> on any size row to add the same size on another shelf/row.`
        : `Tap a size to add +1 to stock. Pick a shelf/row above or tap <strong>＋ Shelf</strong> on any size row to put the same size on different shelves &amp; rows.`;
    }
    const customLocInput = $('#f-custom-loc');
    if (customLocInput) {
      customLocInput.placeholder = activeLoc
        ? `📍 Shelf / row (defaults to ${activeLoc})`
        : '📍 Shelf / row for custom size (optional)';
    }
    $('#selected-sizes').innerHTML = v.sizes.length
      ? v.sizes.map((s, i) => `
          <div class="sz-row">
            <div class="sz-info">
              <div class="sz-head">
                <span>Size <strong>${esc(s.size)}</strong></span>
                <button type="button" class="sz-split-btn" data-ssplit="${i}" title="Add size ${esc(s.size)} on another shelf or row">＋ Shelf</button>
              </div>
              <input class="sz-loc-in" list="dl-locs" data-sloc="${i}" value="${esc(s.location || '')}" placeholder="${esc(defaultLocHint ? '📍 ' + defaultLocHint : '📍 Shelf / row (e.g. Left 1 · R2)')}" aria-label="Shelf and row for size ${esc(s.size)}">
            </div>
            <span class="sz-ctrl">
              <button type="button" data-sd="${i}" data-step="-1" aria-label="Decrease">−</button>
              <span class="sz-n">${s.qty}</span>
              <button type="button" data-sd="${i}" data-step="1" aria-label="Increase">+</button>
              <button type="button" data-srm="${i}" aria-label="Remove size">✕</button>
            </span>
          </div>`).join('') + `<p class="mut" style="margin:8px 0 0"><strong>${total}</strong> ${total === 1 ? t.unit : t.units} in this variant</p>`
      : `<p class="mut" style="margin:6px 0 0">No sizes added yet — tap sizes above or type a custom size.</p>`;

    const canCopy = !v.sizes.length && cur.variants.some((ov, idx) => idx !== cur.vi && ov.sizes.length > 0);
    $('#btn-copy-sizes').hidden = !canCopy;
  }

  function renderPhotoGrid(t, v) {
    slotUrls.forEach((u) => URL.revokeObjectURL(u));
    slotUrls = [];
    const aiSet = new Set(v.aiSlots || []);

    const ids = slotOrderFor(cur, v);
    const cards = ids.map((slotId) => {
      const blob = v.photos[slotId];
      const lbl = slotLabel(cur.type, slotId);
      if (blob) {
        const u = URL.createObjectURL(blob);
        slotUrls.push(u);
        return `<div class="slot has" data-preview="${esc(slotId)}" role="button" tabindex="0" style="background-image:url(${u})" aria-label="View ${esc(lbl)} photo">
          ${aiSet.has(slotId) ? '<span class="slot-ai-tag">AI</span>' : ''}
          <button type="button" class="slot-x" data-px="${esc(slotId)}" aria-label="Remove ${esc(lbl)} photo">✕</button>
          <span class="slot-lbl">✓ ${esc(lbl)}</span>
        </div>`;
      }
      return `<label class="slot" data-slot="${esc(slotId)}">
        <span aria-hidden="true" style="font-size:20px">📷</span>
        <span class="slot-lbl">${esc(lbl)}</span>
        <input type="file" accept="image/*" capture="environment" hidden>
      </label>`;
    });

    // Always append "+ Extra photo" camera button
    cards.push(`<label class="slot slot-add" data-slot="__extra__">
      <span aria-hidden="true" style="font-size:22px">＋</span>
      <span class="slot-lbl">Add Extra Photo</span>
      <input type="file" accept="image/*" capture="environment" hidden>
    </label>`);

    $('#photo-grid').innerHTML = cards.join('');
    updateAiBarState();
    updateFreeBgBarState();
  }

  /* ==================== FREE ON-DEVICE WHITE-BG STUDIO CLEANER ==================== */
  let freeBgBusy = false;

  function updateFreeBgBarState(customMsg = null) {
    const btn = $('#btn-free-bg-all');
    const st = $('#free-bg-status');
    const photoKeys = Object.keys(V().photos || {}).filter((k) => V().photos[k]);
    btn.disabled = freeBgBusy || aiBusy || !photoKeys.length;
    btn.textContent = photoKeys.length
      ? `✂️ Free White BG (${photoKeys.length} Photo${photoKeys.length === 1 ? '' : 's'} · $0)`
      : '✂️ Free White BG (Snap a photo first)';
    if (customMsg) {
      st.textContent = customMsg;
    } else if (!photoKeys.length) {
      st.textContent = '100% free & unlimited on-device studio cutout (no API key needed).';
    } else {
      st.textContent = 'Strips shelf/hand background & centers on pure white studio canvas ($0).';
    }
  }

  async function cleanSingleSlotFreeBg(slotId, reopenLightbox = false) {
    if (freeBgBusy || aiBusy) return;
    const setLbStatus = (msg, isErr = false) => {
      const el = $('#lightbox-status');
      if (!el) return;
      el.hidden = !msg;
      el.textContent = msg || '';
      el.style.color = isErr ? 'var(--danger)' : '';
    };
    if (!window.StockFreeBg) {
      const m = 'Free on-device White BG needs the hosted PWA (https://stock-studio-monarch.web.app) or local_studio_cleaner.py on PC.';
      setLbStatus(m, true);
      return showToast(m, 5000);
    }
    const v = V();
    const blob = v.photos[slotId];
    if (!blob) return;

    freeBgBusy = true;
    const lbl = slotLabel(cur.type, slotId);
    updateFreeBgBarState(`Cleaning ${lbl}…`);
    setLbStatus(`Starting free cutout for ${lbl}…`);
    const lbBtn = $('#btn-photo-free-bg');
    if (lbBtn) { lbBtn.disabled = true; lbBtn.textContent = '✂️ Working…'; }

    try {
      const cleaned = await window.StockFreeBg.cleanPhoto(blob, {
        style: settings.aiStyle || 'white',
        onProgress: (msg) => {
          updateFreeBgBarState(`${lbl}: ${msg}`);
          setLbStatus(msg);
          if (lbBtn) lbBtn.textContent = `✂️ ${msg.slice(0, 26)}`;
        }
      });
      v.photos[slotId] = cleaned;
      if (v.photoUrls) delete v.photoUrls[slotId];
      if (v.photoDocIds) delete v.photoDocIds[slotId];
      v.thumbDataUrl = '';
      renderCapture();
      markDirty();
      if (reopenLightbox) {
        openLightbox(slotId);
        setLbStatus('✓ Cleaned onto white studio background!');
      }
      showToast(`✂️ Cleaned "${lbl}" onto white studio background!`);
    } catch (err) {
      console.error('Free White BG error:', err);
      const errMsg = (err && err.message) || 'Could not remove background.';
      updateFreeBgBarState(`Error: ${errMsg}`);
      setLbStatus(`Error: ${errMsg}`, true);
      showToast(errMsg, 6000);
    } finally {
      freeBgBusy = false;
      if (lbBtn) { lbBtn.disabled = false; lbBtn.textContent = '✂️ White BG'; }
      if (!$('#free-bg-status').textContent.startsWith('Error:')) updateFreeBgBarState();
    }
  }

  async function cleanAllSlotsFreeBg() {
    if (freeBgBusy || aiBusy) return;
    if (!window.StockFreeBg) {
      const m = 'Free on-device White BG needs the hosted PWA (https://stock-studio-monarch.web.app) or local_studio_cleaner.py on PC.';
      updateFreeBgBarState(`Error: ${m}`);
      return showToast(m, 5000);
    }
    const v = V();
    const keys = Object.keys(v.photos || {}).filter((k) => v.photos[k]);
    if (!keys.length) return showToast('Snap at least 1 photo first.');

    freeBgBusy = true;
    let done = 0;
    try {
      for (let i = 0; i < keys.length; i++) {
        const slotId = keys[i];
        const lbl = slotLabel(cur.type, slotId);
        const cleaned = await window.StockFreeBg.cleanPhoto(v.photos[slotId], {
          style: settings.aiStyle || 'white',
          onProgress: (msg) => updateFreeBgBarState(`[${i + 1}/${keys.length} ${lbl}] ${msg}`)
        });
        v.photos[slotId] = cleaned;
        if (v.photoUrls) delete v.photoUrls[slotId];
        if (v.photoDocIds) delete v.photoDocIds[slotId];
        v.thumbDataUrl = '';
        done++;
        renderCapture();
        markDirty();
      }
      showToast(`✂️ Cleaned ${done} photo${done === 1 ? '' : 's'} onto white studio background!`);
    } catch (err) {
      console.error('Free White BG batch error:', err);
      const errMsg = (err && err.message) || 'Background cleanup failed.';
      updateFreeBgBarState(`Error: ${errMsg}`);
      showToast(errMsg, 6000);
    } finally {
      freeBgBusy = false;
      if (!$('#free-bg-status').textContent.startsWith('Error:')) updateFreeBgBarState();
    }
  }

  /* ==================== GEMINI AI PHOTO STUDIO ==================== */
  let aiBusy = false;

  const SLOT_PROMPTS = {
    side: 'clean lateral side profile view of the exact same shoe, facing right, showing the full silhouette, sole height, and upper stitching',
    top: 'top-down overhead view looking straight down at the exact same shoe, showing toe box shape, laces/vamp, and collar',
    sole: 'angled bottom outsole view of the exact same shoe showing a realistic matching outsole',
    pair: 'three-quarter studio hero view showing the matching left and right pair of this exact shoe positioned neatly side-by-side',
    full: 'full-length neatly styled front view of the exact same tie/item laid flat and straight',
    pattern: 'macro close-up detail shot highlighting the exact fabric weave, pattern, texture, and craftsmanship',
    label: 'clean reverse/back view of the exact same item showing neat tailoring and construction',
    box: 'elevated luxury boutique presentation shot of the exact same item neatly folded/displayed as a gift set',
    buckle: 'crisp close-up front angle focused on the exact belt buckle, hardware finish, and leather keeper loop',
    full_belt: 'full coiled or neatly arranged studio shot showing the entire length of the exact same belt and its buckle',
    strap: 'macro close-up detail view of the exact leather grain, edge stitching, and holes along the belt strap',
    stamp: 'clean inner-side view of the exact same belt showing the smooth interior lining',
    front: 'clean straight-on front e-commerce studio hero view of the exact same product',
    clasp: 'close-up view focused on the clasp, closure, and back hardware of the exact same piece',
    detail: 'macro close-up detail shot highlighting the exact material finish, texture, and craftsmanship',
    inside: 'open interior view showing neat compartments and lining matching the exact same bag/wallet',
    back: 'clean rear/back studio view of the exact same product matching its exact material and colour',
    logo: 'close-up craftsmanship detail view showing stitching, trim, and hardware of the exact same product',
    tag: 'styled boutique packaging presentation shot featuring the exact same product'
  };

  function getStudioBackgroundPrompt() {
    if (settings.aiStyle === 'boutique') return 'on a warm minimalist soft light-gray boutique studio surface with gentle natural shadow';
    if (settings.aiStyle === 'match') return 'matching the same surface, lighting, and natural environment as the reference photo';
    return 'on a clean pure white (#FFFFFF) seamless e-commerce photography studio background with soft natural contact shadow';
  }

  function getReferencePhotoBlob(v) {
    const aiSet = new Set(v.aiSlots || []);
    const keys = Object.keys(v.photos || {});
    // Always prefer an original real camera photo over an AI-generated one
    const realKey = keys.find((k) => v.photos[k] && !aiSet.has(k));
    if (realKey) return { slotId: realKey, blob: v.photos[realKey] };
    const anyKey = keys.find((k) => v.photos[k]);
    return anyKey ? { slotId: anyKey, blob: v.photos[anyKey] } : null;
  }

  function updateAiBarState(customStatus = null) {
    const v = V();
    const ref = getReferencePhotoBlob(v);
    const missing = typeOf(cur.type).slots.filter((s) => !v.photos[s.id]);
    const st = $('#ai-status');
    const bViews = $('#btn-ai-views');
    const bClean = $('#btn-ai-clean');
    const bFill = $('#btn-ai-fill');

    if (customStatus) {
      st.textContent = customStatus;
    } else if (!ref) {
      st.textContent = 'Snap 1 photo to enable';
    } else if (!settings.aiKey) {
      st.textContent = 'Tap any button to add Gemini API key';
    } else if (missing.length) {
      st.textContent = `${missing.length} missing view${missing.length === 1 ? '' : 's'} ready`;
    } else {
      st.textContent = 'All 4 slots filled';
    }

    const disabled = aiBusy || !ref;
    bViews.disabled = disabled || (!missing.length);
    bClean.disabled = disabled;
    bFill.disabled = disabled;
    bViews.textContent = missing.length
      ? `✨ Generate ${missing.length} Missing View${missing.length === 1 ? '' : 's'}`
      : '✓ All Standard Views Filled';
  }

  function blobToBase64(blob) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result).split(',')[1]);
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }

  function base64ToBlob(b64, mime = 'image/jpeg') {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function ensureAiKeyReady() {
    if (settings.aiKey && settings.aiKey.trim()) return true;
    showToast('Add your free/paid Gemini API key in Settings first.', 4500);
    $('#btn-settings').click();
    setTimeout(() => { $('#set-ai-key').focus(); }, 150);
    return false;
  }

  function explainAiError(err) {
    const msg = String((err && err.message) || err || '');
    if (window.AndroidBridge && /Failed to fetch|NetworkError|Load failed/i.test(msg)) {
      return 'Offline APK has no internet access — use Chrome/PWA for live AI on phone, or export ZIP and run ai_studio.py on your PC!';
    }
    if (/401|403|API_KEY_INVALID/i.test(msg)) return 'Invalid Gemini API key — check it in Settings.';
    if (/429|RESOURCE_EXHAUSTED/i.test(msg)) return 'Gemini rate limit reached — wait a few seconds and try again.';
    return `AI error: ${msg.slice(0, 110)}`;
  }

  async function callGeminiImage(refBlob, promptText) {
    const model = settings.aiModel || 'gemini-nano-banana-2.1';
    const b64 = await blobToBase64(refBlob);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': settings.aiKey.trim()
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            { inlineData: { mimeType: refBlob.type || 'image/jpeg', data: b64 } },
            { text: promptText }
          ]
        }],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE']
        }
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error((data.error && data.error.message) || `HTTP ${resp.status}`);
    }
    const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
    const imgPart = parts.find((p) => p.inlineData && p.inlineData.data);
    if (!imgPart) throw new Error('Gemini returned no image for this prompt.');
    const rawBlob = base64ToBlob(imgPart.inlineData.data, imgPart.inlineData.mimeType || 'image/png');
    return shrinkPhoto(rawBlob);
  }

  function buildViewPrompt(slotId, slotLbl) {
    const t = typeOf(cur.type);
    const desc = [cur.brand, cur.name, cur.category || t.label, V().color, cur.material].filter(Boolean).join(', ');
    const specificKey = (cur.type === 'belts' && slotId === 'full') ? 'full_belt' : slotId;
    const angleDesc = SLOT_PROMPTS[specificKey] || `clean ${slotLbl.toLowerCase()} angle studio product photograph of the exact same item`;
    return [
      `Using the reference photo, generate a photorealistic commercial e-commerce product photograph showing a ${angleDesc}.`,
      desc ? `Product context: ${desc}.` : '',
      `Keep the exact same product design, colours, patterns, material texture, hardware, and proportions from the reference photo — do not invent new logos or change colours.`,
      `Place it ${getStudioBackgroundPrompt()}.`,
      `Sharp focus, balanced softbox lighting, centered 4:3 composition, no text, no watermarks, no hands.`
    ].filter(Boolean).join(' ');
  }

  async function generateMissingViewsAI() {
    if (aiBusy || !ensureAiKeyReady()) return;
    const v = V();
    const ref = getReferencePhotoBlob(v);
    if (!ref) return showToast('Snap at least 1 photo first.');
    const missing = typeOf(cur.type).slots.filter((s) => !v.photos[s.id]);
    if (!missing.length) return showToast('All standard photo slots are already filled.');

    aiBusy = true;
    let done = 0;
    try {
      for (let i = 0; i < missing.length; i++) {
        const slot = missing[i];
        updateAiBarState(`Generating ${i + 1}/${missing.length}: ${slot.label}…`);
        const imgBlob = await callGeminiImage(ref.blob, buildViewPrompt(slot.id, slot.label));
        v.photos[slot.id] = imgBlob;
        if (!Array.isArray(v.aiSlots)) v.aiSlots = [];
        if (!v.aiSlots.includes(slot.id)) v.aiSlots.push(slot.id);
        done++;
        renderCapture();
        markDirty();
      }
      showToast(`✨ Generated ${done} studio view${done === 1 ? '' : 's'}!`);
    } catch (err) {
      showToast(explainAiError(err), 6000);
    } finally {
      aiBusy = false;
      updateAiBarState();
    }
  }

  async function generateCleanStudioShotAI() {
    if (aiBusy || !ensureAiKeyReady()) return;
    const v = V();
    const ref = getReferencePhotoBlob(v);
    if (!ref) return showToast('Snap at least 1 photo first.');

    aiBusy = true;
    updateAiBarState('Creating clean studio shot…');
    try {
      const prompt = [
        'Transform this reference photo into a crisp, professional e-commerce hero photograph of the exact same product from the same angle.',
        'Remove all background clutter, hands, shadows, or store counter, and place the product',
        getStudioBackgroundPrompt() + '.',
        'Preserve every exact detail, colour, texture, stitching, and proportion of the product. No text or watermarks.'
      ].join(' ');
      const imgBlob = await callGeminiImage(ref.blob, prompt);
      v.photos['studio'] = imgBlob;
      if (!Array.isArray(v.aiSlots)) v.aiSlots = [];
      if (!v.aiSlots.includes('studio')) v.aiSlots.push('studio');
      renderCapture();
      markDirty();
      showToast('✨ Added clean Studio cover photo!');
    } catch (err) {
      showToast(explainAiError(err), 6000);
    } finally {
      aiBusy = false;
      updateAiBarState();
    }
  }

  async function autoFillDetailsFromPhotoAI() {
    if (aiBusy || !ensureAiKeyReady()) return;
    const v = V();
    const ref = getReferencePhotoBlob(v);
    if (!ref) return showToast('Snap at least 1 photo first.');

    aiBusy = true;
    updateAiBarState('Analyzing photo…');
    try {
      const b64 = await blobToBase64(ref.blob);
      const t = typeOf(cur.type);
      const cats = categoriesForType(cur.type);
      const prompt = `Inspect this retail product photo (${t.label}) and return ONLY a JSON object with these keys:
{
  "name": "concise marketable product name (3-6 words, no price)",
  "category": "best match from [${cats.join(', ')}] or a clean short category",
  "brand": "brand name ONLY if clearly visible, otherwise empty string",
  "color": "primary colour or pattern (e.g. Black, Navy Striped, Cognac Brown)",
  "material": "primary material (e.g. Leather, Suede, Silk, Stainless Steel, Canvas)",
  "gender": "one of Men, Women, Unisex, Kids",
  "notes": "1-2 sentence clean e-commerce product description highlighting visible features"
}`;
      const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': settings.aiKey.trim()
        },
        body: JSON.stringify({
          contents: [{ parts: [{ inlineData: { mimeType: ref.blob.type || 'image/jpeg', data: b64 } }, { text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' }
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error((data.error && data.error.message) || `HTTP ${resp.status}`);
      const rawTxt = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text) || '{}';
      const info = JSON.parse(rawTxt.replace(/^```json\s*|\s*```$/g, ''));

      let filled = 0;
      if (!cur.name.trim() && info.name) { cur.name = String(info.name).trim(); filled++; }
      if (!cur.category.trim() && info.category) { cur.category = String(info.category).trim(); filled++; }
      if (!cur.brand.trim() && info.brand) { cur.brand = String(info.brand).trim(); filled++; }
      if (!v.color.trim() && info.color) { v.color = String(info.color).trim(); filled++; }
      if (!cur.material.trim() && info.material) { cur.material = String(info.material).trim(); filled++; }
      if (!cur.gender && GENDERS.includes(info.gender)) { cur.gender = info.gender; filled++; }
      if (!cur.notes.trim() && info.notes) { cur.notes = String(info.notes).trim(); filled++; }
      if (cur.material || cur.gender || cur.notes) $('#more-details').open = true;

      renderCapture();
      markDirty();
      showToast(filled ? `✨ Auto-filled ${filled} field${filled === 1 ? '' : 's'} from photo!` : 'Fields were already filled.');
    } catch (err) {
      showToast(explainAiError(err), 6000);
    } finally {
      aiBusy = false;
      updateAiBarState();
    }
  }

  function thumbFor(p) {
    const first = allPhotosOf(p)[0];
    if (!first) { dropThumb(p.sku); return ''; }
    const cached = thumbCache.get(p.sku);
    if (!cached || cached.blob !== first.blob) {
      if (cached) URL.revokeObjectURL(cached.url);
      const url = URL.createObjectURL(first.blob);
      thumbCache.set(p.sku, { blob: first.blob, url });
      return url;
    }
    return cached.url;
  }

  function renderInventory() {
    renderHeaderStats();
    const all = activeStoreList();
    const totalUnits = all.reduce((a, p) => a + productUnits(p), 0);
    const totalPhotos = all.reduce((a, p) => a + allPhotosOf(p).length, 0);
    const totalValue = all.reduce((a, p) => {
      const pr = num(p.price);
      return a + (Number.isNaN(pr) ? 0 : pr * productUnits(p));
    }, 0);

    $('#inv-stats').innerHTML = `
      <div class="stat-box"><div class="stat-val">${all.length}</div><div class="stat-lbl">Products</div></div>
      <div class="stat-box"><div class="stat-val">${totalUnits}</div><div class="stat-lbl">Units in Stock</div></div>
      <div class="stat-box"><div class="stat-val">${totalValue > 0 ? esc(formatMoney(Math.round(totalValue).toLocaleString())) : totalPhotos}</div><div class="stat-lbl">${totalValue > 0 ? 'Stock Value' : 'Photos'}</div></div>
    `;
    renderWooUrlStatus(all);

    // Type filter pills
    const typeCounts = new Map();
    for (const p of all) typeCounts.set(p.type, (typeCounts.get(p.type) || 0) + 1);
    const pills = [`<button type="button" class="chip ${invTypeFilter === '' ? 'on' : ''}" data-ftype="">All (${all.length})</button>`];
    for (const id of TYPE_ORDER) {
      const c = typeCounts.get(id) || 0;
      if (c > 0 || invTypeFilter === id) {
        pills.push(`<button type="button" class="chip ${invTypeFilter === id ? 'on' : ''}" data-ftype="${id}">${TYPES[id].icon} ${esc(TYPES[id].label)} (${c})</button>`);
      }
    }
    $('#inv-type-filters').innerHTML = pills.join('');

    // Category filter dropdown
    const sel = $('#inv-cat-filter');
    const keepCat = sel.value;
    const pool = invTypeFilter ? all.filter((p) => p.type === invTypeFilter) : all;
    sel.innerHTML = '<option value="">All categories</option>' +
      uniq(pool.map((p) => p.category)).sort().map((c) => `<option value="${esc(c.toLowerCase())}">${esc(c)}</option>`).join('');
    sel.value = [...sel.options].some((o) => o.value === keepCat) ? keepCat : '';

    // Shelf / Location filter dropdown (supports both whole-shelf groups and exact Shelf · Row)
    const shelfSel = $('#inv-shelf-filter');
    const keepShelf = shelfSel.value;
    const shelvesOf = (p) => uniq([
      ...(p.variants || []).flatMap((vr) => (vr.sizes || []).map((s) => (s.location || '').trim())),
      ...(p.variants || []).map((vr) => (vr.location || p.location || '').trim()),
      (p.location || '').trim()
    ]);
    const exactShelves = uniq(pool.flatMap(shelvesOf)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    const shelfGroups = uniq(exactShelves.filter((s) => s.includes(' · ')).map((s) => s.split(' · ')[0].trim()))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    const hasUnassigned = pool.some((p) => shelvesOf(p).length === 0 || (p.variants || []).some((vr) => !(vr.location || p.location || '').trim()));
    shelfSel.innerHTML = '<option value="">All shelves</option>' +
      shelfGroups.map((g) => `<option value="group:${esc(g.toLowerCase())}">All of ${esc(g)} (all rows)</option>`).join('') +
      exactShelves.map((s) => `<option value="${esc(s.toLowerCase())}">📍 ${esc(s)}</option>`).join('') +
      (hasUnassigned ? '<option value="__none__">(No shelf set)</option>' : '');
    shelfSel.value = [...shelfSel.options].some((o) => o.value === keepShelf) ? keepShelf : '';

    // Filter + Sort
    const q = $('#inv-search').value.trim().toLowerCase();
    const fc = sel.value;
    const fs = shelfSel.value;
    const sortBy = $('#inv-sort').value;

    let list = pool.filter((p) => {
      if (fc && p.category.toLowerCase() !== fc) return false;
      if (fs) {
        const pShelves = shelvesOf(p).map((s) => s.toLowerCase());
        const anyBlank = (p.variants || []).some((vr) => !(vr.location || p.location || '').trim());
        if (fs === '__none__') {
          if (!anyBlank) return false;
        } else if (fs.startsWith('group:')) {
          const grp = fs.slice(6);
          if (!pShelves.some((s) => s === grp || s.startsWith(grp + ' · '))) return false;
        } else {
          if (!pShelves.includes(fs)) return false;
        }
      }
      if (!q) return true;
      const hay = [
        p.sku, p.name, p.category, p.brand, p.location, p.barcode, p.material, p.gender, p.notes,
        typeOf(p.type).label,
        ...p.variants.map((v) => v.color),
        ...p.variants.map((v) => v.location || ''),
        ...p.variants.flatMap((v) => (v.sizes || []).map((s) => s.location || ''))
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });

    if (sortBy === 'oldest') list.sort((a, b) => (a.ts || 0) - (b.ts || 0));
    else if (sortBy === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === 'stock-desc') list.sort((a, b) => productUnits(b) - productUnits(a));
    else if (sortBy === 'stock-asc') list.sort((a, b) => productUnits(a) - productUnits(b));
    else if (sortBy === 'price-desc') list.sort((a, b) => (num(b.price) || 0) - (num(a.price) || 0));
    else list.sort((a, b) => (b.ts || 0) - (a.ts || 0));

    if (!list.length) {
      $('#inv-list').innerHTML = `<div class="empty-state">${all.length ? 'No products match your search or filter.' : 'No products saved yet. Tap <strong>Capture</strong> below to add your first item.'}</div>`;
      return;
    }

    $('#inv-list').innerHTML = list.map((p) => {
      const t = typeOf(p.type);
      const u = thumbFor(p);
      const qty = productUnits(p);
      const phCount = allPhotosOf(p).length;
      const meta = [p.barcode ? `Code ${p.barcode}` : '', p.sku, p.category || t.label, p.brand].filter(Boolean).map(esc).join(' · ');
      const unitLbl = qty === 1 ? t.unit : t.units;
      const pShelves = shelvesOf(p);
      const shelfTag = pShelves.map((s) => {
        const varNames = (p.variants || []).filter((vr) => (vr.location || p.location || '').trim().toLowerCase() === s.toLowerCase() && vr.color).map((vr) => vr.color);
        const suffix = pShelves.length > 1 && varNames.length ? ` (${varNames.join(', ')})` : '';
        return `<button type="button" class="tag tag-shelf" data-filter-shelf="${esc(s.toLowerCase())}" title="Filter by shelf ${esc(s)}">📍 ${esc(s)}${esc(suffix)}</button>`;
      }).join('');
      return `<article class="inv-card" data-sku="${esc(p.sku)}">
        <div class="inv-thumb" data-prev-sku="${esc(p.sku)}" title="Preview product photos">${u ? `<img class="inv-thumb" src="${u}" alt="" loading="lazy" decoding="async">` : t.icon}</div>
        <div class="inv-body" data-edit="${esc(p.sku)}">
          <div class="inv-top">
            <span class="inv-name">${esc(p.name)}</span>
            ${p.price ? `<span class="inv-price">${esc(formatMoney(p.price))}</span>` : ''}
          </div>
          <div class="inv-meta">${meta}</div>
          <div class="inv-tags">
            ${settings.activeStore === 'ALL' ? `<span class="tag tag-ac">🏬 ${esc(storeOf(p))}</span>` : ''}
            <span class="tag ${qty > 0 ? 'tag-stock' : 'tag-zero'}">${qty} ${unitLbl}</span>
            ${shelfTag}
            <span class="tag">${p.variants.length} var</span>
            <span class="tag">📷 ${phCount}</span>
          </div>
        </div>
        <div class="inv-actions">
          <button type="button" class="icon-btn" data-dup="${esc(p.sku)}" title="Duplicate product" aria-label="Duplicate ${esc(p.name)}">⧉</button>
          <button type="button" class="icon-btn" data-del="${esc(p.sku)}" title="Delete product" aria-label="Delete ${esc(p.name)}">🗑</button>
        </div>
      </article>`;
    }).join('');
  }

  /* ==================== EDIT / CLONE FLOWS ==================== */
  async function openForEdit(sku, force = false, startStep = 2) {
    const p = mem.get(sku);
    if (!p) return;
    const activeSt = settings.activeStore && settings.activeStore !== 'ALL' ? settings.activeStore : '';
    const pStore = storeOf(p);
    if (activeSt && pStore.toLowerCase() !== activeSt.toLowerCase()) {
      showToast(`"${p.name}" belongs to ${pStore} — switch to ${pStore} to edit it, or copy it to ${activeSt}.`, 4500);
      return;
    }
    if (!force && hasDraftData(cur) && !await confirmDialog('Replace the unsaved draft you are working on?', { title: 'Replace Draft', okText: 'Replace' })) {
      return;
    }
    const t = typeOf(p.type);
    cur = {
      ...blankDraft(p.type),
      type: p.type,
      sizeMode: p.sizeMode || t.defaultMode,
      preset: t.defaultPreset,
      name: p.name,
      sku: p.sku,
      skuManual: true,
      category: p.category,
      brand: p.brand,
      price: p.price,
      costPrice: p.costPrice || '',
      location: p.location,
      store: storeOf(p),
      barcode: p.barcode,
      gender: p.gender || '',
      material: p.material || '',
      condition: p.condition || '',
      notes: p.notes,
      variants: p.variants.map((v) => ({
        color: v.color,
        location: v.location || '',
        qty: v.qty != null ? v.qty : 1,
        sizes: v.sizes.map((s) => ({ ...s })),
        photos: { ...v.photos },
        photoUrls: v.photoUrls ? { ...v.photoUrls } : {},
        photoDocIds: v.photoDocIds ? { ...v.photoDocIds } : {},
        thumbDataUrl: v.thumbDataUrl || '',
        aiSlots: Array.isArray(v.aiSlots) ? [...v.aiSlots] : []
      })),
      vi: 0,
      orig: p.sku
    };
    if (cur.gender || cur.material || cur.condition || cur.notes) {
      $('#more-details').open = true;
    }
    captureStep = startStep;
    setTab('capture');
    renderCapture();
    markDirty();
  }

  async function duplicateProduct(sku, { fromSimilar = false, copyToStore = '', copyPhotos = false } = {}) {
    const p = mem.get(sku);
    if (!p) return;
    if (!fromSimilar && hasDraftData(cur) && !await confirmDialog('Start a duplicated product and replace your current draft?', { title: 'Duplicate Product', okText: 'Duplicate' })) {
      return;
    }
    const t = typeOf(p.type);
    const typedCode = fromSimilar ? (cur.barcode || '').trim() : '';
    const keepNewCode = copyToStore
      ? (p.barcode || typedCode || '')
      : (typedCode && typedCode.toLowerCase() !== (p.barcode || '').trim().toLowerCase() ? typedCode : '');
    const typedName = fromSimilar ? (cur.name || '').trim() : '';
    const useTypedName = !copyToStore && typedName && typedName.length >= 3 && typedName.toLowerCase() !== p.name.trim().toLowerCase() && !p.name.trim().toLowerCase().includes(typedName.toLowerCase());
    const newName = copyToStore ? p.name : (useTypedName ? typedName : `${p.name} (Style 2)`);
    const stickyLoc = activeShelfLabel();
    const targetStore = copyToStore || ((settings.activeStore && settings.activeStore !== 'ALL') ? settings.activeStore : storeOf(p));

    const copiedVariants = (copyToStore || copyPhotos)
      ? (p.variants && p.variants.length ? p.variants : [mkVariant('')]).map((v) => ({
          color: v.color || '',
          location: stickyLoc || '',
          qty: 1,
          sizes: [],
          photos: copyPhotos && v.photos ? { ...v.photos } : {},
          ...(copyPhotos && v.photoUrls ? { photoUrls: { ...v.photoUrls } } : {}),
          ...(copyPhotos && v.thumbDataUrl ? { thumbDataUrl: v.thumbDataUrl } : {}),
          ...(copyPhotos && v.aiSlots ? { aiSlots: { ...v.aiSlots } } : {})
        }))
      : (fromSimilar
          ? [mkVariant('')]
          : p.variants.map((v) => ({
              color: v.color,
              location: v.location || '',
              qty: v.qty != null ? v.qty : 1,
              sizes: v.sizes.map((s) => ({ ...s })),
              photos: {} // fresh photos for the new item
            })));

    cur = {
      ...blankDraft(p.type),
      store: targetStore,
      type: p.type,
      sizeMode: p.sizeMode || t.defaultMode,
      preset: t.defaultPreset,
      name: newName,
      sku: nextAutoSku(p.type, null, newName, targetStore),
      skuManual: false,
      category: p.category,
      brand: p.brand,
      price: p.price,
      costPrice: p.costPrice || '',
      location: stickyLoc || (copyToStore ? '' : p.location),
      barcode: keepNewCode,
      gender: p.gender || '',
      material: p.material || '',
      condition: p.condition || '',
      notes: p.notes,
      variants: copiedVariants,
      vi: 0,
      orig: null
    };
    captureStep = copyPhotos ? 3 : 1;
    setTab('capture');
    renderCapture();
    markDirty();
    if (!copyPhotos) {
      $('#f-name').focus();
      $('#f-name').select();
    }
    const phCopied = copyPhotos ? allPhotosOf(cur).length : 0;
    showToast(copyToStore
      ? `Copied "${p.name}" to ${targetStore}${phCopied ? ` with ${phCopied} photo${phCopied === 1 ? '' : 's'}` : ''} — add ${targetStore} shelf & sizes, then Save!`
      : (fromSimilar
          ? `Copied details from "${p.name}" (type, brand, price & specs) — update code/name, stock & new photos!`
          : `Duplicated "${p.name}" — update name & take photos.`), 4500);
  }

  /* ==================== PHOTO LIGHTBOX (CAPTURE STEP 4) ==================== */
  function lightboxSlots() {
    const v = V();
    return slotOrderFor(cur, v).filter((id) => Boolean(v.photos && v.photos[id]));
  }

  function stepLightbox(delta) {
    if (!lightboxState) return;
    const slots = lightboxSlots();
    if (slots.length <= 1) return;
    const idx = slots.indexOf(lightboxState.slotId);
    if (idx < 0) return;
    const nextIdx = (idx + delta + slots.length) % slots.length;
    openLightbox(slots[nextIdx]);
  }

  function openLightbox(slotId) {
    const blob = V().photos[slotId];
    if (!blob) return;
    if (lightboxState && lightboxState.url) URL.revokeObjectURL(lightboxState.url);
    const url = URL.createObjectURL(blob);
    lightboxState = { slotId, url };
    const slots = lightboxSlots();
    const idx = slots.indexOf(slotId);
    $('#dlg-photo-title').textContent = `${slotLabel(cur.type, slotId)} Photo`;
    const counter = $('#dlg-photo-counter');
    const prevBtn = $('#btn-lb-prev');
    const nextBtn = $('#btn-lb-next');
    if (slots.length > 1 && idx >= 0) {
      if (counter) {
        counter.hidden = false;
        counter.textContent = `${idx + 1} of ${slots.length} · Swipe left or right`;
      }
      if (prevBtn) prevBtn.hidden = false;
      if (nextBtn) nextBtn.hidden = false;
    } else {
      if (counter) counter.hidden = true;
      if (prevBtn) prevBtn.hidden = true;
      if (nextBtn) nextBtn.hidden = true;
    }
    $('#lightbox-img').src = url;
    const lst = $('#lightbox-status');
    if (lst) { lst.hidden = true; lst.textContent = ''; lst.style.color = ''; }
    const dlg = $('#dlg-photo');
    if (!dlg.open) dlg.showModal();
  }

  function closeLightbox() {
    const dlg = $('#dlg-photo');
    if (dlg.open) dlg.close();
  }

  $('#dlg-photo').addEventListener('close', () => {
    if (lightboxState && lightboxState.url) URL.revokeObjectURL(lightboxState.url);
    lightboxState = null;
    $('#lightbox-img').removeAttribute('src');
  });

  function nextExtraSlotId(v) {
    let n = 1;
    while (v.photos[`extra-${n}`]) n++;
    return `extra-${n}`;
  }

  async function assignPhotoToSlot(slotId, file) {
    const blob = await shrinkPhoto(file);
    const v = V();
    const target = slotId === '__extra__' ? nextExtraSlotId(v) : slotId;
    v.photos[target] = blob;
    if (v.photoUrls) delete v.photoUrls[target];
    if (v.photoDocIds) delete v.photoDocIds[target];
    v.thumbDataUrl = '';
    if (Array.isArray(v.aiSlots)) v.aiSlots = v.aiSlots.filter((s) => s !== target);
    renderCapture();
    // Flush draft immediately (no debounce) so Android WebView backgrounding cannot lose the photo
    await saveDraft();
    return target;
  }

  /* ==================== EXPORTS (EXCEL CSV, WOOCOMMERCE CSV, FULL ZIP) ==================== */
  function csvRow(cells) {
    return cells.map((x) => '"' + String(x ?? '').replace(/"/g, '""') + '"').join(',');
  }

  function photoRelPath(p, v, slotId) {
    const baseName = `${cleanCode(p.sku) || 'item'}${v.color ? '_' + cleanCode(v.color) : ''}_${cleanCode(slotId)}.jpg`;
    if (settings.photoFolders === 'flat') return `photos/${baseName}`;
    return `photos/${typeOf(p.type).folder}/${baseName}`;
  }

  function buildInventoryCsv() {
    const rows = [[
      'SKU', 'Name', 'Type', 'Category', 'Brand', 'Gender', 'Material', 'Condition',
      'Cost Price', 'Selling Price', 'Margin %', 'Store', 'Location', 'Barcode', 'Notes',
      'Variant / Colour', 'Sizing Mode', 'Size', 'Qty', 'Unit', 'Photo Files'
    ]];

    for (const p of activeStoreList()) {
      const t = typeOf(p.type);
      const pr = num(p.price), co = num(p.costPrice);
      const margin = (!Number.isNaN(pr) && !Number.isNaN(co) && pr > 0) ? `${Math.round(((pr - co) / pr) * 100)}%` : '';
      const pStore = storeOf(p);

      for (const v of p.variants) {
        const photoPaths = slotOrderFor(p, v).filter((s) => v.photos[s]).map((s) => photoRelPath(p, v, s)).join(' | ');
        const vLoc = (v.location || p.location || '').trim();
        if (p.sizeMode === 'onesize') {
          rows.push([
            p.sku, p.name, t.label, p.category, p.brand, p.gender, p.material, p.condition,
            p.costPrice, p.price, margin, pStore, vLoc, p.barcode, p.notes,
            v.color, 'One Size', 'One Size', variantUnits(v, 'onesize'), t.units, photoPaths
          ]);
        } else {
          const sizes = v.sizes.length ? v.sizes : [{ size: '', qty: 0, location: '' }];
          for (const s of sizes) {
            const sLoc = (s.location || vLoc || '').trim();
            rows.push([
              p.sku, p.name, t.label, p.category, p.brand, p.gender, p.material, p.condition,
              p.costPrice, p.price, margin, pStore, sLoc, p.barcode, p.notes,
              v.color, 'Sized', s.size, s.qty, t.units, photoPaths
            ]);
          }
        }
      }
    }
    return '\ufeff' + rows.map(csvRow).join('\r\n');
  }

  function renderWooUrlStatus(list = activeStoreList()) {
    const el = $('#woo-url-status');
    if (!el) return;
    if (!list.length) { el.hidden = true; return; }
    const baseUrl = (settings.wooBaseUrl || '').trim();
    let totalSlots = 0;
    let urlSlots = 0;
    for (const p of list) {
      for (const v of (p.variants || [])) {
        for (const s of slotOrderFor(p, v)) {
          const hasBlob = Boolean(v.photos && v.photos[s]);
          const hasUrl = Boolean(v.photoUrls && v.photoUrls[s]);
          if (hasBlob || hasUrl) {
            totalSlots++;
            if (hasUrl) urlSlots++;
          }
        }
      }
    }
    if (!totalSlots) { el.hidden = true; return; }
    el.hidden = false;
    if (baseUrl) {
      el.innerHTML = `<strong style="color:var(--ok)">🔗 WooCommerce URLs ready</strong> — using your custom base URL (<code>${esc(baseUrl)}</code>) for all ${totalSlots} photo(s).`;
      return;
    }
    const missing = totalSlots - urlSlots;
    if (missing === 0) {
      el.innerHTML = `<strong style="color:var(--ok)">🔗 All ${totalSlots} photo(s) have HTTPS URLs</strong> — WooCommerce CSV is ready to import directly without manual image uploads.`;
      return;
    }
    const hasCld = Boolean((settings.cldCloud || '').trim() && (settings.cldPreset || '').trim());
    const signedIn = Boolean(window.StockCloud?.isSignedIn?.());
    if (hasCld && signedIn) {
      el.innerHTML = `<div><strong>⚠️ ${missing} of ${totalSlots} photo(s)</strong> don't have HTTPS URLs yet.</div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-gen-woo-urls" style="margin-top:6px">☁️ Generate Missing Image URLs Now</button>`;
    } else if (hasCld && !signedIn) {
      el.innerHTML = `<strong>⚠️ ${missing} of ${totalSlots} photo(s)</strong> need HTTPS URLs — sign in to <strong>Cloud Sync</strong> so Cloudinary can upload them.`;
    } else {
      el.innerHTML = `<div><strong>⚠️ ${missing} of ${totalSlots} photo(s)</strong> are stored in Firestore/device only (no public HTTPS URL yet — WooCommerce CSV will only export filenames).</div>
        <button type="button" class="btn btn-sm" id="btn-open-cld-setup" style="margin-top:6px">☁️ Set Up Free Auto Image URLs (Cloudinary)</button>`;
    }
  }

  function buildWooCsv() {
    const baseUrl = (settings.wooBaseUrl || '').trim().replace(/\/+$/, '');
    const imgRef = (p, v, slotId) => {
      if (!baseUrl && v.photoUrls && v.photoUrls[slotId]) return v.photoUrls[slotId];
      const rel = photoRelPath(p, v, slotId);
      const fname = rel.split('/').pop();
      return baseUrl ? `${baseUrl}/${fname}` : fname;
    };

    const rows = [[
      'Type', 'SKU', 'Name', 'Published', 'Is featured?', 'Visibility in catalog',
      'Short description', 'Description', 'In stock?', 'Stock', 'Regular price',
      'Categories', 'Images', 'Parent',
      'Attribute 1 name', 'Attribute 1 value(s)', 'Attribute 1 visible', 'Attribute 1 global',
      'Attribute 2 name', 'Attribute 2 value(s)', 'Attribute 2 visible', 'Attribute 2 global',
      'Meta: _cost_price', 'Meta: _store', 'Meta: _shelf_location', 'Meta: _barcode', 'Meta: _brand', 'Meta: _material', 'Meta: _gender', 'Meta: _condition'
    ]];

    for (const p of activeStoreList()) {
      const t = typeOf(p.type);
      const pStore = storeOf(p);
      const catStr = p.category ? `${t.label} > ${p.category}` : t.label;
      const shortDesc = [p.brand, p.material, p.gender, p.condition].filter(Boolean).join(' · ');
      const allImgs = [];
      for (const v of p.variants) {
        for (const s of slotOrderFor(p, v)) {
          if (v.photos[s] || (v.photoUrls && v.photoUrls[s])) allImgs.push(imgRef(p, v, s));
        }
      }

      const hasMultiVar = p.variants.length > 1 || (p.variants.length === 1 && p.variants[0].color.trim() !== '');
      const hasSizes = p.sizeMode === 'sized' && p.variants.some((v) => v.sizes.length > 0);
      const isVariable = (p.variants.length > 1) || hasSizes;

      if (!isVariable) {
        const qty = productUnits(p);
        rows.push([
          'simple', p.sku, p.name, 1, 0, 'visible',
          shortDesc, p.notes, qty > 0 ? 1 : 0, qty, p.price,
          catStr, allImgs.join(', '), '',
          hasMultiVar ? 'Colour' : '', p.variants[0].color || '', hasMultiVar ? 1 : '', hasMultiVar ? 1 : '',
          '', '', '', '',
          p.costPrice, pStore, p.location, p.barcode, p.brand, p.material, p.gender, p.condition
        ]);
        continue;
      }

      const colorVals = uniq(p.variants.map((v) => v.color.trim() || 'Default'));
      const sizeVals = hasSizes ? uniq(p.variants.flatMap((v) => v.sizes.map((s) => s.size))) : [];
      const useColorAttr = p.variants.length > 1 || colorVals.some((c) => c !== 'Default');

      // Parent variable row
      rows.push([
        'variable', p.sku, p.name, 1, 0, 'visible',
        shortDesc, p.notes, productUnits(p) > 0 ? 1 : 0, '', '',
        catStr, allImgs.join(', '), '',
        useColorAttr ? 'Colour' : '', useColorAttr ? colorVals.join(', ') : '', useColorAttr ? 1 : '', useColorAttr ? 1 : '',
        hasSizes ? 'Size' : '', hasSizes ? sizeVals.join(', ') : '', hasSizes ? 1 : '', hasSizes ? 1 : '',
        p.costPrice, pStore, p.location, p.barcode, p.brand, p.material, p.gender, p.condition
      ]);

      // Child variation rows (aggregate same Colour+Size across multiple shelves so WooCommerce SKUs stay unique)
      for (const v of p.variants) {
        const vColor = v.color.trim() || 'Default';
        const vImgs = slotOrderFor(p, v).filter((s) => v.photos[s]).map((s) => imgRef(p, v, s)).join(', ');
        let entries;
        if (hasSizes) {
          const grouped = new Map();
          for (const s of (v.sizes.length ? v.sizes : [{ size: 'One Size', qty: 0, location: '' }])) {
            const k = s.size.toLowerCase();
            const loc = (s.location || v.location || p.location || '').trim();
            if (!grouped.has(k)) {
              grouped.set(k, { size: s.size, qty: Number(s.qty) || 0, locs: loc ? [loc] : [] });
            } else {
              const g = grouped.get(k);
              g.qty += Number(s.qty) || 0;
              if (loc && !g.locs.some((x) => x.toLowerCase() === loc.toLowerCase())) g.locs.push(loc);
            }
          }
          entries = [...grouped.values()].map((g) => ({ size: g.size, qty: g.qty, loc: g.locs.join(' | ') }));
        } else {
          entries = [{ size: '', qty: variantUnits(v, 'onesize'), loc: (v.location || p.location || '').trim() }];
        }

        for (const e of entries) {
          const parts = [p.sku, useColorAttr ? cleanCode(vColor) : '', e.size ? cleanCode(e.size) : ''].filter(Boolean);
          const vSku = parts.join('-');
          const vTitle = [p.name, useColorAttr ? vColor : '', e.size].filter(Boolean).join(' - ');
          rows.push([
            'variation', vSku, vTitle, 1, 0, 'visible',
            '', '', e.qty > 0 ? 1 : 0, e.qty, p.price,
            '', vImgs, p.sku,
            useColorAttr ? 'Colour' : '', useColorAttr ? vColor : '', '', useColorAttr ? 1 : '',
            hasSizes ? 'Size' : '', hasSizes ? e.size : '', '', hasSizes ? 1 : '',
            p.costPrice, pStore, e.loc, '', '', '', '', ''
          ]);
        }
      }
    }

    return '\ufeff' + rows.map(csvRow).join('\r\n');
  }

  async function saveFile(filename, blob) {
    // 1. Android APK WebView native bridge (SAF CREATE_DOCUMENT)
    const B = window.AndroidBridge;
    if (B) {
      try {
        B.beginSave(filename);
        const CHUNK = 768 * 1024;
        for (let o = 0; o < blob.size; o += CHUNK) {
          const b64 = await new Promise((res, rej) => {
            const r = new FileReader();
            r.onload = () => res(r.result.split(',')[1]);
            r.onerror = rej;
            r.readAsDataURL(blob.slice(o, o + CHUNK));
          });
          B.appendSave(b64);
        }
        if (!B.finishSave()) showToast('Could not prepare the file on Android.');
      } catch (e) {
        showToast('Could not save file via Android bridge.');
      }
      return;
    }

    // 2. Mobile Web Share API (if supported and on touch device)
    const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
    if (isMobile && navigator.canShare) {
      try {
        const f = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
        if (navigator.canShare({ files: [f] })) {
          await navigator.share({ files: [f], title: filename });
          return;
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }

    // 3. Standard browser download (<a download>)
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast(`Downloaded ${filename}`);
  }

  async function exportZip() {
    const expList = activeStoreList();
    if (!expList.length) return showToast('Nothing saved in this store to export yet.');
    if (!window.JSZip) return showToast('ZIP library not loaded.');
    showToast('Building ZIP archive…', 8000);

    try {
      const z = new window.JSZip();
      z.file('inventory.csv', buildInventoryCsv());
      z.file('woocommerce.csv', buildWooCsv());

      const backupProducts = [];
      for (const p of expList) {
        const variantsMeta = [];
        for (const v of p.variants) {
          const photoMap = {};
          for (const slotId of slotOrderFor(p, v)) {
            const blob = v.photos[slotId];
            if (blob) {
              const rel = photoRelPath(p, v, slotId);
              z.file(rel, blob);
              photoMap[slotId] = rel;
            }
          }
          variantsMeta.push({
            color: v.color,
            location: v.location || '',
            qty: v.qty,
            sizes: v.sizes,
            photoFiles: photoMap,
            aiSlots: Array.isArray(v.aiSlots) ? v.aiSlots : []
          });
        }
        backupProducts.push({
          sku: p.sku, ts: p.ts, type: p.type, sizeMode: p.sizeMode,
          name: p.name, category: p.category, brand: p.brand,
          price: p.price, costPrice: p.costPrice, location: p.location, store: storeOf(p),
          barcode: p.barcode, gender: p.gender, material: p.material,
          condition: p.condition, notes: p.notes,
          variants: variantsMeta
        });
      }

      z.file('backup.json', JSON.stringify({
        app: 'stock-studio',
        version: 2,
        store: settings.activeStore || 'Surulere',
        exportedAt: new Date().toISOString(),
        customTaxonomy,
        products: backupProducts
      }, null, 2));

      const blob = await z.generateAsync({ type: 'blob' });
      const stSlug = settings.activeStore && settings.activeStore !== 'ALL' ? `-${cleanCode(settings.activeStore).toLowerCase()}` : '';
      await saveFile(`stock-studio${stSlug}-${stamp()}.zip`, blob);
    } catch (e) {
      console.error(e);
      showToast('Failed to build ZIP archive.');
    }
  }

  /* ==================== IMPORT / RESTORE (NEW + LEGACY SHOE-STOCK ZIPS) ==================== */
  function parseCsv(text) {
    const clean = text.replace(/^\ufeff/, '');
    const rows = [];
    let row = [], cell = '', inQ = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQ) {
        if (ch === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') inQ = false;
        else cell += ch;
      } else {
        if (ch === '"') inQ = true;
        else if (ch === ',') { row.push(cell); cell = ''; }
        else if (ch === '\r') { /* skip */ }
        else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
        else cell += ch;
      }
    }
    if (cell.length || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim() !== ''));
  }

  function shelvesOfProduct(p) {
    return uniq([
      ...(p.variants || []).flatMap((vr) => (vr.sizes || []).map((s) => (s.location || '').trim())),
      ...(p.variants || []).map((vr) => (vr.location || p.location || '').trim()),
      (p.location || '').trim()
    ]);
  }

  function clearPendingImport() {
    if (pendingImport) {
      for (const it of pendingImport.items) {
        if (it.thumbUrl) URL.revokeObjectURL(it.thumbUrl);
      }
      pendingImport = null;
    }
    impPreviewUrls.forEach((u) => URL.revokeObjectURL(u));
    impPreviewUrls = [];
  }

  function findExistingConflict(rec) {
    if (mem.has(rec.sku)) {
      const ex = mem.get(rec.sku);
      return { sku: ex.sku, type: 'sku', label: `Same SKU in inventory (${shelvesOfProduct(ex).join(', ') || 'no shelf'})` };
    }
    if (rec.barcode && rec.barcode.trim()) {
      for (const ex of mem.values()) {
        if (ex.barcode && codesMatchExact(ex.barcode, rec.barcode)) {
          return { sku: ex.sku, type: 'barcode', label: `Same code in inventory: ${ex.name} (${shelvesOfProduct(ex).join(', ') || 'no shelf'})` };
        }
      }
    }
    const rName = (rec.name || '').trim().toLowerCase();
    if (rName) {
      for (const ex of mem.values()) {
        if ((ex.name || '').trim().toLowerCase() === rName) {
          return { sku: ex.sku, type: 'name', label: `Same name in inventory (${shelvesOfProduct(ex).join(', ') || 'no shelf'})` };
        }
      }
    }
    return null;
  }

  function formatShortTime(ts) {
    if (!ts || !Number.isFinite(ts)) return '';
    try {
      return new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return ''; }
  }

  function renderZipReviewBanner() {
    const bar = $('#zip-review-banner');
    if (!bar) return;
    if (!pendingImport || !pendingImport.items.length) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    const total = pendingImport.items.length;
    const pendingCnt = pendingImport.items.filter((it) => it.status === 'pending').length;
    const activeIt = cur._zipItemId != null
      ? pendingImport.items.find((x) => x.id === cur._zipItemId)
      : null;
    const skipBtn = $('#btn-zip-skip-next');
    if (activeIt) {
      $('#zip-banner-title').textContent = `📥 Reviewing ZIP #${activeIt.orderNum} of ${total}: ${activeIt.rec.name}`;
      $('#zip-banner-sub').textContent = `Edit any fields & tap Save below (${pendingCnt} pending left)`;
      skipBtn.hidden = false;
    } else {
      $('#zip-banner-title').textContent = `📥 ZIP Queue Loaded (${pendingCnt} of ${total} pending)`;
      $('#zip-banner-sub').textContent = 'Tap ZIP List to pick or continue reviewing 1-by-1.';
      skipBtn.hidden = true;
    }
  }

  function getFilteredImportItems({ ignoreStatusFilter = false } = {}) {
    if (!pendingImport) return [];
    const q = ($('#imp-search').value || '').trim().toLowerCase();
    const fs = $('#imp-shelf-filter').value;
    const st = ignoreStatusFilter ? 'all' : (pendingImport.statusFilter || 'pending');
    const sortBy = ($('#imp-sort') && $('#imp-sort').value) || 'oldest';

    const list = pendingImport.items.filter((it) => {
      if (st === 'pending' && it.status !== 'pending') return false;
      if (st === 'done' && it.status === 'pending') return false;
      if (fs) {
        const lowerShelves = it.shelves.map((s) => s.toLowerCase());
        if (fs === '__none__') {
          if (lowerShelves.length > 0) return false;
        } else if (fs.startsWith('group:')) {
          const grp = fs.slice(6);
          if (!lowerShelves.some((s) => s === grp || s.startsWith(grp + ' · '))) return false;
        } else {
          if (!lowerShelves.includes(fs)) return false;
        }
      }
      if (!q) return true;
      const p = it.rec;
      const hay = [
        p.name, p.sku, p.barcode, p.brand, p.category,
        ...it.shelves,
        ...(p.variants || []).map((v) => v.color)
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });

    if (sortBy === 'newest') {
      list.sort((a, b) => ((b.origTs || 0) - (a.origTs || 0)) || (b.id - a.id));
    } else if (sortBy === 'name') {
      list.sort((a, b) => a.rec.name.localeCompare(b.rec.name));
    } else {
      // First modified (oldest first)
      list.sort((a, b) => ((a.origTs || 0) - (b.origTs || 0)) || (a.id - b.id));
    }
    return list;
  }

  function openZipImportModal() {
    if (!pendingImport) return;
    renderSelectiveImportList();
    const dlg = $('#dlg-import-zip');
    if (!dlg.open) dlg.showModal();
  }

  function renderSelectiveImportList() {
    if (!pendingImport) return;
    // Refresh live conflict badges against current inventory
    for (const it of pendingImport.items) {
      it.conflict = findExistingConflict(it.rec);
    }

    const total = pendingImport.items.length;
    const pendingCnt = pendingImport.items.filter((it) => it.status === 'pending').length;
    const importedCnt = pendingImport.items.filter((it) => it.status === 'imported').length;
    const skippedCnt = pendingImport.items.filter((it) => it.status === 'skipped').length;
    const doneCnt = importedCnt + skippedCnt;

    // Update status filter pills
    const curSt = pendingImport.statusFilter || 'pending';
    document.querySelectorAll('#imp-status-chips [data-imp-st]').forEach((btn) => {
      const k = btn.dataset.impSt;
      btn.classList.toggle('on', k === curSt);
      if (k === 'pending') btn.textContent = `Pending (${pendingCnt})`;
      else if (k === 'all') btn.textContent = `All (${total})`;
      else if (k === 'done') btn.textContent = `Done / Skipped (${doneCnt})`;
    });

    $('#imp-summary').textContent = `${total} in ZIP · ${importedCnt} imported · ${skippedCnt} skipped · ${pendingCnt} pending`;

    const visible = getFilteredImportItems();
    const nextPending = getFilteredImportItems({ ignoreStatusFilter: true }).find((it) => it.status === 'pending')
      || pendingImport.items.find((it) => it.status === 'pending');

    const nextBtn = $('#btn-imp-next');
    if (nextPending) {
      nextBtn.disabled = false;
      nextBtn.textContent = `▶ Review Next (#${nextPending.orderNum}: ${nextPending.rec.name.slice(0, 22)})`;
    } else {
      nextBtn.disabled = true;
      nextBtn.textContent = '✓ All ZIP Items Reviewed';
    }

    if (!visible.length) {
      $('#imp-list').innerHTML = `<div class="empty-state" style="padding:18px">${pendingCnt === 0 ? '🎉 All items in this ZIP have been reviewed! Tap Unload ZIP when done.' : 'No ZIP products match this filter.'}</div>`;
      renderZipReviewBanner();
      return;
    }

    $('#imp-list').innerHTML = visible.map((it) => {
      const p = it.rec;
      const t = typeOf(p.type);
      const qty = productUnits(p);
      const phCount = allPhotosOf(p).length;
      const unitLbl = qty === 1 ? t.unit : t.units;
      const timeStr = formatShortTime(it.origTs);
      const meta = [
        `#${it.orderNum}`,
        timeStr ? `🕒 ${timeStr}` : '',
        p.barcode ? `Code ${p.barcode}` : '',
        p.sku,
        p.brand || p.category || t.label
      ].filter(Boolean).join(' · ');
      const shelfTags = it.shelves.map((s) => `<span class="tag tag-shelf">📍 ${esc(s)}</span>`).join('');
      let stateTag = '';
      if (it.status === 'imported') {
        stateTag = '<span class="tag tag-stock">✓ Imported</span>';
      } else if (it.status === 'skipped') {
        stateTag = '<span class="tag">⏭ Skipped</span>';
      } else if (it.conflict) {
        stateTag = `<span class="tag tag-zero">⚠ ${esc(it.conflict.label)}</span>`;
      } else {
        stateTag = '<span class="tag tag-stock">✨ New</span>';
      }
      const rowCls = [
        'imp-row',
        it.status === 'imported' ? 'imp-done' : '',
        it.status === 'skipped' ? 'imp-skipped' : '',
        cur._zipItemId === it.id ? 'imp-active' : ''
      ].filter(Boolean).join(' ');

      return `<div class="${rowCls}" data-imp-row="${it.id}">
        <div class="imp-row-top">
          <button type="button" class="imp-thumb" data-imp-prev="${it.id}" title="Tap to inspect photos (${phCount})">
            ${it.thumbUrl ? `<img src="${it.thumbUrl}" alt="" loading="lazy">` : t.icon}
          </button>
          <div class="imp-info">
            <div class="imp-name">${esc(p.name)}</div>
            <div class="imp-meta">${esc(meta)}</div>
            <div class="imp-tags">
              ${stateTag}
              <span class="tag">${qty} ${unitLbl}</span>
              <span class="tag">📷 ${phCount}</span>
              ${shelfTags}
            </div>
          </div>
        </div>
        <div class="imp-row-actions">
          <button type="button" class="btn-sm ${it.status === 'pending' ? 'btn-primary' : ''}" data-imp-edit="${it.id}" style="flex:1">
            ${it.status === 'imported' ? '✎ Edit & Import Again' : '✎ Review & Edit Before Saving'}
          </button>
          <button type="button" class="btn-sm" data-imp-skip="${it.id}">
            ${it.status === 'skipped' ? '↩ Restore' : '⏭ Skip'}
          </button>
        </div>
      </div>`;
    }).join('');
    renderZipReviewBanner();
  }

  function applyZipTaxonomyIfNeeded() {
    if (!pendingImport || !pendingImport.taxonomy || pendingImport.taxonomyApplied) return;
    pendingImport.taxonomyApplied = true;
    let taxChanged = false;
    for (const ct of (pendingImport.taxonomy.types || [])) {
      if (ct && ct.id && !BUILTIN_TYPES.has(ct.id) && !customTaxonomy.types.some((x) => x.id === ct.id)) {
        customTaxonomy.types.push(ct);
        taxChanged = true;
      }
    }
    for (const [tid, list] of Object.entries(pendingImport.taxonomy.cats || {})) {
      if (!Array.isArray(list)) continue;
      if (!Array.isArray(customTaxonomy.cats[tid])) customTaxonomy.cats[tid] = [];
      for (const c of list) {
        if (!customTaxonomy.cats[tid].some((x) => x.toLowerCase() === String(c).toLowerCase())) {
          customTaxonomy.cats[tid].push(c);
          taxChanged = true;
        }
      }
    }
    if (taxChanged) saveTaxonomy();
  }

  async function loadZipItemIntoCapture(itemId, { force = false } = {}) {
    if (!pendingImport) return;
    const it = pendingImport.items.find((x) => x.id === itemId);
    if (!it) return;
    if (!force && hasDraftData(cur) && cur._zipItemId !== itemId) {
      const ok = await confirmDialog('Replace your current unsaved draft with this ZIP item to review & edit?', { title: 'Load ZIP Item', okText: 'Load Item' });
      if (!ok) return;
    }

    applyZipTaxonomyIfNeeded();
    const p = it.rec;
    const t = typeOf(p.type);
    const skuTaken = mem.has(p.sku);
    const nextSku = skuTaken ? nextAutoSku(p.type, null, p.name) : p.sku;

    cur = {
      ...blankDraft(p.type),
      type: p.type,
      sizeMode: p.sizeMode || t.defaultMode,
      preset: t.defaultPreset,
      name: p.name,
      sku: nextSku,
      skuManual: !skuTaken,
      category: p.category,
      brand: p.brand,
      price: p.price,
      costPrice: p.costPrice || '',
      location: p.location || activeShelfLabel() || '',
      barcode: p.barcode || '',
      gender: p.gender || '',
      material: p.material || '',
      condition: p.condition || '',
      notes: p.notes || '',
      variants: p.variants.map((v) => ({
        color: v.color || '',
        location: v.location || '',
        qty: v.qty != null ? v.qty : 1,
        sizes: (v.sizes || []).map((s) => ({ size: s.size, qty: s.qty, location: s.location || '' })),
        photos: { ...(v.photos || {}) },
        photoUrls: {},
        photoDocIds: {},
        thumbDataUrl: '',
        aiSlots: Array.isArray(v.aiSlots) ? [...v.aiSlots] : []
      })),
      vi: 0,
      orig: null,
      _zipItemId: it.id
    };
    if (cur.gender || cur.material || cur.condition || cur.notes) {
      $('#more-details').open = true;
    }

    const impDlg = $('#dlg-import-zip');
    if (impDlg && impDlg.open) impDlg.close();
    captureStep = 1;
    setTab('capture');
    renderCapture();
    markDirty();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`Reviewing ZIP #${it.orderNum} "${p.name}" — fix any fields & check matches before saving!`, 4500);
  }

  async function importZipFile(file) {
    if (!window.JSZip) return showToast('ZIP library not loaded.');
    showToast('Reading backup ZIP…', 6000);
    try {
      const z = await window.JSZip.loadAsync(file);
      const parsedEntries = [];
      let zipTaxonomy = null;

      const backupEntry = z.file('backup.json');
      if (backupEntry) {
        const data = JSON.parse(await backupEntry.async('string'));
        if (data.customTaxonomy) zipTaxonomy = data.customTaxonomy;
        for (const bp of (data.products || [])) {
          const origTs = Number(bp.ts) || 0;
          const variants = [];
          for (const bv of (bp.variants || [])) {
            const photos = {};
            for (const [slotId, relPath] of Object.entries(bv.photoFiles || {})) {
              const f = z.file(relPath);
              if (f) photos[slotId] = await f.async('blob');
            }
            variants.push({
              color: bv.color || '',
              location: bv.location || '',
              qty: bv.qty != null ? bv.qty : 1,
              sizes: Array.isArray(bv.sizes) ? bv.sizes : [],
              photos,
              aiSlots: Array.isArray(bv.aiSlots) ? bv.aiSlots : []
            });
          }
          parsedEntries.push({ rec: normalizeRecord({ ...bp, variants }), origTs });
        }
      } else if (z.file('inventory.csv')) {
        // Legacy Shoe Stock ZIP import!
        const csvStr = await z.file('inventory.csv').async('string');
        const rows = parseCsv(csvStr);
        if (rows.length < 2) return showToast('No product rows found in ZIP.');
        const hdr = rows[0].map((h) => h.trim().toLowerCase());
        const idx = (names) => hdr.findIndex((h) => names.includes(h));
        const iName = idx(['name']), iSku = idx(['sku']), iCat = idx(['category']), iBrand = idx(['brand']),
          iBarcode = idx(['barcode']), iPrice = idx(['price', 'selling price']), iCost = idx(['cost price']),
          iLoc = idx(['location']), iNotes = idx(['notes']), iColor = idx(['colour', 'color', 'variant / colour']),
          iSize = idx(['size']), iQty = idx(['qty', 'quantity']), iType = idx(['type']);

        const byKey = new Map();
        for (let r = 1; r < rows.length; r++) {
          const row = rows[r];
          const name = (row[iName] || '').trim();
          if (!name) continue;
          const sku = (iSku >= 0 && row[iSku] ? row[iSku].trim() : cleanCode(name)) || nextAutoSku('shoes');
          const rowLoc = iLoc >= 0 ? (row[iLoc] || '').trim() : '';
          let rec = byKey.get(sku);
          if (!rec) {
            const cat = iCat >= 0 ? (row[iCat] || '').trim() : '';
            const typeGuess = (iType >= 0 && row[iType])
              ? (TYPE_ORDER.find((id) => TYPES[id].label.toLowerCase() === row[iType].trim().toLowerCase()) || inferTypeFromCategory(cat) || 'shoes')
              : (inferTypeFromCategory(cat) || 'shoes');
            rec = {
              sku, ts: Date.now(), type: typeGuess, sizeMode: 'sized',
              name, category: cat,
              brand: iBrand >= 0 ? (row[iBrand] || '').trim() : '',
              barcode: iBarcode >= 0 ? (row[iBarcode] || '').trim() : '',
              price: iPrice >= 0 ? (row[iPrice] || '').trim() : '',
              costPrice: iCost >= 0 ? (row[iCost] || '').trim() : '',
              location: rowLoc,
              notes: iNotes >= 0 ? (row[iNotes] || '').trim() : '',
              gender: '', material: '', condition: '',
              variants: []
            };
            byKey.set(sku, rec);
          }
          const color = iColor >= 0 ? (row[iColor] || '').trim() : '';
          let vr = rec.variants.find((x) => x.color.toLowerCase() === color.toLowerCase());
          if (!vr) {
            vr = { color, location: rowLoc, qty: 0, sizes: [], photos: {} };
            rec.variants.push(vr);
          }
          const sz = iSize >= 0 ? (row[iSize] || '').trim() : '';
          const q = iQty >= 0 ? Math.max(0, parseInt(row[iQty], 10) || 0) : 0;
          if (sz && sz.toLowerCase() !== 'one size') {
            vr.sizes.push({ size: sz, qty: q, location: rowLoc });
          } else {
            vr.qty += q;
          }
        }

        // Attach legacy photos/SKU[_color]_slot.jpg
        const photoEntries = Object.keys(z.files).filter((k) => k.startsWith('photos/') && !z.files[k].dir);
        for (const rec of byKey.values()) {
          if (!rec.variants.length) rec.variants.push(mkVariant(''));
          const anySized = rec.variants.some((v) => v.sizes.length > 0);
          rec.sizeMode = anySized ? 'sized' : 'onesize';
          for (const vr of rec.variants) {
            const pref = `${cleanCode(rec.sku)}${vr.color ? '_' + cleanCode(vr.color) : ''}_`.toLowerCase();
            for (const path of photoEntries) {
              const fname = path.split('/').pop();
              if (fname.toLowerCase().startsWith(pref)) {
                const slot = fname.slice(pref.length).replace(/\.[^.]+$/, '');
                if (slot) vr.photos[slot] = await z.files[path].async('blob');
              }
            }
          }
          parsedEntries.push({ rec: normalizeRecord(rec), origTs: 0 });
        }
      } else {
        return showToast('ZIP does not contain backup.json or inventory.csv.');
      }

      if (!parsedEntries.length) return showToast('No products found inside that ZIP.');

      // Sort by First Modified (oldest first) so orderNum #1..#N follows original capture chronology
      parsedEntries.sort((a, b) => ((a.origTs || 0) - (b.origTs || 0)));

      clearPendingImport();
      const items = parsedEntries.map((entry, idx) => {
        const first = allPhotosOf(entry.rec)[0];
        const thumbUrl = first ? URL.createObjectURL(first.blob) : '';
        return {
          id: idx,
          orderNum: idx + 1,
          origTs: entry.origTs,
          rec: entry.rec,
          shelves: shelvesOfProduct(entry.rec),
          thumbUrl,
          conflict: findExistingConflict(entry.rec),
          status: 'pending'
        };
      });
      pendingImport = {
        taxonomy: zipTaxonomy,
        taxonomyApplied: false,
        statusFilter: 'pending',
        items
      };

      // Populate Shelf filter dropdown from ZIP items
      const exactShelves = uniq(items.flatMap((it) => it.shelves)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
      const shelfGroups = uniq(exactShelves.filter((s) => s.includes(' · ')).map((s) => s.split(' · ')[0].trim()))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
      const hasNone = items.some((it) => it.shelves.length === 0);
      $('#imp-shelf-filter').innerHTML = '<option value="">All shelves in ZIP</option>' +
        shelfGroups.map((g) => `<option value="group:${esc(g.toLowerCase())}">All of ${esc(g)} (all rows)</option>`).join('') +
        exactShelves.map((s) => `<option value="${esc(s.toLowerCase())}">📍 ${esc(s)}</option>`).join('') +
        (hasNone ? '<option value="__none__">(No shelf set)</option>' : '');
      $('#imp-search').value = '';
      $('#imp-sort').value = 'oldest';

      if ($('#dlg-settings').open) $('#dlg-settings').close();
      openZipImportModal();
    } catch (e) {
      console.error(e);
      showToast('Could not read that ZIP file.');
    }
  }

  /* ==================== EVENT WIRING ==================== */
  function bindEvents() {
    // Bottom tabs
    document.querySelectorAll('.tab[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
    });

    // Sticky Store Shelf + Row Bar & Fast Blitz Toggle
    const applyActiveLocToDraft = () => {
      const loc = activeShelfLabel();
      const hasAnySizes = cur.variants.some((vr) => vr.sizes && vr.sizes.length > 0);
      // Only auto-update the product's primary shelf before sizes are recorded (or if blank).
      // Once sizes exist, changing the sticky bar lets you tag additional/same sizes on a DIFFERENT shelf & row!
      if (!cur.orig && (!hasAnySizes || !cur.location.trim())) {
        cur.location = loc;
        $('#f-location').value = loc;
      }
      renderCapture();
      markDirty();
    };

    $('#store-shelf-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bshelf]');
      if (!btn) return;
      const picked = btn.dataset.bshelf;
      blitzState.shelf = blitzState.shelf === picked ? '' : picked;
      if (!blitzState.shelf) { blitzState.row = ''; blitzState.spot = ''; }
      saveBlitzState();
      applyActiveLocToDraft();
    });

    $('#store-row-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-brow]');
      if (!btn) return;
      blitzState.row = btn.dataset.brow;
      if (!isFloorRow(blitzState.row)) blitzState.spot = '';
      saveBlitzState();
      applyActiveLocToDraft();
    });

    $('#store-spot-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bspot]');
      if (!btn) return;
      blitzState.spot = btn.dataset.bspot;
      saveBlitzState();
      applyActiveLocToDraft();
    });

    $('#btn-blitz-toggle').addEventListener('click', () => {
      blitzState.on = !blitzState.on;
      saveBlitzState();
      renderBlitzBar();
      showToast(blitzState.on ? '⚡ Blitz Mode ON — fast shelf capture!' : 'Standard mode restored.');
    });

    // Visual Photo Match Modal ("Already Snapped?")
    $('#btn-match-photo').addEventListener('click', () => {
      $('#match-search').value = '';
      renderMatchGrid();
      $('#dlg-match').showModal();
    });
    $('#btn-match-close').addEventListener('click', () => $('#dlg-match').close());
    $('#match-search').addEventListener('input', renderMatchGrid);
    $('#match-type-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mtype]');
      if (!btn) return;
      matchTypeFilter = btn.dataset.mtype;
      renderMatchGrid();
    });
    $('#match-grid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-match-sku]');
      if (!card) return;
      const sku = card.dataset.matchSku;
      $('#dlg-match').close();
      openProductPreview(sku);
    });

    // 4-Step Capture Wizard Navigation & Live Name Preview
    $('#wizard-steps').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-wstep]');
      if (!btn) return;
      setCaptureStep(Number(btn.dataset.wstep));
    });
    $('#btn-step1-next').addEventListener('click', () => setCaptureStep(2));
    $('#btn-step2-back').addEventListener('click', () => setCaptureStep(1));
    $('#btn-step2-next').addEventListener('click', () => setCaptureStep(3));
    $('#btn-step3-back').addEventListener('click', () => setCaptureStep(2));
    $('#btn-step3-next').addEventListener('click', () => setCaptureStep(4));
    $('#btn-step4-back').addEventListener('click', () => setCaptureStep(3));
    $('#btn-clear-s1').addEventListener('click', () => $('#btn-clear').click());

    $('#code-match-grid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-prev-sku]');
      if (card) openProductPreview(card.dataset.prevSku);
    });
    $('#btn-code-browse-all').addEventListener('click', () => $('#btn-match-photo').click());
    $('#name-match-grid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-prev-sku]');
      if (card) openProductPreview(card.dataset.prevSku);
    });
    $('#btn-show-all-matches').addEventListener('click', () => $('#btn-match-photo').click());

    // Product Multi-Photo Preview Modal & Swipeable Carousel events
    const prevDlg = $('#dlg-prod-preview');
    const prevTrack = $('#prev-gallery');
    const fullDlg = $('#dlg-full-img');
    const fullTrack = $('#fullimg-track');

    const nearestSlideIdx = (trackEl) => {
      const w = trackEl.clientWidth || 1;
      return Math.round(trackEl.scrollLeft / w);
    };

    const bindTrackSync = (trackEl, onUpdate) => {
      let rafPending = false;
      let settleTimer = null;
      const supportsScrollEnd = 'onscrollend' in window;
      trackEl.addEventListener('scroll', () => {
        if (!rafPending) {
          rafPending = true;
          requestAnimationFrame(() => {
            rafPending = false;
            onUpdate(nearestSlideIdx(trackEl), false);
          });
        }
        if (!supportsScrollEnd) {
          clearTimeout(settleTimer);
          settleTimer = setTimeout(() => onUpdate(nearestSlideIdx(trackEl), true), 140);
        }
      }, { passive: true });
      if (supportsScrollEnd) {
        trackEl.addEventListener('scrollend', () => onUpdate(nearestSlideIdx(trackEl), true));
      }
    };

    bindTrackSync(prevTrack, (idx, settled) => updatePreviewSlideUI(idx, { announce: settled }));
    bindTrackSync(fullTrack, (idx, settled) => updateFullImgUI(idx, { announce: settled }));

    $('#btn-prev-slide').addEventListener('click', () => {
      const next = Math.max(0, previewIndex - 1);
      updatePreviewSlideUI(next, { announce: true });
      scrollTrackTo(prevTrack, next);
    });
    $('#btn-next-slide').addEventListener('click', () => {
      const next = Math.min(previewPhotos.length - 1, previewIndex + 1);
      updatePreviewSlideUI(next, { announce: true });
      scrollTrackTo(prevTrack, next);
    });
    $('#prev-thumbs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-thumb-idx]');
      if (!btn) return;
      const idx = Number(btn.dataset.thumbIdx);
      updatePreviewSlideUI(idx, { announce: true });
      scrollTrackTo(prevTrack, idx);
    });
    prevTrack.addEventListener('click', (e) => {
      const slide = e.target.closest('[data-slide-idx]');
      if (slide) openFullImgViewer(Number(slide.dataset.slideIdx));
    });
    $('#btn-prev-zoom').addEventListener('click', () => openFullImgViewer(previewIndex));

    prevDlg.addEventListener('keydown', (e) => {
      if (fullDlg.open || previewPhotos.length <= 1) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = Math.max(0, previewIndex - 1);
        updatePreviewSlideUI(next, { announce: true });
        scrollTrackTo(prevTrack, next);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = Math.min(previewPhotos.length - 1, previewIndex + 1);
        updatePreviewSlideUI(next, { announce: true });
        scrollTrackTo(prevTrack, next);
      }
    });

    // Full-screen swipe viewer events
    $('#btn-fullimg-close').addEventListener('click', () => fullDlg.close());
    $('#btn-full-prev').addEventListener('click', () => {
      const next = Math.max(0, fullImgIndex - 1);
      updateFullImgUI(next, { announce: true });
      scrollTrackTo(fullTrack, next);
    });
    $('#btn-full-next').addEventListener('click', () => {
      const next = Math.min(previewPhotos.length - 1, fullImgIndex + 1);
      updateFullImgUI(next, { announce: true });
      scrollTrackTo(fullTrack, next);
    });
    fullDlg.addEventListener('keydown', (e) => {
      if (previewPhotos.length <= 1) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = Math.max(0, fullImgIndex - 1);
        updateFullImgUI(next, { announce: true });
        scrollTrackTo(fullTrack, next);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = Math.min(previewPhotos.length - 1, fullImgIndex + 1);
        updateFullImgUI(next, { announce: true });
        scrollTrackTo(fullTrack, next);
      }
    });
    fullDlg.addEventListener('close', () => {
      if (prevDlg.open && previewPhotos.length) {
        updatePreviewSlideUI(fullImgIndex, { announce: false });
        scrollTrackTo(prevTrack, fullImgIndex, true);
      } else if (impPreviewUrls.length) {
        impPreviewUrls.forEach((u) => URL.revokeObjectURL(u));
        impPreviewUrls = [];
        previewPhotos = [];
      }
    });

    prevDlg.addEventListener('close', () => {
      if (fullDlg.open) fullDlg.close();
      previewUrls.forEach((u) => URL.revokeObjectURL(u));
      previewUrls = [];
      previewPhotos = [];
      previewIndex = 0;
    });
    $('#btn-prev-x').addEventListener('click', () => prevDlg.close());
    $('#btn-prev-close').addEventListener('click', () => prevDlg.close());
    $('#btn-prev-open').addEventListener('click', async () => {
      const sku = previewSku;
      prevDlg.close();
      if (!sku) return;
      // Jump straight to Step 3 (Stock & Sizes) so adding stock on the current shelf takes 2 taps!
      await openForEdit(sku, true, 3);
      const loc = activeShelfLabel();
      if (loc) showToast(`Opened existing item — tap sizes to add them on ${loc}!`, 4500);
    });
    $('#btn-prev-copy-store').addEventListener('click', async () => {
      const sku = previewSku;
      prevDlg.close();
      if (!sku) return;
      const dupsDlg = $('#dlg-dups');
      if (dupsDlg && dupsDlg.open) dupsDlg.close();
      const targetStore = (settings.activeStore && settings.activeStore !== 'ALL') ? settings.activeStore : '';
      await duplicateProduct(sku, { fromSimilar: true, copyToStore: targetStore, copyPhotos: true });
    });

    $('#btn-prev-dup').addEventListener('click', async () => {
      const sku = previewSku;
      const fromInv = previewFromInventory;
      prevDlg.close();
      if (!sku) return;
      const dupsDlg = $('#dlg-dups');
      if (dupsDlg && dupsDlg.open) dupsDlg.close();
      await duplicateProduct(sku, { fromSimilar: !fromInv });
    });

    // Top bar actions
    $('#btn-export-quick').addEventListener('click', () => {
      if (!mem.size) {
        showToast('Save at least one product before exporting.');
        return;
      }
      setTab('inventory');
      document.querySelector('.export-card').scrollIntoView({ behavior: 'smooth' });
    });

    function renderStoresSettings() {
      const box = $('#set-stores-chips');
      if (!box) return;
      const stores = allKnownStores();
      box.innerHTML = stores.map((s) => `<button type="button" class="chip ${settings.activeStore === s ? 'on' : ''}" data-pick-store="${esc(s)}">🏬 ${esc(s)}</button>`).join('');
    }

    $('#sel-store').addEventListener('change', (e) => {
      settings.activeStore = e.target.value;
      saveSettings();
      if (settings.activeStore !== 'ALL') {
        if (cur.orig && storeOf(cur).toLowerCase() !== settings.activeStore.toLowerCase()) {
          const prevStore = storeOf(cur);
          cur = blankDraft(cur.type);
          captureStep = 1;
          showToast(`Switched to ${settings.activeStore} — closed ${prevStore} item so you don't edit the wrong store.`, 4500);
        } else {
          cur.store = settings.activeStore;
          showToast(`Switched to ${settings.activeStore} store`);
        }
      } else {
        showToast('Viewing All Stores');
      }
      renderHeaderStats();
      if (activeTab === 'inventory') renderInventory();
      else renderCapture();
    });

    $('#f-store').addEventListener('change', (e) => {
      cur.store = e.target.value;
      if (!cur.skuManual && !cur.orig && cur.name.trim()) {
        cur.sku = nextAutoSku(cur.type, null, cur.name, cur.store);
        $('#f-sku').value = cur.sku;
      }
      markDirty();
    });

    $('#btn-add-store').addEventListener('click', () => {
      const v = ($('#set-new-store').value || '').trim();
      if (!v) return;
      if (!settings.stores.some((s) => s.toLowerCase() === v.toLowerCase())) {
        settings.stores.push(v);
      }
      settings.activeStore = v;
      saveSettings();
      $('#set-new-store').value = '';
      renderStoresSettings();
      renderHeaderStats();
      showToast(`Added "${v}" store!`);
    });

    $('#set-stores-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-store]');
      if (!btn) return;
      settings.activeStore = btn.dataset.pickStore;
      saveSettings();
      renderStoresSettings();
      renderHeaderStats();
      if (activeTab === 'inventory') renderInventory();
      else renderCapture();
    });

    $('#btn-tag-surulere').addEventListener('click', async () => {
      let cnt = 0;
      for (const p of mem.values()) {
        if (!p.store) {
          p.store = 'Surulere';
          await dbPut(p, false);
          cnt++;
        }
      }
      renderHeaderStats();
      if (activeTab === 'inventory') renderInventory();
      showToast(cnt ? `Tagged ${cnt} untagged products as Surulere!` : 'All products already have a store tag.');
    });

    $('#btn-settings').addEventListener('click', () => {
      $('#set-currency').value = settings.currency;
      $('#set-photo-quality').value = settings.photoQuality;
      $('#set-photo-folders').value = settings.photoFolders;
      $('#set-woo-base').value = settings.wooBaseUrl;
      $('#set-cld-cloud').value = settings.cldCloud || '';
      $('#set-cld-preset').value = settings.cldPreset || '';
      $('#set-ai-key').value = settings.aiKey || '';
      $('#set-ai-model').value = settings.aiModel || 'gemini-nano-banana-2.1';
      $('#set-ai-style').value = settings.aiStyle || 'white';
      renderThemeButtons();
      renderStoresSettings();
      renderCustomTaxonomySettings();
      $('#dlg-settings').showModal();
    });
    $('#btn-settings-close').addEventListener('click', () => $('#dlg-settings').close());

    // Helper: render custom types & categories inside Settings
    function renderCustomTaxonomySettings() {
      const box = $('#custom-types-list');
      const items = [];
      for (const ct of customTaxonomy.types) {
        const subCount = categoriesForType(ct.id).length;
        items.push(`<div class="custom-row">
          <div><strong>${esc(ct.icon)} ${esc(ct.label)}</strong> <span class="mut">(${esc(ct.prefix)} · ${ct.defaultMode === 'sized' ? 'Sized' : 'One Size'} · ${subCount} cats)</span></div>
          <button type="button" class="btn-link" data-rm-ctype="${esc(ct.id)}">Remove</button>
        </div>`);
      }
      for (const [tid, list] of Object.entries(customTaxonomy.cats)) {
        if (!Array.isArray(list) || !list.length) continue;
        const parentLbl = typeOf(tid).label;
        for (const c of list) {
          items.push(`<div class="custom-row">
            <div><strong>${esc(c)}</strong> <span class="mut">under ${esc(parentLbl)}</span></div>
            <button type="button" class="btn-link" data-rm-ccat="${esc(tid)}::${esc(c)}">Remove</button>
          </div>`);
        }
      }
      box.innerHTML = items.length ? items.join('') : '<p class="mut small-hint" style="margin:0">No custom types or categories added yet.</p>';
    }

    $('#custom-types-list').addEventListener('click', async (e) => {
      const rmType = e.target.closest('[data-rm-ctype]');
      if (rmType) {
        const tid = rmType.dataset.rmCtype;
        const lbl = typeOf(tid).label;
        if (await confirmDialog(`Remove custom product type "${lbl}"? Existing saved products will stay in your inventory.`, { title: 'Remove Type', okText: 'Remove', danger: true })) {
          removeCustomType(tid);
          renderCustomTaxonomySettings();
          renderCapture();
          if (activeTab === 'inventory') renderInventory();
          showToast(`Removed type "${lbl}"`);
        }
        return;
      }
      const rmCat = e.target.closest('[data-rm-ccat]');
      if (rmCat) {
        const [tid, cname] = rmCat.dataset.rmCcat.split('::');
        removeCustomCategory(tid, cname);
        renderCustomTaxonomySettings();
        renderCapture();
        showToast(`Removed category "${cname}"`);
      }
    });

    // Open "Add Product Type" dialog
    function openAddTypeDialog() {
      $('#nt-name').value = '';
      $('#nt-icon').value = '👕';
      $('#nt-mode').value = 'onesize';
      $('#nt-unit').value = 'pc';
      $('#nt-preset').value = 'alpha';
      $('#nt-prefix').value = '';
      $('#nt-cats').value = '';
      $('#nt-slots').value = 'Front, Back, Detail, Tag / Box';
      $('#nt-icon-chips').innerHTML = TYPE_ICONS.map((ic) =>
        `<button type="button" class="chip ${ic === '👕' ? 'on' : ''}" data-pick-icon="${ic}">${ic}</button>`
      ).join('');
      $('#dlg-type').showModal();
      $('#nt-name').focus();
    }

    $('#nt-icon-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-icon]');
      if (!btn) return;
      $('#nt-icon').value = btn.dataset.pickIcon;
      $('#nt-icon-chips').querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === btn));
    });
    $('#btn-settings-add-type').addEventListener('click', () => {
      $('#dlg-settings').close();
      openAddTypeDialog();
    });
    $('#btn-type-close').addEventListener('click', () => $('#dlg-type').close());
    $('#btn-type-cancel').addEventListener('click', () => $('#dlg-type').close());

    $('#form-type').addEventListener('submit', (e) => {
      e.preventDefault();
      const label = $('#nt-name').value.trim();
      if (!label) return showToast('Enter a type name.');
      const baseId = cleanCode(label).toLowerCase() || 'custom';
      let id = baseId;
      let n = 2;
      while (TYPES[id]) { id = `${baseId}-${n++}`; }

      let prefix = ($('#nt-prefix').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')).slice(0, 4);
      if (!prefix) {
        const letters = label.toUpperCase().replace(/[^A-Z]/g, '');
        prefix = (letters.slice(0, 2) || 'IT').padEnd(2, 'X');
      }

      const rawCats = $('#nt-cats').value.split(',').map((s) => s.trim()).filter(Boolean);
      const rawSlots = $('#nt-slots').value.split(',').map((s) => s.trim()).filter(Boolean);
      const slots = (rawSlots.length ? rawSlots : ['Front', 'Back', 'Detail', 'Tag / Box']).map((lbl, idx) => ({
        id: cleanCode(lbl).toLowerCase() || `slot-${idx + 1}`,
        label: lbl
      }));

      const newType = {
        id,
        label,
        icon: $('#nt-icon').value.trim() || '📦',
        prefix,
        folder: cleanCode(label) || 'Custom',
        unit: $('#nt-unit').value === 'pair' ? 'pair' : 'pc',
        defaultMode: $('#nt-mode').value === 'sized' ? 'sized' : 'onesize',
        defaultPreset: $('#nt-preset').value || 'alpha',
        cats: uniq(rawCats),
        slots
      };

      customTaxonomy.types.push(newType);
      saveTaxonomy();

      // Switch immediately to the new type on Capture
      cur.type = newType.id;
      cur.sizeMode = newType.defaultMode;
      cur.preset = newType.defaultPreset;
      cur.category = newType.cats[0] || '';
      if (!cur.skuManual && !cur.orig) cur.sku = cur.name.trim() ? nextAutoSku(newType.id, null, cur.name) : '';

      $('#dlg-type').close();
      renderCapture();
      markDirty();
      showToast(`Added product type "${label}"!`);
    });

    // Category quick-pick chips & "+ Add category" dialog
    $('#cat-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-cat]');
      if (!btn) return;
      const val = btn.dataset.pickCat;
      cur.category = cur.category.trim().toLowerCase() === val.toLowerCase() ? '' : val;
      $('#f-category').value = cur.category;
      $('#cat-chips').querySelectorAll('[data-pick-cat]').forEach((c) =>
        c.classList.toggle('on', cur.category.trim().toLowerCase() === c.dataset.pickCat.toLowerCase())
      );
      markDirty();
    });

    $('#btn-add-cat').addEventListener('click', () => {
      const t = typeOf(cur.type);
      $('#dlg-cat-sub').textContent = `This category will be saved under "${t.icon} ${t.label}" so you can pick it in 1 tap.`;
      const existing = categoriesForType(cur.type).map((c) => c.toLowerCase());
      const typed = cur.category.trim();
      $('#nc-name').value = (typed && !existing.includes(typed.toLowerCase())) ? typed : '';
      $('#dlg-cat').showModal();
      $('#nc-name').focus();
    });
    $('#btn-cat-close').addEventListener('click', () => $('#dlg-cat').close());
    $('#btn-cat-cancel').addEventListener('click', () => $('#dlg-cat').close());

    $('#form-cat').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#nc-name').value.trim();
      if (!name) return showToast('Enter a category name.');
      addCustomCategory(cur.type, name);
      cur.category = name;
      $('#dlg-cat').close();
      renderCapture();
      markDirty();
      showToast(`Added category "${name}"`);
    });

    // Product Type switch (and "+ Add Type" button)
    $('#type-grid').addEventListener('click', (e) => {
      if (e.target.closest('#btn-grid-add-type')) {
        openAddTypeDialog();
        return;
      }
      const btn = e.target.closest('[data-type]');
      if (!btn) return;
      const newType = btn.dataset.type;
      if (newType === cur.type) return;
      const t = typeOf(newType);
      const prevDefaultMode = typeOf(cur.type).defaultMode;
      cur.type = newType;
      cur.preset = t.defaultPreset;
      // Switch sizing mode automatically if user hasn't entered sizes yet
      const hasSizes = cur.variants.some((v) => v.sizes.length > 0);
      if (!hasSizes || cur.sizeMode === prevDefaultMode) {
        cur.sizeMode = hasSizes ? 'sized' : t.defaultMode;
      }
      if (!cur.skuManual && !cur.orig) cur.sku = cur.name.trim() ? nextAutoSku(newType, null, cur.name) : '';
      renderCapture();
      markDirty();
    });

    // Text inputs
    const fieldMap = [
      ['#f-name', 'name'], ['#f-category', 'category'], ['#f-brand', 'brand'],
      ['#f-price', 'price'], ['#f-cost', 'costPrice'], ['#f-location', 'location'],
      ['#f-barcode', 'barcode'], ['#f-material', 'material'], ['#f-condition', 'condition'],
      ['#f-notes', 'notes']
    ];
    for (const [sel, key] of fieldMap) {
      $(sel).addEventListener('input', (e) => {
        cur[key] = e.target.value;
        if (key === 'name') {
          if (!cur.skuManual && !cur.orig) {
            cur.sku = cur.name.trim() ? nextAutoSku(cur.type, null, cur.name) : '';
            $('#f-sku').value = cur.sku;
            renderSkuDuplicateWarning();
          }
          renderNameMatches();
          renderStepBar();
        }
        if (key === 'barcode') {
          renderNameMatches();
        }
        if (key === 'price' || key === 'costPrice') renderMargin();
        if (key === 'category') {
          const val = cur.category.trim().toLowerCase();
          $('#cat-chips').querySelectorAll('[data-pick-cat]').forEach((c) =>
            c.classList.toggle('on', val === c.dataset.pickCat.toLowerCase())
          );
        }
        markDirty();
      });
    }
    $('#btn-open-dup').addEventListener('click', () => {
      const dupSku = $('#sku-dup-warn').dataset.dupSku;
      if (dupSku) openProductPreview(dupSku);
    });
    $('#f-barcode').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        const codeRaw = (cur.barcode || '').trim();
        if (codeRaw) {
          const activeSt = settings.activeStore && settings.activeStore !== 'ALL' ? settings.activeStore : '';
          const matches = [...mem.values()].filter((p) =>
            p.sku !== cur.orig &&
            ((p.barcode && codesMatchExact(p.barcode, codeRaw)) || codesMatchExact(p.sku, codeRaw))
          );
          const exact = (activeSt && matches.find((p) => storeOf(p).toLowerCase() === activeSt.toLowerCase())) || matches[0];
          if (exact && !cur.name.trim()) {
            openProductPreview(exact.sku);
            return;
          }
        }
        $('#f-name').focus();
      }
    });
    $('#f-name').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); setCaptureStep(2); }
    });

    $('#f-sku').addEventListener('input', (e) => {
      cur.sku = e.target.value;
      cur.skuManual = e.target.value.trim().length > 0;
      renderSkuDuplicateWarning();
      markDirty();
    });
    $('#btn-gen-sku').addEventListener('click', () => {
      cur.skuManual = false;
      cur.sku = nextAutoSku(cur.type, cur.orig, cur.name, cur.store);
      $('#f-sku').value = cur.sku;
      renderSkuDuplicateWarning();
      markDirty();
      showToast(`SKU set to ${cur.sku}`);
    });

    // Gender chips
    $('#gender-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-gender]');
      if (!btn) return;
      cur.gender = cur.gender === btn.dataset.gender ? '' : btn.dataset.gender;
      renderCapture();
      markDirty();
    });

    // Barcode scan (in capture form)
    $('#in-scan').addEventListener('change', async (e) => {
      const inputEl = e.target;
      const file = inputEl.files && inputEl.files[0];
      if (!file) return;
      showToast('Reading barcode…', 4000);
      try {
        const code = await decodeBarcodeFromFile(file);
        if (!code) return showToast('No barcode found. Hold steady in good light or type it.');
        const cleanScanned = code.trim();
        cur.barcode = cleanScanned;
        $('#f-barcode').value = cleanScanned;
        renderNameMatches();
        markDirty();
        const existing = [...mem.values()].find((p) =>
          p.sku !== cur.orig &&
          ((p.barcode && codesMatchExact(p.barcode, cleanScanned)) || codesMatchExact(p.sku, cleanScanned))
        );
        if (existing) {
          showToast(`Code "${cleanScanned}" matches "${existing.name}" — check photos below.`);
          openProductPreview(existing.sku);
        } else {
          showToast(`Scanned code: ${cleanScanned}`);
          if (!cur.name.trim()) $('#f-name').focus();
        }
      } finally {
        try { inputEl.value = ''; } catch (e2) {}
      }
    });

    // Variants
    const updateActiveVariantChip = () => {
      const chip = document.querySelector(`#var-chips [data-vi="${cur.vi}"]`);
      if (chip) {
        const cnt = variantUnits(V(), cur.sizeMode);
        const vloc = (V().location || '').trim();
        chip.textContent = `${V().color.trim() || (cur.variants.length === 1 ? 'Default' : `Variant ${cur.vi + 1}`)} · ${cnt}${vloc ? ` · 📍${vloc}` : ''}`;
      }
    };
    $('#f-color').addEventListener('input', (e) => {
      V().color = e.target.value;
      updateActiveVariantChip();
      const curColLow = V().color.trim().toLowerCase();
      $('#color-quick-chips')?.querySelectorAll('[data-color]').forEach((btn) => {
        btn.classList.toggle('on', btn.dataset.color.toLowerCase() === curColLow);
      });
      const tagName = V().color.trim() ? `— ${V().color.trim()}` : '';
      $('#lbl-stock-for').textContent = tagName;
      $('#lbl-photo-for').textContent = tagName;
      markDirty();
    });
    $('#color-quick-chips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-color]');
      if (!btn) return;
      const col = btn.dataset.color || '';
      V().color = col;
      $('#f-color').value = col;
      updateActiveVariantChip();
      $('#color-quick-chips').querySelectorAll('[data-color]').forEach((b) => {
        b.classList.toggle('on', b === btn);
      });
      const tagName = col.trim() ? `— ${col.trim()}` : '';
      $('#lbl-stock-for').textContent = tagName;
      $('#lbl-photo-for').textContent = tagName;
      markDirty();
    });
    $('#f-var-location').addEventListener('input', (e) => {
      V().location = e.target.value;
      updateActiveVariantChip();
      markDirty();
    });

    $('#var-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vi]');
      if (!btn) return;
      cur.vi = Number(btn.dataset.vi);
      renderCapture();
      markDirty();
    });
    $('#step3-var-chips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vi]');
      if (!btn) return;
      cur.vi = Number(btn.dataset.vi);
      renderCapture();
      markDirty();
    });

    $('#btn-add-var').addEventListener('click', () => {
      if (!V().color.trim()) {
        $('#f-color').focus();
        return showToast('Name the current colour/style first.');
      }
      cur.variants.push(mkVariant(''));
      cur.vi = cur.variants.length - 1;
      renderCapture();
      $('#f-color').focus();
      markDirty();
    });

    $('#btn-rm-var').addEventListener('click', async () => {
      if (cur.variants.length <= 1) return;
      if (await confirmDialog('Remove this variant along with its stock and photos?', { title: 'Remove Variant', okText: 'Remove', danger: true })) {
        cur.variants.splice(cur.vi, 1);
        cur.vi = Math.max(0, cur.vi - 1);
        renderCapture();
        markDirty();
      }
    });

    // Sizing Mode switch
    $('#mode-onesize').addEventListener('click', () => {
      if (cur.sizeMode === 'onesize') return;
      cur.sizeMode = 'onesize';
      for (const vr of cur.variants) {
        if (vr.sizes.length) vr.qty = vr.sizes.reduce((a, s) => a + s.qty, 0);
      }
      renderCapture();
      markDirty();
    });
    $('#mode-sized').addEventListener('click', () => {
      if (cur.sizeMode === 'sized') return;
      cur.sizeMode = 'sized';
      renderCapture();
      markDirty();
    });

    // One-size controls
    $('#os-minus').addEventListener('click', () => {
      V().qty = Math.max(0, (Number(V().qty) || 0) - 1);
      renderCapture();
      markDirty();
    });
    $('#os-plus').addEventListener('click', () => {
      V().qty = (Number(V().qty) || 0) + 1;
      renderCapture();
      markDirty();
    });
    $('#os-qty').addEventListener('input', (e) => {
      V().qty = Math.max(0, Math.floor(Number(e.target.value) || 0));
      markDirty();
    });
    document.querySelectorAll('[data-os-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        V().qty = (Number(V().qty) || 0) + Number(btn.dataset.osAdd);
        renderCapture();
        markDirty();
      });
    });

    // Sized controls
    $('#preset-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset]');
      if (!btn) return;
      cur.preset = btn.dataset.preset;
      renderCapture();
    });

    const resolveSizeLoc = (s) => (s.location || V().location || cur.location || '').trim();

    const addSizeEntry = (sz, q = 1, explicitLoc = null) => {
      const baseLoc = (V().location || cur.location || '').trim();
      const targetLoc = (explicitLoc !== null ? explicitLoc : (activeShelfLabel() || baseLoc)).trim();
      const found = V().sizes.find((s) =>
        s.size.toLowerCase() === sz.toLowerCase() &&
        resolveSizeLoc(s).toLowerCase() === targetLoc.toLowerCase()
      );
      if (found) {
        found.qty += q;
        if (!found.location && targetLoc) found.location = targetLoc;
      } else {
        V().sizes.push({ size: sz, qty: q, location: targetLoc });
      }
      sortSizes(V().sizes);
    };

    $('#size-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-qsize]');
      if (!btn) return;
      addSizeEntry(btn.dataset.qsize, 1);
      renderCapture();
      markDirty();
    });

    $('#cs-minus').addEventListener('click', () => {
      $('#f-custom-qty').value = Math.max(1, (parseInt($('#f-custom-qty').value, 10) || 1) - 1);
    });
    $('#cs-plus').addEventListener('click', () => {
      $('#f-custom-qty').value = (parseInt($('#f-custom-qty').value, 10) || 0) + 1;
    });

    const addCustomSize = () => {
      const sz = $('#f-custom-size').value.trim();
      const q = Math.max(1, parseInt($('#f-custom-qty').value, 10) || 1);
      const customLoc = ($('#f-custom-loc')?.value || '').trim();
      if (!sz) return showToast('Enter a size first.');
      addSizeEntry(sz, q, customLoc || null);
      $('#f-custom-size').value = '';
      $('#f-custom-qty').value = '1';
      if ($('#f-custom-loc')) $('#f-custom-loc').value = '';
      renderCapture();
      markDirty();
      $('#f-custom-size').focus();
    };
    $('#btn-add-size').addEventListener('click', addCustomSize);
    ['#f-custom-size', '#f-custom-qty', '#f-custom-loc'].forEach((s) => {
      $(s).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addCustomSize(); } });
    });

    $('#selected-sizes').addEventListener('input', (e) => {
      const inp = e.target.closest('[data-sloc]');
      if (!inp) return;
      const idx = Number(inp.dataset.sloc);
      if (V().sizes[idx]) {
        V().sizes[idx].location = inp.value;
        markDirty();
      }
    });

    $('#selected-sizes').addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const list = V().sizes;
      if (btn.dataset.ssplit !== undefined) {
        const idx = Number(btn.dataset.ssplit);
        const orig = list[idx];
        if (!orig) return;
        const origLoc = resolveSizeLoc(orig);
        // Ensure original row retains its explicit shelf so changing shelves later never blurs them
        if (!orig.location && origLoc) orig.location = origLoc;
        const activeLoc = activeShelfLabel();
        const alreadyHasActive = activeLoc && list.some((s) =>
          s.size.toLowerCase() === orig.size.toLowerCase() &&
          resolveSizeLoc(s).toLowerCase() === activeLoc.toLowerCase()
        );
        const newLoc = (activeLoc && !alreadyHasActive) ? activeLoc : '';
        const newEntry = { size: orig.size, qty: 1, location: newLoc };
        list.splice(idx + 1, 0, newEntry);
        renderCapture();
        markDirty();
        const locEl = document.querySelector(`#selected-sizes [data-sloc="${idx + 1}"]`);
        if (locEl) {
          locEl.focus();
          if (newLoc) locEl.select();
        }
        showToast(newLoc
          ? `Added Size ${orig.size} on ${newLoc} — edit shelf or qty anytime.`
          : `Added another Size ${orig.size} row — pick or type its shelf & row!`);
        return;
      }
      if (btn.dataset.srm !== undefined) {
        list.splice(Number(btn.dataset.srm), 1);
      } else if (btn.dataset.sd !== undefined) {
        const idx = Number(btn.dataset.sd);
        const next = list[idx].qty + Number(btn.dataset.step);
        if (next <= 0) list.splice(idx, 1);
        else list[idx].qty = next;
      } else return;
      renderCapture();
      markDirty();
    });

    $('#btn-copy-sizes').addEventListener('click', () => {
      const other = cur.variants.find((vr, idx) => idx !== cur.vi && vr.sizes.length > 0);
      if (!other) return;
      V().sizes = other.sizes.map((s) => ({ ...s }));
      renderCapture();
      markDirty();
      showToast('Copied sizes from other variant.');
    });

    // Photos
    $('#photo-grid').addEventListener('click', (e) => {
      const rmBtn = e.target.closest('[data-px]');
      if (rmBtn) {
        e.preventDefault();
        e.stopPropagation();
        const k = rmBtn.dataset.px;
        delete V().photos[k];
        if (Array.isArray(V().aiSlots)) V().aiSlots = V().aiSlots.filter((s) => s !== k);
        renderCapture();
        markDirty();
        return;
      }
      const previewEl = e.target.closest('[data-preview]');
      if (previewEl) openLightbox(previewEl.dataset.preview);
    });
    $('#photo-grid').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const previewEl = e.target.closest('[data-preview]');
      if (previewEl) { e.preventDefault(); openLightbox(previewEl.dataset.preview); }
    });

    $('#photo-grid').addEventListener('change', async (e) => {
      const inputEl = e.target;
      const slot = inputEl.closest('[data-slot]');
      const file = inputEl.files && inputEl.files[0];
      if (!slot || !file) return;
      const slotId = slot.dataset.slot;
      const lblEl = slot.querySelector('.slot-lbl');
      const prevTxt = lblEl ? lblEl.textContent : '';
      if (lblEl) lblEl.textContent = 'Saving…';
      try {
        await assignPhotoToSlot(slotId, file);
      } catch (err) {
        console.error('Photo capture error:', err);
        if (lblEl) lblEl.textContent = prevTxt;
        showToast('Could not read photo from camera. Please try again.');
      } finally {
        // Clear input value AFTER reading the file (clearing before reading drops content:// URIs on Android WebView!)
        try { inputEl.value = ''; } catch (e2) {}
      }
    });

    // Gallery multi-pick (fills empty standard slots first, then adds extra-N)
    $('#in-gallery-extra').addEventListener('change', async (e) => {
      const inputEl = e.target;
      const files = [...(inputEl.files || [])];
      if (!files.length) return;
      const v = V();
      const baseSlots = typeOf(cur.type).slots.map((s) => s.id);
      let added = 0;
      for (const f of files) {
        try {
          const emptyBase = baseSlots.find((id) => !v.photos[id]);
          await assignPhotoToSlot(emptyBase || '__extra__', f);
          added++;
        } catch (err) {}
      }
      try { inputEl.value = ''; } catch (e2) {}
      if (added) showToast(`Added ${added} photo${added === 1 ? '' : 's'} from gallery.`);
    });

    // Lightbox actions & swipe navigation (Capture Step 4)
    $('#btn-photo-close').addEventListener('click', closeLightbox);
    $('#btn-lb-prev').addEventListener('click', () => stepLightbox(-1));
    $('#btn-lb-next').addEventListener('click', () => stepLightbox(1));
    let lbTouchX = null, lbTouchY = null;
    $('#lightbox-wrap').addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) {
        lbTouchX = e.touches[0].clientX;
        lbTouchY = e.touches[0].clientY;
      }
    }, { passive: true });
    $('#lightbox-wrap').addEventListener('touchend', (e) => {
      if (lbTouchX === null || !e.changedTouches || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - lbTouchX;
      const dy = e.changedTouches[0].clientY - lbTouchY;
      lbTouchX = null; lbTouchY = null;
      if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        stepLightbox(dx < 0 ? 1 : -1);
      }
    }, { passive: true });
    $('#dlg-photo').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepLightbox(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepLightbox(1); }
    });
    $('#btn-photo-free-bg').addEventListener('click', () => {
      if (!lightboxState) return;
      cleanSingleSlotFreeBg(lightboxState.slotId, true);
    });
    $('#btn-free-bg-all').addEventListener('click', cleanAllSlotsFreeBg);
    $('#btn-photo-del').addEventListener('click', () => {
      if (!lightboxState) return;
      const k = lightboxState.slotId;
      delete V().photos[k];
      if (Array.isArray(V().aiSlots)) V().aiSlots = V().aiSlots.filter((s) => s !== k);
      closeLightbox();
      renderCapture();
      markDirty();
    });
    $('#btn-photo-regen').addEventListener('click', async () => {
      if (!lightboxState || aiBusy || !ensureAiKeyReady()) return;
      const slotId = lightboxState.slotId;
      const v = V();
      const ref = getReferencePhotoBlob(v);
      if (!ref) return;
      closeLightbox();
      aiBusy = true;
      updateAiBarState(`Regenerating ${slotLabel(cur.type, slotId)}…`);
      try {
        const imgBlob = await callGeminiImage(ref.blob, buildViewPrompt(slotId, slotLabel(cur.type, slotId)));
        v.photos[slotId] = imgBlob;
        if (v.photoUrls) delete v.photoUrls[slotId];
        if (v.photoDocIds) delete v.photoDocIds[slotId];
        v.thumbDataUrl = '';
        if (!Array.isArray(v.aiSlots)) v.aiSlots = [];
        if (!v.aiSlots.includes(slotId)) v.aiSlots.push(slotId);
        renderCapture();
        markDirty();
        openLightbox(slotId);
        showToast(`✨ Regenerated ${slotLabel(cur.type, slotId)} photo!`);
      } catch (err) {
        showToast(explainAiError(err), 6000);
      } finally {
        aiBusy = false;
        updateAiBarState();
      }
    });

    // AI Studio action bar
    $('#btn-ai-views').addEventListener('click', generateMissingViewsAI);
    $('#btn-ai-clean').addEventListener('click', generateCleanStudioShotAI);
    $('#btn-ai-fill').addEventListener('click', autoFillDetailsFromPhotoAI);
    for (const sel of ['#in-retake-cam', '#in-retake-gal']) {
      $(sel).addEventListener('change', async (e) => {
        const inputEl = e.target;
        const f = inputEl.files && inputEl.files[0];
        if (!f || !lightboxState) return;
        const slotId = lightboxState.slotId;
        try {
          await assignPhotoToSlot(slotId, f);
          openLightbox(slotId);
        } catch (err) {
          showToast('Could not replace photo.');
        } finally {
          try { inputEl.value = ''; } catch (e2) {}
        }
      });
    }

    // Edit banner actions
    $('#btn-cancel-edit').addEventListener('click', () => $('#btn-clear').click());
    $('#btn-clone-cur').addEventListener('click', () => {
      if (cur.orig) duplicateProduct(cur.orig);
    });

    // Clear / Save
    $('#btn-clear').addEventListener('click', async () => {
      if (hasDraftData(cur) && !await confirmDialog(
        cur.orig ? 'Cancel editing and discard your changes?' : 'Clear this unsaved draft?',
        { title: cur.orig ? 'Cancel Edit' : 'Clear Draft', okText: 'Discard', danger: true }
      )) return;
      const keepType = cur.type;
      cur = blankDraft(keepType);
      const stickyLoc = activeShelfLabel();
      if (stickyLoc) cur.location = stickyLoc;
      captureStep = 1;
      $('#more-details').open = false;
      renderCapture();
      await saveDraft();
    });

    $('#btn-save').addEventListener('click', async () => {
      const name = cur.name.trim();
      if (!name) {
        setCaptureStep(1, { focus: true });
        return showToast('Product name is required so items stay identifiable even if moved.');
      }

      let sku = cleanCode(cur.sku);
      if (!sku) sku = nextAutoSku(cur.type, cur.orig, name);

      // Block duplicate SKUs & offer to open the existing product instead
      const dupBySku = findDuplicateBySku(sku, cur.orig);
      if (dupBySku) {
        const dt = typeOf(dupBySku.type);
        const dq = productUnits(dupBySku);
        const details = [dupBySku.name, dupBySku.brand, `${dq} ${dq === 1 ? dt.unit : dt.units}`].filter(Boolean).join(' · ');
        const openExisting = await confirmDialog(
          `SKU "${dupBySku.sku}" already exists (${details}). Duplicate SKUs are blocked — open the existing product to update stock or add a variant, or tap Cancel to change the SKU.`,
          { title: 'SKU Already Exists', okText: 'Open Existing' }
        );
        if (openExisting) {
          return openForEdit(dupBySku.sku, true, 3);
        }
        setCaptureStep(2);
        $('#f-sku').focus();
        $('#f-sku').select();
        return;
      }

      // Variant validation
      const colorNames = cur.variants.map((v) => v.color.trim().toLowerCase());
      if (cur.variants.length > 1) {
        const emptyIdx = colorNames.findIndex((n) => !n);
        if (emptyIdx >= 0) {
          cur.vi = emptyIdx;
          captureStep = 2;
          renderCapture();
          $('#f-color').focus();
          return showToast('Give every colour/style variant a name.');
        }
      }
      const dupIdx = colorNames.findIndex((n, i) => colorNames.indexOf(n) !== i);
      if (dupIdx >= 0) {
        cur.vi = dupIdx;
        captureStep = 2;
        renderCapture();
        $('#f-color').focus();
        return showToast('Two variants have the same name.');
      }

      // Stock sanity check
      const totalStock = cur.variants.reduce((a, v) => a + variantUnits(v, cur.sizeMode), 0);
      if (totalStock === 0 && !await confirmDialog('Stock quantity is 0. Save anyway?', { title: 'Zero Stock', okText: 'Save Anyway' })) {
        return;
      }

      const P = [...mem.values()];
      const canon = (val, pool) => {
        val = val.trim();
        return pool.find((x) => x.toLowerCase() === val.toLowerCase()) || val;
      };
      const t = typeOf(cur.type);

      const rec = {
        sku,
        ts: Date.now(),
        type: cur.type,
        sizeMode: cur.sizeMode,
        name,
        category: canon(cur.category, categoriesForType(cur.type)),
        brand: canon(cur.brand, P.map((p) => p.brand)),
        price: cur.price.trim(),
        costPrice: cur.costPrice.trim(),
        location: cur.location.trim(),
        store: (cur.store || (settings.activeStore !== 'ALL' ? settings.activeStore : 'Surulere')).trim(),
        barcode: cur.barcode.trim(),
        gender: cur.gender,
        material: canon(cur.material, [...DEFAULT_MATERIALS, ...P.map((p) => p.material)]),
        condition: cur.condition,
        notes: cur.notes.trim(),
        variants: cur.variants.map((v) => ({
          color: v.color.trim(),
          location: (v.location || '').trim(),
          qty: cur.sizeMode === 'onesize' ? Math.max(0, Math.floor(Number(v.qty) || 0)) : v.sizes.reduce((a, s) => a + s.qty, 0),
          sizes: cur.sizeMode === 'sized' ? v.sizes.map((s) => ({ size: s.size, qty: s.qty, location: (s.location || '').trim() })) : [],
          photos: { ...v.photos },
          photoUrls: v.photoUrls ? { ...v.photoUrls } : {},
          photoDocIds: v.photoDocIds ? { ...v.photoDocIds } : {},
          thumbDataUrl: v.thumbDataUrl || '',
          aiSlots: Array.isArray(v.aiSlots) ? [...v.aiSlots] : []
        }))
      };

      if (rec.category) addCustomCategory(rec.type, rec.category);
      const wasEdit = Boolean(cur.orig);
      const oldSku = cur.orig;
      const savedZipId = cur._zipItemId;
      // Write new record FIRST before deleting old SKU so a crash/quota error can never lose data
      await dbPut(rec);
      if (oldSku && oldSku !== sku) await dbDelete(oldSku);

      if (savedZipId != null && pendingImport) {
        const zIt = pendingImport.items.find((x) => x.id === savedZipId);
        if (zIt) zIt.status = 'imported';
      }

      const keepType = cur.type;
      cur = blankDraft(keepType);
      const stickyLoc = activeShelfLabel();
      if (stickyLoc) cur.location = stickyLoc;
      captureStep = 1;
      $('#more-details').open = false;
      renderCapture();
      await saveDraft();
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (savedZipId != null && pendingImport) {
        const leftCnt = pendingImport.items.filter((x) => x.status === 'pending').length;
        showToast(leftCnt
          ? `Saved "${rec.name}" (${rec.sku}) — ${leftCnt} left in ZIP queue!`
          : `🎉 Saved "${rec.name}" — all ZIP items reviewed!`, 4500);
        openZipImportModal();
      } else {
        showToast(`${wasEdit ? 'Updated' : 'Saved'} "${rec.name}" (${rec.sku})`);
        setTimeout(() => $('#f-name')?.focus(), 100);
      }
    });

    // Inventory tab controls
    $('#inv-search').addEventListener('input', renderInventory);
    $('#inv-cat-filter').addEventListener('change', renderInventory);
    $('#inv-shelf-filter').addEventListener('change', renderInventory);
    $('#inv-sort').addEventListener('change', renderInventory);

    // Compare & Merge Existing Products
    $('#btn-find-dups').addEventListener('click', () => {
      if (mem.size < 2) return showToast('Save at least 2 products to compare & match.');
      openCompareDuplicatesModal();
    });
    $('#btn-dups-close').addEventListener('click', () => $('#dlg-dups').close());
    $('#mm-keep').addEventListener('change', updateManualMergePreview);
    $('#mm-drop').addEventListener('change', updateManualMergePreview);
    $('#mm-preview').addEventListener('click', (e) => {
      const p = e.target.closest('[data-prev-sku]');
      if (p) openProductPreview(p.dataset.prevSku, { fromInventory: true });
    });
    $('#btn-mm-merge').addEventListener('click', async () => {
      const keepSku = $('#mm-keep').value;
      const dropSku = $('#mm-drop').value;
      if (!keepSku || !dropSku) return showToast('Select both Product A and Product B.');
      if (keepSku === dropSku) return showToast('Pick two different products to merge.');
      const a = mem.get(keepSku), b = mem.get(dropSku);
      if (!a || !b) return;
      if (!await confirmDialog(`Merge "${b.name}" (${b.sku}) into "${a.name}" (${a.sku})? All stock, per-size shelves, variants, and photos will be combined into "${a.name}".`, { title: 'Confirm Merge', okText: 'Merge Products' })) {
        return;
      }
      await mergeProducts(keepSku, dropSku);
      openCompareDuplicatesModal();
    });

    $('#dups-list').addEventListener('click', async (e) => {
      const prev = e.target.closest('[data-prev-sku]');
      if (prev) {
        openProductPreview(prev.dataset.prevSku, { fromInventory: true });
        return;
      }
      const skip = e.target.closest('[data-dup-skip]');
      if (skip) {
        dismissedDupPairs.add(skip.dataset.dupSkip);
        saveDismissedDups();
        openCompareDuplicatesModal();
        return;
      }
      const mBtn = e.target.closest('[data-merge-keep]');
      if (mBtn) {
        const keepSku = mBtn.dataset.mergeKeep;
        const dropSku = mBtn.dataset.mergeDrop;
        const a = mem.get(keepSku), b = mem.get(dropSku);
        if (!a || !b) return;
        if (!await confirmDialog(`Keep "${a.name}" (${a.sku}) and merge all sizes, shelves, variants & photos from "${b.name}" (${b.sku}) into it?`, { title: 'Confirm Merge', okText: 'Merge Now' })) {
          return;
        }
        await mergeProducts(keepSku, dropSku);
        openCompareDuplicatesModal();
      }
    });
    $('#inv-type-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ftype]');
      if (!btn) return;
      invTypeFilter = btn.dataset.ftype;
      renderInventory();
    });

    $('#in-scan-find').addEventListener('change', async (e) => {
      const inputEl = e.target;
      const file = inputEl.files && inputEl.files[0];
      if (!file) return;
      showToast('Scanning barcode…', 4000);
      try {
        const code = await decodeBarcodeFromFile(file);
        if (!code) return showToast('No barcode detected.');
        const match = [...mem.values()].find((p) =>
          (p.barcode && codesMatchExact(p.barcode, code)) || codesMatchExact(p.sku, code)
        );
        if (match) {
          openProductPreview(match.sku, { fromInventory: true });
          showToast(`Found "${match.name}"`);
        } else {
          $('#inv-search').value = code;
          renderInventory();
          showToast(`No product matches barcode "${code}".`);
        }
      } finally {
        try { inputEl.value = ''; } catch (e2) {}
      }
    });

    $('#inv-list').addEventListener('click', async (e) => {
      const prevBtn = e.target.closest('[data-prev-sku]');
      if (prevBtn) {
        e.stopPropagation();
        openProductPreview(prevBtn.dataset.prevSku, { fromInventory: true });
        return;
      }
      const shelfBtn = e.target.closest('[data-filter-shelf]');
      if (shelfBtn) {
        e.stopPropagation();
        const sel = $('#inv-shelf-filter');
        sel.value = sel.value === shelfBtn.dataset.filterShelf ? '' : shelfBtn.dataset.filterShelf;
        renderInventory();
        return;
      }
      const delBtn = e.target.closest('[data-del]');
      if (delBtn) {
        const sku = delBtn.dataset.del;
        const item = mem.get(sku);
        if (item && await confirmDialog(`Delete "${item.name}" (${item.sku}) permanently?`, { title: 'Delete Product', okText: 'Delete', danger: true })) {
          await dbDelete(sku);
          renderInventory();
          showToast(`Deleted "${item.name}"`);
        }
        return;
      }
      const dupBtn = e.target.closest('[data-dup]');
      if (dupBtn) return duplicateProduct(dupBtn.dataset.dup);
      const editEl = e.target.closest('[data-edit]');
      if (editEl) return openForEdit(editEl.dataset.edit);
    });

    // Export buttons
    $('#btn-exp-zip').addEventListener('click', exportZip);
    $('#btn-exp-csv').addEventListener('click', () => {
      if (!mem.size) return showToast('Nothing saved to export.');
      saveFile(`inventory-${stamp()}.csv`, new Blob([buildInventoryCsv()], { type: 'text/csv;charset=utf-8' }));
    });
    $('#prev-url-bar')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-copy-url]');
      if (!btn) return;
      try {
        await navigator.clipboard.writeText(btn.dataset.copyUrl);
        showToast('Copied HTTPS image URL!');
      } catch (err) {
        showToast('Copy failed — long press the URL to copy.');
      }
    });

    $('#woo-url-status')?.addEventListener('click', async (e) => {
      if (e.target.closest('#btn-open-cld-setup')) {
        $('#dlg-settings')?.showModal();
        setTimeout(() => { $('#set-cld-cloud')?.focus(); }, 100);
      } else if (e.target.closest('#btn-gen-woo-urls')) {
        const btn = e.target.closest('#btn-gen-woo-urls');
        btn.disabled = true;
        btn.textContent = '⏳ Uploading photos for HTTPS URLs…';
        try {
          await window.StockCloud?.syncPending?.();
          renderInventory();
          showToast('Finished generating HTTPS image URLs!');
        } catch (err) {
          showToast('Upload failed — check internet & Cloudinary settings.');
          renderWooUrlStatus();
        }
      }
    });

    $('#btn-exp-woo').addEventListener('click', () => {
      if (!mem.size) return showToast('Nothing saved to export.');
      saveFile(`woocommerce-${stamp()}.csv`, new Blob([buildWooCsv()], { type: 'text/csv;charset=utf-8' }));
    });

    // Settings dialog controls
    $('#theme-seg').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-theme]');
      if (!btn) return;
      applyTheme(btn.dataset.theme);
    });

    $('#set-currency').addEventListener('input', (e) => {
      settings.currency = e.target.value.trim();
      saveSettings();
      renderMargin();
      if (activeTab === 'inventory') renderInventory();
    });
    $('#set-photo-quality').addEventListener('change', (e) => {
      settings.photoQuality = e.target.value;
      saveSettings();
    });
    $('#set-photo-folders').addEventListener('change', (e) => {
      settings.photoFolders = e.target.value;
      saveSettings();
    });
    $('#set-woo-base').addEventListener('input', (e) => {
      settings.wooBaseUrl = e.target.value.trim();
      saveSettings();
      if (activeTab === 'inventory') renderWooUrlStatus();
    });
    $('#set-cld-cloud').addEventListener('input', (e) => {
      settings.cldCloud = e.target.value.trim();
      saveSettings();
      window.StockCloud?.refreshStorageNote?.();
      if (activeTab === 'inventory') renderWooUrlStatus();
    });
    $('#set-cld-preset').addEventListener('input', (e) => {
      settings.cldPreset = e.target.value.trim();
      saveSettings();
      window.StockCloud?.refreshStorageNote?.();
      if (activeTab === 'inventory') renderWooUrlStatus();
    });
    $('#set-ai-key').addEventListener('input', (e) => {
      settings.aiKey = e.target.value.trim();
      saveSettings();
      updateAiBarState();
    });
    $('#set-ai-model').addEventListener('change', (e) => {
      settings.aiModel = e.target.value;
      saveSettings();
    });
    $('#set-ai-style').addEventListener('change', (e) => {
      settings.aiStyle = e.target.value;
      saveSettings();
    });

    // 1-by-1 Selective ZIP Import modal & Capture queue banner events
    for (const sel of ['#in-import-zip', '#in-import-zip-inv']) {
      $(sel).addEventListener('change', async (e) => {
        const inputEl = e.target;
        const f = inputEl.files && inputEl.files[0];
        if (!f) return;
        try {
          await importZipFile(f);
        } finally {
          try { inputEl.value = ''; } catch (e2) {}
        }
      });
    }

    const impDlg = $('#dlg-import-zip');
    $('#btn-imp-close').addEventListener('click', () => impDlg.close());
    $('#btn-zip-open-modal').addEventListener('click', openZipImportModal);
    $('#btn-zip-skip-next').addEventListener('click', async () => {
      if (!pendingImport) return;
      if (cur._zipItemId != null) {
        const curIt = pendingImport.items.find((x) => x.id === cur._zipItemId);
        if (curIt && curIt.status === 'pending') curIt.status = 'skipped';
      }
      const nextIt = getFilteredImportItems({ ignoreStatusFilter: true }).find((it) => it.status === 'pending')
        || pendingImport.items.find((it) => it.status === 'pending');
      if (nextIt) {
        await loadZipItemIntoCapture(nextIt.id, { force: true });
      } else {
        cur = blankDraft(cur.type);
        const stickyLoc = activeShelfLabel();
        if (stickyLoc) cur.location = stickyLoc;
        captureStep = 1;
        renderCapture();
        await saveDraft();
        openZipImportModal();
        showToast('No pending items left in ZIP queue!');
      }
    });

    $('#imp-search').addEventListener('input', renderSelectiveImportList);
    $('#imp-shelf-filter').addEventListener('change', renderSelectiveImportList);
    $('#imp-sort').addEventListener('change', renderSelectiveImportList);
    $('#imp-status-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-imp-st]');
      if (!btn || !pendingImport) return;
      pendingImport.statusFilter = btn.dataset.impSt;
      renderSelectiveImportList();
    });

    $('#btn-imp-all')?.addEventListener('click', async () => {
      if (!pendingImport) return;
      const pendingItems = pendingImport.items.filter((it) => it.status === 'pending');
      if (!pendingItems.length) return showToast('No pending items left to import.');
      if (!await confirmDialog(`Import all ${pendingItems.length} pending item${pendingItems.length === 1 ? '' : 's'} into your inventory now?`, { title: 'Import All Pending', okText: `Import ${pendingItems.length}` })) {
        return;
      }
      const btn = $('#btn-imp-all');
      btn.disabled = true;
      btn.textContent = `⏳ Importing 0 / ${pendingItems.length}…`;
      let done = 0;
      for (const it of pendingItems) {
        const rec = normalizeRecord({ ...it.rec, ts: Date.now() });
        rec._pendingSync = true;
        await dbPut(rec);
        it.status = 'imported';
        done++;
        if (done % 10 === 0 || done === pendingItems.length) {
          btn.textContent = `⏳ Importing ${done} / ${pendingItems.length}…`;
        }
      }
      btn.disabled = false;
      btn.textContent = '⚡ Import All Pending';
      renderHeaderStats();
      renderInventory();
      renderSelectiveImportList();
      showToast(`Imported ${done} product${done === 1 ? '' : 's'}! Cloud Sync will upload photos in the background.`, 4500);
      window.StockCloud?.syncPending?.();
    });

    $('#btn-imp-next').addEventListener('click', async () => {
      if (!pendingImport) return;
      const nextIt = getFilteredImportItems({ ignoreStatusFilter: true }).find((it) => it.status === 'pending')
        || pendingImport.items.find((it) => it.status === 'pending');
      if (!nextIt) return showToast('All ZIP items have been reviewed.');
      await loadZipItemIntoCapture(nextIt.id);
    });

    $('#btn-imp-unload').addEventListener('click', async () => {
      if (!pendingImport) return impDlg.close();
      const pendingCnt = pendingImport.items.filter((it) => it.status === 'pending').length;
      if (pendingCnt > 0 && !await confirmDialog(`Unload this ZIP queue? ${pendingCnt} item${pendingCnt === 1 ? '' : 's'} still pending (already saved items stay in your inventory).`, { title: 'Unload ZIP Queue', okText: 'Unload', danger: true })) {
        return;
      }
      if (cur._zipItemId != null) delete cur._zipItemId;
      clearPendingImport();
      impDlg.close();
      renderCapture();
      showToast('ZIP queue unloaded.');
    });

    $('#imp-list').addEventListener('click', async (e) => {
      if (!pendingImport) return;
      const prevBtn = e.target.closest('[data-imp-prev]');
      if (prevBtn) {
        const it = pendingImport.items.find((x) => x.id === Number(prevBtn.dataset.impPrev));
        if (!it) return;
        const phList = [];
        impPreviewUrls.forEach((u) => URL.revokeObjectURL(u));
        impPreviewUrls = [];
        for (const v of (it.rec.variants || [])) {
          for (const slotId of slotOrderFor(it.rec, v)) {
            if (v.photos && v.photos[slotId]) {
              const u = URL.createObjectURL(v.photos[slotId]);
              impPreviewUrls.push(u);
              const lbl = [it.rec.name, v.color, slotLabel(it.rec.type, slotId)].filter(Boolean).join(' · ');
              phList.push({ url: u, label: lbl });
            }
          }
        }
        if (!phList.length) return showToast('No photos saved for this item in the ZIP.');
        previewPhotos = phList;
        openFullImgViewer(0);
        return;
      }
      const editBtn = e.target.closest('[data-imp-edit]');
      if (editBtn) {
        await loadZipItemIntoCapture(Number(editBtn.dataset.impEdit));
        return;
      }
      const skipBtn = e.target.closest('[data-imp-skip]');
      if (skipBtn) {
        const it = pendingImport.items.find((x) => x.id === Number(skipBtn.dataset.impSkip));
        if (!it) return;
        it.status = it.status === 'skipped' ? 'pending' : 'skipped';
        renderSelectiveImportList();
      }
    });

    $('#btn-wipe-all').addEventListener('click', async () => {
      if (!mem.size) return showToast('Inventory is already empty.');
      $('#dlg-settings').close();
      if (!await confirmDialog(`Step 1 of 2: Delete ALL ${mem.size} saved products locally AND in Firebase? Export a ZIP backup first!`, { title: 'Delete Everything?', okText: 'Continue', danger: true })) {
        return;
      }
      if (!await confirmDialog(`Final confirmation: permanently erase all ${mem.size} products? This cannot be undone.`, { title: 'Confirm Permanent Erase', okText: 'Yes, Erase All', danger: true })) {
        return;
      }
      for (const sku of [...mem.keys()]) await dbDelete(sku);
      renderCapture();
      renderInventory();
      showToast('All saved products deleted.');
    });
  }

  /* ==================== INIT ==================== */
  async function init() {
    loadSettings();
    loadTaxonomy();
    loadBlitzState();
    loadDismissedDups();
    bindEvents();

    // Register PWA service worker only when served over http(s) outside the Android APK WebView
    if ('serviceWorker' in navigator && !window.AndroidBridge && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => { });
    }

    idb = await openDB();
    if (!idb) {
      showToast('Local storage unavailable here. Export a ZIP before closing.', 5000);
    } else {
      try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { }
      try {
        const all = (await idbTx('readonly', (s) => s.getAll())) || [];
        for (const row of all) {
          if (row.sku === '__draft__') {
            if (row.cur && row.cur.variants) {
              cur = { ...blankDraft(row.cur.type || 'shoes'), ...row.cur };
              if (cur._step >= 1 && cur._step <= 4) captureStep = cur._step;
              if (cur.gender || cur.material || cur.condition || cur.notes) $('#more-details').open = true;
              showToast('Restored your unsaved draft.');
            }
          } else {
            mem.set(row.sku, normalizeRecord(row));
          }
        }
      } catch (e) { console.error(e); }
    }

    if (!cur.location && !cur.orig && activeShelfLabel()) {
      cur.location = activeShelfLabel();
    }
    resolveReady();
    renderCapture();
  }

  // Expose clean sync bridge for firebase-sync.js
  window.StockApp = {
    ready: appReady,
    toast: showToast,
    getSettings: () => ({ ...settings }),
    getAllProducts: () => [...mem.values()],
    getProduct: (sku) => mem.get(sku) || null,
    saveLocalMeta: dbSaveLocalOnly,
    getTaxonomy: () => ({ types: [...customTaxonomy.types], cats: { ...customTaxonomy.cats } }),
    applyRemotePut: async (raw) => {
      const rec = normalizeRecord(raw);
      await dbPut(rec, true);
      renderHeaderStats();
      if (activeTab === 'inventory') renderInventory();
      else {
        renderSkuDuplicateWarning();
        renderNameMatches();
      }
    },
    applyRemoteDelete: async (sku) => {
      if (!mem.has(sku)) return;
      await dbDelete(sku, true);
      renderHeaderStats();
      if (activeTab === 'inventory') renderInventory();
    },
    applyRemoteTaxonomy: (tax) => {
      customTaxonomy = {
        types: Array.isArray(tax.types) ? tax.types : [],
        cats: tax.cats && typeof tax.cats === 'object' ? tax.cats : {}
      };
      saveTaxonomy(true);
      renderCapture();
      if (activeTab === 'inventory') renderInventory();
    }
  };

  init();
})();
