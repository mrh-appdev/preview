/**
 * FamCare Sync Adapter (MIT-compatible)
 * Layer 1: Built-in BroadcastChannel for zero-dependency same-device multi-tab sync.
 * Layer 2: Optional Yjs CRDT + IndexedDB + WebRTC hooks for cross-device P2P sync.
 */
(function (global) {
  const ROOM_STORAGE_KEY = 'famcare_sync_room_v1';
  const CHANNEL_NAME = 'famcare-sync-channel';
  const COLLECTIONS = ['members', 'daily', 'meds', 'sickness', 'targets', 'recycleBin', 'meta'];

  let bc = null, ydoc = null, idbProvider = null, webrtcProvider = null;

  function getRoomCode() { return localStorage.getItem(ROOM_STORAGE_KEY) || ''; }
  function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }
  function initBroadcastChannel(callback) {
    if (!('BroadcastChannel' in window)) return;
    bc = new BroadcastChannel(CHANNEL_NAME);
    bc.onmessage = (event) => {
      if (event.data && event.data.type === 'STATE_UPDATED' && event.data.state) callback(event.data.state, 'tab');
    };
  }
  function broadcastLocalState(state) {
    if (bc) bc.postMessage({ type: 'STATE_UPDATED', state, ts: Date.now() });
    if (ydoc) {
      ydoc.transact(() => {
        const root = ydoc.getMap('famcare');
        COLLECTIONS.forEach((key) => root.set(key, state[key] ?? (key === 'targets' ? {} : [])));
        root.set('updatedAt', Date.now());
      });
    }
  }
  async function connectYjsRoom(roomCode, currentState, callback) {
    const cleanCode = (roomCode || '').trim().toUpperCase();
    if (!cleanCode) return { ok: false, reason: 'EMPTY_ROOM' };
    localStorage.setItem(ROOM_STORAGE_KEY, cleanCode);
    if (!global.Y || !global.IndexeddbPersistence || !global.WebrtcProvider) return { ok: true, mode: 'local-only', roomCode: cleanCode };
    disconnectRoom(false);
    ydoc = new global.Y.Doc();
    const roomId = `famcare-room-${cleanCode}`;
    idbProvider = new global.IndexeddbPersistence(roomId, ydoc);
    webrtcProvider = new global.WebrtcProvider(roomId, ydoc, {});
    const root = ydoc.getMap('famcare');
    idbProvider.once('synced', () => { if (root.size === 0 && currentState) broadcastLocalState(currentState); });
    root.observe(() => {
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
    if (clearStored) localStorage.removeItem(ROOM_STORAGE_KEY);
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
  global.FamCareSync = { init, getRoomCode, generateRoomCode, broadcastLocalState, connectYjsRoom, disconnectRoom };
})(window);
