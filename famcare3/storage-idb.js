/**
 * FamCare persistent database powered by IndexedDB.
 * Structured object stores (members, daily, meds, sickness, recycleBin, kv)
 * with indexes, atomic transactions, serialized writes, and automatic migration
 * from legacy localStorage / v1 blob storage.
 */
(function (global) {
  const DB_NAME = 'famcare_idb_v1';
  const DB_VERSION = 2;
  const STORES = ['members', 'daily', 'meds', 'sickness', 'recycleBin'];
  const KV_STORE = 'kv';
  const ALL_STORES = STORES.concat([KV_STORE]);
  const SCHEMA_READY_KEY = '__schema_v2_ready';
  const ORDER_KEY = '__order';

  let dbPromise = null;
  let dbInstance = null;
  let idbDisabledUntil = 0;
  let writeQueue = Promise.resolve();
  const settingsCache = Object.create(null);

  function lsGet(key) {
    try { return global.localStorage ? global.localStorage.getItem(key) : null; } catch (e) { return null; }
  }
  function lsSet(key, val) {
    try { if (global.localStorage) global.localStorage.setItem(key, val); return true; } catch (e) { return false; }
  }
  function lsDel(key) {
    try { if (global.localStorage) global.localStorage.removeItem(key); } catch (e) {}
  }

  function openDb() {
    if (dbInstance) return Promise.resolve(dbInstance);
    if (Date.now() < idbDisabledUntil) return Promise.resolve(null);
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (!val) {
          dbPromise = null;
          idbDisabledUntil = Date.now() + 30000;
        }
        resolve(val);
      };
      const timer = setTimeout(() => done(null), 1500);
      let idb = null;
      try { idb = global.indexedDB; } catch (e) { idb = null; }
      if (!idb) {
        done(null);
        return;
      }
      try {
        const req = idb.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(KV_STORE)) {
            db.createObjectStore(KV_STORE);
          }
          if (!db.objectStoreNames.contains('members')) {
            db.createObjectStore('members', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('daily')) {
            const s = db.createObjectStore('daily', { keyPath: 'id' });
            s.createIndex('memberId', 'memberId', { unique: false });
            s.createIndex('dateTime', 'dateTime', { unique: false });
          }
          if (!db.objectStoreNames.contains('meds')) {
            const s = db.createObjectStore('meds', { keyPath: 'id' });
            s.createIndex('memberId', 'memberId', { unique: false });
            s.createIndex('caseId', 'caseId', { unique: false });
          }
          if (!db.objectStoreNames.contains('sickness')) {
            const s = db.createObjectStore('sickness', { keyPath: 'id' });
            s.createIndex('memberId', 'memberId', { unique: false });
            s.createIndex('status', 'status', { unique: false });
            s.createIndex('dateTime', 'dateTime', { unique: false });
          }
          if (!db.objectStoreNames.contains('recycleBin')) {
            const s = db.createObjectStore('recycleBin', { keyPath: 'id' });
            s.createIndex('deletedAt', 'deletedAt', { unique: false });
          }
        };
        req.onsuccess = () => {
          dbInstance = req.result;
          dbInstance.onversionchange = () => {
            try { dbInstance.close(); } catch (e) {}
            dbInstance = null;
            dbPromise = null;
          };
          done(dbInstance);
        };
        req.onerror = () => done(null);
        req.onblocked = () => done(null);
      } catch (e) {
        done(null);
      }
    });
    return dbPromise;
  }

  function isAvailable() {
    return Boolean(dbInstance);
  }

  function reqToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet(key) {
    const db = await openDb();
    if (!db) return null;
    try {
      const tx = db.transaction(KV_STORE, 'readonly');
      const res = await reqToPromise(tx.objectStore(KV_STORE).get(key));
      return res !== undefined ? res : null;
    } catch (e) {
      return null;
    }
  }

  async function idbSet(key, value) {
    const db = await openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(KV_STORE, 'readwrite');
        tx.objectStore(KV_STORE).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  async function idbDel(key) {
    const db = await openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(KV_STORE, 'readwrite');
        tx.objectStore(KV_STORE).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  function applyOrder(items, orderIds) {
    if (!Array.isArray(items)) return [];
    if (!Array.isArray(orderIds) || !orderIds.length) return items;
    const rank = new Map();
    orderIds.forEach((id, idx) => rank.set(id, idx));
    return items.slice().sort((a, b) => {
      const ra = rank.has(a.id) ? rank.get(a.id) : Number.MAX_SAFE_INTEGER;
      const rb = rank.has(b.id) ? rank.get(b.id) : Number.MAX_SAFE_INTEGER;
      return ra - rb;
    });
  }

  function normalizeState(raw) {
    const p = raw && typeof raw === 'object' ? raw : {};
    const members = Array.isArray(p.members) ? p.members.filter((x) => x && typeof x === 'object') : [];
    const daily = Array.isArray(p.daily) ? p.daily.filter((x) => x && typeof x === 'object') : [];
    const meds = Array.isArray(p.meds)
      ? p.meds.filter((x) => x && typeof x === 'object').map((m) => {
          const hist = (m.history && typeof m.history === 'object' && !Array.isArray(m.history))
            ? Object.assign({}, m.history)
            : {};
          return Object.assign({}, m, {
            taken: Boolean(m.taken),
            takenAt: m.takenAt || '',
            skipped: Boolean(m.skipped),
            skippedAt: m.skippedAt || '',
            startDate: m.startDate || '',
            endDate: m.endDate || '',
            history: hist
          });
        })
      : [];
    const sickness = Array.isArray(p.sickness)
      ? p.sickness.filter((x) => x && typeof x === 'object').map((s) => Object.assign({}, s, {
          title: String(s.title || s.symptom || '').trim(),
          symptom: String(s.symptom || '').trim(),
          followups: Array.isArray(s.followups)
            ? s.followups.filter((f) => f && typeof f === 'object').map((f, idx) => (f.id ? f : Object.assign({ id: `fu_${s.id || 'c'}_${idx}` }, f)))
            : [],
          status: s.status || 'Active',
          consultation: (s.consultation && typeof s.consultation === 'object') ? s.consultation : null
        }))
      : [];
    const recycleBin = (Array.isArray(p.recycleBin) ? p.recycleBin : []).filter(
      (x) => x && typeof x === 'object' && x.item && (Date.now() - (x.deletedAt || 0)) < 30 * 86400000
    );
    const targets = p.targets && typeof p.targets === 'object' ? p.targets : {};
    const rawFam = p.family && typeof p.family === 'object' ? p.family : {};
    const family = {
      name: String(rawFam.name || '').trim(),
      emoji: String(rawFam.emoji || '🏡').trim() || '🏡',
      note: String(rawFam.note || '').trim()
    };
    const meta = Object.assign({ demo: false, setupComplete: false }, p.meta && typeof p.meta === 'object' ? p.meta : {});
    return { family, members, targets, daily, meds, sickness, recycleBin, meta };
  }

  function ensureId(item, prefix, idx) {
    if (item && typeof item === 'object' && item.id) return item;
    return Object.assign({}, item, { id: `${prefix}_${Date.now()}_${idx}` });
  }

  function saveState(stateObj, legacyFallbackKey) {
    const snapshot = normalizeState(stateObj);
    writeQueue = writeQueue.then(async () => {
      const db = await openDb();
      if (!db) {
        if (legacyFallbackKey) lsSet(legacyFallbackKey, JSON.stringify(snapshot));
        return false;
      }
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(ALL_STORES, 'readwrite');
          const order = {};
          STORES.forEach((storeName) => {
            const os = tx.objectStore(storeName);
            os.clear();
            const list = snapshot[storeName] || [];
            order[storeName] = [];
            list.forEach((item, idx) => {
              const rec = ensureId(item, storeName, idx);
              order[storeName].push(rec.id);
              os.put(rec);
            });
          });
          const kv = tx.objectStore(KV_STORE);
          kv.put(snapshot.family, 'family');
          kv.put(snapshot.targets, 'targets');
          kv.put(snapshot.meta, 'meta');
          kv.put(order, ORDER_KEY);
          kv.put(true, SCHEMA_READY_KEY);
          kv.put(Date.now(), '__updatedAt');
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
          tx.onabort = () => resolve(false);
        } catch (e) {
          resolve(false);
        }
      });
    });
    return writeQueue;
  }

  async function loadState(legacyStorageKey) {
    const db = await openDb();
    if (!db) {
      if (legacyStorageKey) {
        const raw = lsGet(legacyStorageKey);
        if (raw) {
          try { return normalizeState(JSON.parse(raw)); } catch (e) {}
        }
      }
      return null;
    }

    try {
      const tx = db.transaction(ALL_STORES, 'readonly');
      const kv = tx.objectStore(KV_STORE);
      const [schemaReady, order, family, targets, meta, legacyIdbRaw, members, daily, meds, sickness, recycleBin] =
        await Promise.all([
          reqToPromise(kv.get(SCHEMA_READY_KEY)),
          reqToPromise(kv.get(ORDER_KEY)),
          reqToPromise(kv.get('family')),
          reqToPromise(kv.get('targets')),
          reqToPromise(kv.get('meta')),
          legacyStorageKey ? reqToPromise(kv.get(legacyStorageKey)) : Promise.resolve(undefined),
          reqToPromise(tx.objectStore('members').getAll()),
          reqToPromise(tx.objectStore('daily').getAll()),
          reqToPromise(tx.objectStore('meds').getAll()),
          reqToPromise(tx.objectStore('sickness').getAll()),
          reqToPromise(tx.objectStore('recycleBin').getAll())
        ]);

      if (schemaReady) {
        return normalizeState({
          family: family || { name: '', emoji: '🏡', note: '' },
          members: applyOrder(members, order && order.members),
          daily: applyOrder(daily, order && order.daily),
          meds: applyOrder(meds, order && order.meds),
          sickness: applyOrder(sickness, order && order.sickness),
          recycleBin: applyOrder(recycleBin, order && order.recycleBin),
          targets: targets || {},
          meta: meta || { demo: false, setupComplete: false }
        });
      }

      // First run on schema v2: migrate from v1 IDB kv blob or legacy localStorage
      let legacyData = null;
      if (legacyIdbRaw) {
        try {
          legacyData = typeof legacyIdbRaw === 'string' ? JSON.parse(legacyIdbRaw) : legacyIdbRaw;
        } catch (e) {}
      }
      if (!legacyData && legacyStorageKey) {
        const lsRaw = lsGet(legacyStorageKey);
        if (lsRaw) {
          try { legacyData = JSON.parse(lsRaw); } catch (e) {}
        }
      }

      if (legacyData && typeof legacyData === 'object') {
        const migrated = normalizeState(legacyData);
        const saved = await saveState(migrated);
        if (saved && legacyStorageKey) {
          await idbDel(legacyStorageKey);
          lsDel(legacyStorageKey);
        }
        return migrated;
      }

      await idbSet(SCHEMA_READY_KEY, true);
      return null;
    } catch (e) {
      return null;
    }
  }

  async function loadSettings(keys) {
    const list = Array.isArray(keys) ? keys : [];
    const db = await openDb();
    for (const key of list) {
      let val = null;
      if (db) {
        val = await idbGet('setting:' + key);
      }
      if (val == null) {
        const legacy = lsGet(key);
        if (legacy != null) {
          val = legacy;
          if (db) {
            await idbSet('setting:' + key, legacy);
            lsDel(key);
          }
        }
      }
      if (val != null) settingsCache[key] = val;
      else delete settingsCache[key];
    }
    return Object.assign({}, settingsCache);
  }

  function getSetting(key) {
    if (Object.prototype.hasOwnProperty.call(settingsCache, key)) {
      return settingsCache[key];
    }
    return lsGet(key);
  }

  function setSetting(key, value) {
    const strVal = String(value);
    settingsCache[key] = strVal;
    writeQueue = writeQueue.then(async () => {
      const ok = await idbSet('setting:' + key, strVal);
      if (!ok) lsSet(key, strVal);
      return ok;
    });
    return writeQueue;
  }

  function delSetting(key) {
    delete settingsCache[key];
    lsDel(key);
    writeQueue = writeQueue.then(async () => {
      await idbDel('setting:' + key);
      return true;
    });
    return writeQueue;
  }

  function clearAll(legacyKeys) {
    Object.keys(settingsCache).forEach((k) => delete settingsCache[k]);
    (legacyKeys || []).forEach((k) => lsDel(k));
    writeQueue = writeQueue.then(async () => {
      const db = await openDb();
      if (!db) return true;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(ALL_STORES, 'readwrite');
          ALL_STORES.forEach((storeName) => tx.objectStore(storeName).clear());
          tx.objectStore(KV_STORE).put(true, SCHEMA_READY_KEY);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
          tx.onabort = () => resolve(false);
        } catch (e) {
          resolve(false);
        }
      });
    });
    return writeQueue;
  }

  async function getStats() {
    const db = await openDb();
    if (!db) return { engine: 'localStorage (fallback)', dbName: DB_NAME, version: DB_VERSION, counts: {} };
    try {
      const tx = db.transaction(STORES, 'readonly');
      const counts = {};
      await Promise.all(STORES.map(async (s) => {
        counts[s] = await reqToPromise(tx.objectStore(s).count());
      }));
      return { engine: 'IndexedDB', dbName: DB_NAME, version: DB_VERSION, counts };
    } catch (e) {
      return { engine: 'IndexedDB', dbName: DB_NAME, version: DB_VERSION, counts: {} };
    }
  }

  // Backward-compatible helpers
  async function loadJson(key, fallbackGet) {
    const fromIdb = await idbGet(key);
    if (typeof fromIdb === 'string' && fromIdb) return fromIdb;
    if (fromIdb && typeof fromIdb === 'object') return JSON.stringify(fromIdb);
    return fallbackGet ? fallbackGet(key) : lsGet(key);
  }

  async function saveJson(key, rawString, fallbackSet) {
    const ok = await idbSet(key, rawString);
    if (!ok && fallbackSet) fallbackSet(key, rawString);
    return ok;
  }

  async function clearKey(key, fallbackDel) {
    await idbDel(key);
    if (fallbackDel) fallbackDel(key);
  }

  global.FamCareStorage = {
    DB_NAME,
    DB_VERSION,
    STORES,
    openDb,
    isAvailable,
    idbGet,
    idbSet,
    idbDel,
    loadState,
    saveState,
    loadSettings,
    getSetting,
    setSetting,
    delSetting,
    clearAll,
    getStats,
    loadJson,
    saveJson,
    clearKey
  };
})(window);
