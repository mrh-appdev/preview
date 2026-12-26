/**
 * FamCare persistent storage: IndexedDB primary, localStorage mirror.
 * Offline-first; survives larger datasets better than localStorage alone.
 */
(function (global) {
  const DB_NAME = 'famcare_idb_v1';
  const DB_STORE = 'kv';
  const DB_VERSION = 1;
  let dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        resolve(null);
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    return dbPromise;
  }

  async function idbGet(key) {
    const db = await openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(DB_STORE, 'readonly');
        const req = tx.objectStore(DB_STORE).get(key);
        req.onsuccess = () => resolve(req.result != null ? req.result : null);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function idbSet(key, value) {
    const db = await openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  async function idbDel(key) {
    const db = await openDb();
    if (!db) return;
    try {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(key);
    } catch (e) {}
  }

  async function loadJson(key, lsGet) {
    // Prefer IndexedDB; fall back to localStorage mirror
    try {
      const fromIdb = await idbGet(key);
      if (typeof fromIdb === 'string' && fromIdb) return fromIdb;
      if (fromIdb && typeof fromIdb === 'object') return JSON.stringify(fromIdb);
    } catch (e) {}
    try {
      return lsGet ? lsGet(key) : null;
    } catch (e) {
      return null;
    }
  }

  async function saveJson(key, rawString, lsSet) {
    let ok = false;
    try {
      ok = await idbSet(key, rawString);
    } catch (e) {}
    try {
      if (lsSet) lsSet(key, rawString);
    } catch (e) {}
    return ok;
  }

  async function clearKey(key, lsDel) {
    await idbDel(key);
    if (lsDel) lsDel(key);
  }

  global.FamCareStorage = { openDb, idbGet, idbSet, idbDel, loadJson, saveJson, clearKey };
})(window);
