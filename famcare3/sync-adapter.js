/**
 * FamCare Sync Adapter (MIT-compatible)
 * Layer 1: Built-in BroadcastChannel for zero-dependency same-device multi-tab sync.
 * Layer 2: Optional Yjs CRDT + IndexedDB + WebRTC hooks for cross-device P2P sync.
 */
(function (global) {
  const ROOM_STORAGE_KEY = 'famcare_sync_room_v1';
  const CHANNEL_NAME = 'famcare-sync-channel';
  const COLLECTIONS = ['family', 'members', 'daily', 'meds', 'sickness', 'targets', 'recycleBin', 'meta'];

  let bc = null, ydoc = null, idbProvider = null, webrtcProvider = null;

  function getRoomCode() {
    if (global.FamCareStorage && typeof global.FamCareStorage.getSetting === 'function') {
      return global.FamCareStorage.getSetting(ROOM_STORAGE_KEY) || '';
    }
    try { return global.localStorage.getItem(ROOM_STORAGE_KEY) || ''; } catch (e) { return ''; }
  }
  function setRoomCode(code) {
    if (global.FamCareStorage && typeof global.FamCareStorage.setSetting === 'function') {
      global.FamCareStorage.setSetting(ROOM_STORAGE_KEY, code);
      return;
    }
    try { global.localStorage.setItem(ROOM_STORAGE_KEY, code); } catch (e) {}
  }
  function clearRoomCode() {
    if (global.FamCareStorage && typeof global.FamCareStorage.delSetting === 'function') {
      global.FamCareStorage.delSetting(ROOM_STORAGE_KEY);
      return;
    }
    try { global.localStorage.removeItem(ROOM_STORAGE_KEY); } catch (e) {}
  }
  function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }
  function initBroadcastChannel(callback) {
    if (!('BroadcastChannel' in window)) return;
    if (bc) { try { bc.close(); } catch (e) {} }
    try {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = (event) => {
        if (event.data && event.data.type === 'STATE_UPDATED' && event.data.state) callback(event.data.state, 'tab');
      };
    } catch (e) {
      bc = null;
    }
  }
  function broadcastLocalState(state) {
    if (bc) { try { bc.postMessage({ type: 'STATE_UPDATED', state, ts: Date.now() }); } catch (e) {} }
    if (ydoc) {
      ydoc.transact(() => {
        const root = ydoc.getMap('famcare');
        COLLECTIONS.forEach((key) => root.set(key, state[key] != null ? state[key] : ((key === 'targets' || key === 'family' || key === 'meta') ? {} : [])));
        root.set('updatedAt', Date.now());
      });
    }
  }
  async function connectYjsRoom(roomCode, currentState, callback) {
    const cleanCode = (roomCode || '').trim().toUpperCase();
    if (!cleanCode) return { ok: false, reason: 'EMPTY_ROOM' };
    setRoomCode(cleanCode);
    if (!global.Y || !global.IndexeddbPersistence || !global.WebrtcProvider) return { ok: true, mode: 'local-only', roomCode: cleanCode };
    disconnectRoom(false);
    ydoc = new global.Y.Doc();
    const roomId = `famcare-room-${cleanCode}`;
    idbProvider = new global.IndexeddbPersistence(roomId, ydoc);
    webrtcProvider = new global.WebrtcProvider(roomId, ydoc, {});
    const root = ydoc.getMap('famcare');
    idbProvider.once('synced', () => { if (root.size === 0 && currentState) broadcastLocalState(currentState); });
    root.observe((event) => {
      if (event && event.transaction && event.transaction.local) return;
      const merged = {};
      COLLECTIONS.forEach((key) => { const v = root.get(key); if (v !== undefined) merged[key] = v; });
      if (Object.keys(merged).length && callback) callback(merged, 'yjs');
    });
    return { ok: true, mode: 'yjs-webrtc', roomCode: cleanCode };
  }
  function disconnectRoom(clearStored = true) {
    if (webrtcProvider) { webrtcProvider.destroy(); webrtcProvider = null; }
    if (idbProvider) { idbProvider.destroy(); idbProvider = null; }
    if (ydoc) { ydoc.destroy(); ydoc = null; }
    if (clearStored) clearRoomCode();
  }
  function init(callback) {
    initBroadcastChannel(callback);
    const tryConnect = () => {
      const savedRoom = getRoomCode();
      if (savedRoom && global.Y && global.IndexeddbPersistence && global.WebrtcProvider) {
        connectYjsRoom(savedRoom, null, callback);
      }
    };
    tryConnect();
    if (!global.Y) {
      global.addEventListener('famcare-yjs-ready', tryConnect, { once: true });
    }
  }
  global.FamCareSync = { init, getRoomCode, generateRoomCode, broadcastLocalState, connectYjsRoom, disconnectRoom, ROOM_STORAGE_KEY };
})(window);
